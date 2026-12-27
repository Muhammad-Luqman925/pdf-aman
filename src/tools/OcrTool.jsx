import React, { useState } from 'react';
import { createWorker } from 'tesseract.js';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { Copy, Check, Download, Loader2, FileText } from 'lucide-react';
import DropZone from '../components/DropZone.jsx';
import {
  downloadBlob,
  downloadBytes,
  loadPdfJsDoc,
  renderPageToCanvas,
  stripExtension,
} from '../lib/pdfClient.js';

export default function OcrTool() {
  const [file, setFile] = useState(null);
  const [lang, setLang] = useState('ind+eng');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [progress, setProgress] = useState(0);
  const [extractedPages, setExtractedPages] = useState([]);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const fullText = extractedPages
    .map((p) => `--- Halaman ${p.page} ---\n${p.text}`)
    .join('\n\n');

  const handleRunOcr = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    setExtractedPages([]);
    setProgress(0);
    setStatus('Menyiapkan mesin OCR lokal...');

    let worker;
    try {
      const pdfJs = await loadPdfJsDoc(file);
      worker = await createWorker(lang, 1, {
        logger: (m) => {
          if (m.status === 'recognizing text' && typeof m.progress === 'number') {
            setStatus(`Mengenali teks... (${Math.round(m.progress * 100)}%)`);
          }
        },
      });

      const results = [];
      for (let i = 1; i <= pdfJs.numPages; i++) {
        setStatus(`Memproses halaman ${i} dari ${pdfJs.numPages}...`);
        const { canvas } = await renderPageToCanvas(pdfJs, i, 2.0);
        const {
          data: { text },
        } = await worker.recognize(canvas);
        results.push({
          page: i,
          text: text.trim(),
          jpgUrl: canvas.toDataURL('image/jpeg', 0.85),
          width: canvas.width,
          height: canvas.height,
        });
        setProgress(Math.round((i / pdfJs.numPages) * 100));
      }

      setExtractedPages(results);
      setStatus('OCR selesai!');
    } catch (err) {
      setError(err?.message || 'Gagal menjalankan OCR. Pastikan koneksi data bahasa tersedia saat pertama kali.');
    } finally {
      if (worker) {
        await worker.terminate();
      }
      setBusy(false);
    }
  };

  const handleDownloadTxt = () => {
    const blob = new Blob([fullText], { type: 'text/plain;charset=utf-8' });
    downloadBlob(blob, `${stripExtension(file?.name || 'dokumen')}-ocr.txt`);
  };

  const handleDownloadSearchablePdf = async () => {
    if (!extractedPages.length) return;
    const outDoc = await PDFDocument.create();
    const font = await outDoc.embedFont(StandardFonts.Helvetica);

    for (const item of extractedPages) {
      const jpgBytes = await (await fetch(item.jpgUrl)).arrayBuffer();
      const img = await outDoc.embedJpg(jpgBytes);
      const w = item.width * 0.5;
      const h = item.height * 0.5;
      const page = outDoc.addPage([w, h]);
      // Draw invisible searchable text underneath image
      const safeText = item.text.replace(/[^\x20-\x7E\n]/g, ' ');
      const lines = safeText.split('\n').slice(0, 80);
      lines.forEach((line, idx) => {
        if (line.trim()) {
          page.drawText(line.slice(0, 120), {
            x: 12,
            y: Math.max(10, h - 18 - idx * 10),
            size: 8,
            font,
            color: rgb(1, 1, 1),
            opacity: 0.01,
          });
        }
      });
      page.drawImage(img, { x: 0, y: 0, width: w, height: h });
    }

    const bytes = await outDoc.save();
    downloadBytes(bytes, `${stripExtension(file?.name || 'dokumen')}-ocr.pdf`);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(fullText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      <DropZone
        files={file ? [file] : []}
        onFilesSelected={(selected) => {
          setFile(selected[0]);
          setExtractedPages([]);
          setError('');
        }}
        onRemoveFile={() => {
          setFile(null);
          setExtractedPages([]);
        }}
        label="Pilih PDF hasil scan untuk dikenali teksnya (OCR)"
        sublabel="Proses pengenalan karakter berjalan 100% di browser Anda"
        privacy="local"
      />

      {file && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Bahasa Dokumen
              </label>
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value)}
                disabled={busy}
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:border-lime-600 outline-none"
              >
                <option value="ind+eng">Bahasa Indonesia + Inggris</option>
                <option value="ind">Bahasa Indonesia saja</option>
                <option value="eng">Bahasa Inggris saja</option>
              </select>
            </div>
            <button
              type="button"
              onClick={handleRunOcr}
              disabled={busy}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-lime-600 hover:bg-lime-700 disabled:opacity-50 text-white font-semibold shadow-sm transition"
            >
              {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <FileText className="w-5 h-5" />}
              <span>{busy ? 'Memindai Teks...' : 'Mulai OCR PDF'}</span>
            </button>
          </div>

          {busy && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-medium text-slate-600">
                <span>{status}</span>
                <span>{progress}%</span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-lime-600 transition-all duration-200"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {error && (
        <div role="alert" className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      {extractedPages.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-slate-800">
              Hasil Teks OCR ({extractedPages.length} halaman)
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Tersalin!' : 'Salin Teks'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadTxt}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-xs font-semibold text-white"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh .TXT</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadSearchablePdf}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-lime-600 hover:bg-lime-700 text-xs font-semibold text-white"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh PDF OCR</span>
              </button>
            </div>
          </div>
          <textarea
            readOnly
            value={fullText}
            rows={12}
            className="w-full p-4 text-sm font-mono text-slate-700 bg-white focus:outline-none resize-y"
          />
        </div>
      )}
    </div>
  );
}
