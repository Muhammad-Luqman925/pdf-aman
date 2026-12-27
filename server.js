import express from 'express';
import helmet from 'helmet';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import { PDFDocument as CantooPDFDocument } from '@cantoo/pdf-lib';
import { Document, Packer, Paragraph, TextRun, HeadingLevel, PageBreak } from 'docx';
import mammoth from 'mammoth';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

// Security headers — allow blob/data/wasm for client-side PDF & OCR workers
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'", 'blob:', 'https://cdn.jsdelivr.net'],
        workerSrc: ["'self'", 'blob:', 'https://cdn.jsdelivr.net'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'data:', 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:', 'blob:'],
        connectSrc: ["'self'", 'blob:', 'data:', 'https://cdn.jsdelivr.net', 'https://tessdata.projectnaptha.com'],
        frameSrc: ["'self'", 'blob:', 'data:'],
        objectSrc: ["'none'"],
        frameAncestors: null,
      },
    },
    frameguard: false,
    crossOriginEmbedderPolicy: false,
    referrerPolicy: { policy: 'no-referrer' },
  })
);

app.use(express.json({ limit: '5mb' }));

// Strict zero-disk storage: all uploaded buffers live strictly in RAM
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024, // 50 MB max
    files: 1,
  },
});

// Never cache API responses or store uploaded content
app.use('/api', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('X-Privacy-Mode', 'zero-storage-in-memory');
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    privacy: 'zero-storage-in-memory',
  });
});

/**
 * POST /api/pdf/protect
 * Encrypts a PDF in memory with a user password & optional permission flags.
 */
app.post('/api/pdf/protect', upload.single('file'), async (req, res) => {
  try {
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({ error: 'File PDF tidak ditemukan.' });
    }
    const userPassword = String(req.body.password || '').trim();
    if (!userPassword) {
      return res.status(400).json({ error: 'Kata sandi wajib diisi.' });
    }
    const ownerPassword = String(req.body.ownerPassword || userPassword).trim();
    const allowPrint = req.body.allowPrint !== 'false';
    const allowCopy = req.body.allowCopy !== 'false';
    const allowModify = req.body.allowModify === 'true';

    const pdfDoc = await CantooPDFDocument.load(req.file.buffer, {
      ignoreEncryption: false,
    });

    await pdfDoc.encrypt({
      userPassword,
      ownerPassword,
      permissions: {
        printing: allowPrint ? 'highResolution' : false,
        modifying: allowModify,
        copying: allowCopy,
        annotating: allowModify,
        fillingForms: allowModify,
        contentAccessibility: allowCopy,
        documentAssembly: allowModify,
      },
    });

    const encryptedBytes = await pdfDoc.save();
    const baseName = path.parse(req.file.originalname || 'dokumen.pdf').name;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${encodeURIComponent(baseName)}-terproteksi.pdf"`
    );
    return res.send(Buffer.from(encryptedBytes));
  } catch (err) {
    const message = err?.message || 'Gagal memproteksi PDF.';
    if (message.toLowerCase().includes('encrypted')) {
      return res.status(400).json({
        error: 'PDF ini sudah terkunci kata sandi. Buka kuncinya terlebih dahulu sebelum mengatur kata sandi baru.',
      });
    }
    return res.status(500).json({ error: `Gagal memproteksi PDF: ${message}` });
  }
});

/**
 * POST /api/pdf/unlock
 * Unlocks a password-protected PDF in memory using the provided password.
 */
app.post('/api/pdf/unlock', upload.single('file'), async (req, res) => {
  try {
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({ error: 'File PDF tidak ditemukan.' });
    }
    const password = String(req.body.password || '');

    let sourceDoc;
    try {
      sourceDoc = await CantooPDFDocument.load(req.file.buffer, {
        password,
        ignoreEncryption: false,
      });
    } catch (loadErr) {
      return res.status(400).json({
        error: 'Kata sandi salah atau file PDF tidak dapat didekripsi.',
      });
    }

    // Re-create a clean unencrypted PDF by copying all pages
    const unlockedDoc = await CantooPDFDocument.create();
    const indices = sourceDoc.getPageIndices();
    const copiedPages = await unlockedDoc.copyPages(sourceDoc, indices);
    copiedPages.forEach((page) => unlockedDoc.addPage(page));

    const unlockedBytes = await unlockedDoc.save();
    const baseName = path.parse(req.file.originalname || 'dokumen.pdf').name;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${encodeURIComponent(baseName)}-terbuka.pdf"`
    );
    return res.send(Buffer.from(unlockedBytes));
  } catch (err) {
    return res.status(500).json({ error: `Gagal membuka kunci PDF: ${err?.message || 'Kesalahan server'}` });
  }
});

/**
 * POST /api/pdf/to-docx
 * Extracts structured lines & headings from PDF in memory and generates a .docx file.
 */
app.post('/api/pdf/to-docx', upload.single('file'), async (req, res) => {
  try {
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({ error: 'File PDF tidak ditemukan.' });
    }

    const uint8 = new Uint8Array(req.file.buffer);
    const loadingTask = pdfjsLib.getDocument({
      data: uint8,
      useSystemFonts: true,
      disableFontFace: true,
    });
    const pdf = await loadingTask.promise;

    const children = [];

    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const textContent = await page.getTextContent();

      // Group text items by approximate Y coordinate (lines)
      const linesMap = new Map();
      for (const item of textContent.items) {
        if (!('str' in item) || !item.str.trim()) continue;
        const y = Math.round(item.transform[5] / 3) * 3;
        const fontSize = Math.abs(item.transform[0]) || Math.abs(item.transform[3]) || 11;
        if (!linesMap.has(y)) {
          linesMap.set(y, { y, items: [], maxFont: fontSize });
        }
        const entry = linesMap.get(y);
        entry.items.push({ x: item.transform[4], str: item.str, fontSize });
        if (fontSize > entry.maxFont) entry.maxFont = fontSize;
      }

      // Sort lines top-to-bottom (descending Y in PDF coordinates)
      const sortedLines = Array.from(linesMap.values()).sort((a, b) => b.y - a.y);

      // Compute median font size for heading detection
      const fontSizes = sortedLines.map((l) => l.maxFont).sort((a, b) => a - b);
      const medianFont = fontSizes.length > 0 ? fontSizes[Math.floor(fontSizes.length / 2)] : 11;

      for (const line of sortedLines) {
        line.items.sort((a, b) => a.x - b.x);
        const text = line.items.map((it) => it.str).join(' ').replace(/\s+/g, ' ').trim();
        if (!text) continue;

        if (line.maxFont >= medianFont * 1.45 && text.length < 140) {
          children.push(
            new Paragraph({
              text,
              heading: HeadingLevel.HEADING_1,
              spacing: { before: 240, after: 120 },
            })
          );
        } else if (line.maxFont >= medianFont * 1.2 && text.length < 140) {
          children.push(
            new Paragraph({
              text,
              heading: HeadingLevel.HEADING_2,
              spacing: { before: 180, after: 80 },
            })
          );
        } else {
          children.push(
            new Paragraph({
              children: [new TextRun({ text, size: 22 })],
              spacing: { after: 100 },
            })
          );
        }
      }

      if (pageNum < pdf.numPages) {
        children.push(new Paragraph({ children: [new PageBreak()] }));
      }
    }

    if (children.length === 0) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: '(Tidak ada teks yang dapat diekstrak dari PDF ini. Jika dokumen berupa hasil scan, gunakan alat OCR PDF terlebih dahulu.)',
              italics: true,
            }),
          ],
        })
      );
    }

    const doc = new Document({
      sections: [{ properties: {}, children }],
    });

    const docxBuffer = await Packer.toBuffer(doc);
    const baseName = path.parse(req.file.originalname || 'dokumen.pdf').name;

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${encodeURIComponent(baseName)}.docx"`
    );
    return res.send(docxBuffer);
  } catch (err) {
    return res.status(500).json({ error: `Gagal mengonversi PDF ke Word: ${err?.message || 'Kesalahan server'}` });
  }
});

/**
 * POST /api/pdf/from-docx
 * Converts an uploaded .docx buffer into clean semantic HTML (with inline base64 images)
 * so the browser can render a high-fidelity preview and multi-page PDF.
 */
app.post('/api/pdf/from-docx', upload.single('file'), async (req, res) => {
  try {
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({ error: 'File Word (.docx) tidak ditemukan.' });
    }

    const result = await mammoth.convertToHtml({ buffer: req.file.buffer });
    const baseName = path.parse(req.file.originalname || 'dokumen.docx').name;

    return res.json({
      fileName: baseName,
      html: result.value || '<p>(Dokumen kosong)</p>',
      warnings: (result.messages || []).map((m) => m.message),
    });
  } catch (err) {
    return res.status(500).json({
      error: `Gagal membaca file Word (.docx): ${err?.message || 'Pastikan format file adalah .docx yang valid.'}`,
    });
  }
});

// Multer error handler
app.use((err, _req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ error: 'Ukuran file melebihi batas maksimal 50 MB.' });
    }
    return res.status(400).json({ error: err.message });
  }
  return next(err);
});

// Serve built React frontend (ensure .mjs workers get valid JavaScript MIME type)
const distDir = path.join(__dirname, 'dist');
app.use(
  express.static(distDir, {
    setHeaders(res, filePath) {
      if (filePath.endsWith('.mjs')) {
        res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
      }
    },
  })
);
app.get('*', (_req, res) => {
  res.sendFile(path.join(distDir, 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`PDF Aman berjalan di http://localhost:${PORT}`);
});
