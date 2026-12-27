import React, { useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import { ArrowUp, ArrowDown, Trash2, Download, Loader2, CheckCircle2 } from 'lucide-react';
import DropZone from '../components/DropZone.jsx';
import { downloadBytes } from '../lib/pdfClient.js';

const PAGE_SIZES = {
  fit: { label: 'Sesuai Ukuran Gambar', w: null, h: null },
  a4: { label: 'A4 (210 × 297 mm)', w: 595.28, h: 841.89 },
  letter: { label: 'Letter (216 × 279 mm)', w: 612, h: 792 },
};

async function imageFileToPngBytes(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      canvas.toBlob(
        async (blob) => {
          if (!blob) return reject(new Error('Gagal memproses gambar.'));
          resolve(await blob.arrayBuffer());
        },
        'image/jpeg',
        0.92
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Gambar ${file.name} tidak valid.`));
    };
    img.src = url;
  });
}

export default function JpgToPdfTool() {
  const [files, setFiles] = useState([]);
  const [pageSize, setPageSize] = useState('a4');
  const [orientation, setOrientation] = useState('portrait');
  const [margin, setMargin] = useState(24);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [doneMsg, setDoneMsg] = useState('');

  const move = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= files.length) return;
    const next = [...files];
    [next[idx], next[target]] = [next[target], next[idx]];
    setFiles(next);
  };

  const handleBuild = async () => {
    if (files.length === 0) return;
    setBusy(true);
    setError('');
    setDoneMsg('');
    try {
      const pdfDoc = await PDFDocument.create();
      const sizeDef = PAGE_SIZES[pageSize];

      for (const f of files) {
        let embedded;
        if (f.type === 'image/jpeg' || f.type === 'image/jpg') {
          embedded = await pdfDoc.embedJpg(await f.arrayBuffer());
        } else if (f.type === 'image/png') {
          embedded = await pdfDoc.embedPng(await f.arrayBuffer());
        } else {
          const jpgBytes = await imageFileToPngBytes(f);
          embedded = await pdfDoc.embedJpg(jpgBytes);
        }

        const iw = embedded.width;
        const ih = embedded.height;

        if (pageSize === 'fit') {
          const page = pdfDoc.addPage([iw + margin * 2, ih + margin * 2]);
          page.drawImage(embedded, { x: margin, y: margin, width: iw, height: ih });
        } else {
          const pw = orientation === 'landscape' ? sizeDef.h : sizeDef.w;
          const ph = orientation === 'landscape' ? sizeDef.w : sizeDef.h;
          const page = pdfDoc.addPage([pw, ph]);
          const availW = pw - margin * 2;
          const availH = ph - margin * 2;
          const scale = Math.min(availW / iw, availH / ih);
          const drawW = iw * scale;
          const drawH = ih * scale;
          page.drawImage(embedded, {
            x: (pw - drawW) / 2,
            y: (ph - drawH) / 2,
            width: drawW,
            height: drawH,
          });
        }
      }

      const bytes = await pdfDoc.save();
      downloadBytes(bytes, 'gambar-ke-pdf.pdf');
      setDoneMsg(`Berhasil menggabungkan ${files.length} gambar menjadi 1 file PDF.`);
    } catch (err) {
      setError(err?.message || 'Gagal mengonversi gambar ke PDF.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <DropZone
        accept="image/jpeg,image/png,image/webp"
        multiple
        files={files}
        onFilesSelected={(selected) => {
          setFiles(selected);
          setDoneMsg('');
          setError('');
        }}
        label="Pilih gambar JPG, PNG, atau WebP"
        sublabel="Anda dapat memilih banyak gambar sekaligus dan mengatur urutannya"
        privacy="local"
      />

      {files.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 shadow-sm">
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Ukuran Halaman</label>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {Object.entries(PAGE_SIZES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Orientasi</label>
              <select
                value={orientation}
                onChange={(e) => setOrientation(e.target.value)}
                disabled={pageSize === 'fit'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white disabled:opacity-50"
              >
                <option value="portrait">Potret (Vertikal)</option>
                <option value="landscape">Lanskap (Horizontal)</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Margin</label>
              <select
                value={margin}
                onChange={(e) => setMargin(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value={0}>Tanpa Margin</option>
                <option value={24}>Kecil</option>
                <option value={48}>Besar</option>
              </select>
            </div>
          </div>

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
            {files.map((f, idx) => (
              <div key={`${f.name}-${idx}`} className="flex items-center justify-between px-4 py-2.5">
                <span className="text-sm text-slate-700 truncate">
                  <strong className="text-amber-600 mr-2">{idx + 1}.</strong>
                  {f.name}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => move(idx, -1)}
                    disabled={idx === 0}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(idx, 1)}
                    disabled={idx === files.length - 1}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setFiles(files.filter((_, i) => i !== idx))}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleBuild}
              disabled={busy}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-semibold shadow-sm transition"
            >
              {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <Download className="w-5 h-5" />}
              <span>{busy ? 'Membuat PDF...' : 'Buat & Unduh PDF'}</span>
            </button>
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}
      {doneMsg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-600" />
          <span>{doneMsg}</span>
        </div>
      )}
    </div>
  );
}
