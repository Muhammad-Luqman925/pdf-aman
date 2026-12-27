import React, { useState } from 'react';
import { PDFDocument, degrees } from 'pdf-lib';
import { RotateCw, RotateCcw, Download, Loader2, CheckCircle2 } from 'lucide-react';
import DropZone from '../components/DropZone.jsx';
import {
  downloadBytes,
  loadPdfJsDoc,
  renderPageToDataUrl,
  stripExtension,
} from '../lib/pdfClient.js';

export default function RotateTool() {
  const [file, setFile] = useState(null);
  const [pages, setPages] = useState([]); // [{ index, thumb, angle }]
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [doneMsg, setDoneMsg] = useState('');

  const handleSelect = async (selected) => {
    const f = selected[0];
    setFile(f);
    setError('');
    setDoneMsg('');
    setLoading(true);
    try {
      const pdfJs = await loadPdfJsDoc(f);
      const list = [];
      for (let i = 1; i <= pdfJs.numPages; i++) {
        const thumb = await renderPageToDataUrl(pdfJs, i, 0.35);
        list.push({ index: i - 1, thumb, angle: 0 });
      }
      setPages(list);
    } catch (err) {
      setError('Gagal memuat PDF. Pastikan file tidak terkunci.');
      setFile(null);
      setPages([]);
    } finally {
      setLoading(false);
    }
  };

  const rotateAll = (delta) => {
    setPages((prev) => prev.map((p) => ({ ...p, angle: (p.angle + delta + 360) % 360 })));
  };

  const rotateOne = (idx, delta) => {
    setPages((prev) =>
      prev.map((p, i) => (i === idx ? { ...p, angle: (p.angle + delta + 360) % 360 } : p))
    );
  };

  const handleSave = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    setDoneMsg('');
    try {
      const pdfDoc = await PDFDocument.load(await file.arrayBuffer());
      const docPages = pdfDoc.getPages();
      pages.forEach((p, idx) => {
        if (p.angle !== 0 && docPages[idx]) {
          const current = docPages[idx].getRotation().angle || 0;
          docPages[idx].setRotation(degrees((current + p.angle) % 360));
        }
      });
      const out = await pdfDoc.save();
      downloadBytes(out, `${stripExtension(file.name)}-diputar.pdf`);
      setDoneMsg('Berhasil memutar halaman dan mengunduh PDF.');
    } catch (err) {
      setError(err?.message || 'Gagal memutar PDF.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <DropZone
        files={file ? [file] : []}
        onFilesSelected={handleSelect}
        onRemoveFile={() => {
          setFile(null);
          setPages([]);
        }}
        label="Pilih file PDF untuk diputar"
        privacy="local"
      />

      {loading && (
        <div className="flex items-center justify-center py-10 text-slate-500 gap-2 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-fuchsia-600" />
          <span>Memuat pratinjau halaman...</span>
        </div>
      )}

      {pages.length > 0 && !loading && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => rotateAll(-90)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Putar Semua Kiri 90°</span>
              </button>
              <button
                type="button"
                onClick={() => rotateAll(90)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition"
              >
                <RotateCw className="w-4 h-4" />
                <span>Putar Semua Kanan 90°</span>
              </button>
            </div>
            <button
              type="button"
              onClick={handleSave}
              disabled={busy}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-700 disabled:opacity-50 text-white text-sm font-semibold shadow-sm transition"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              <span>{busy ? 'Menyimpan...' : 'Simpan & Unduh PDF'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {pages.map((p, idx) => (
              <div
                key={p.index}
                className="bg-white rounded-xl border border-slate-200 p-2.5 flex flex-col gap-2 shadow-sm"
              >
                <div className="relative aspect-[3/4] bg-slate-100 rounded-lg overflow-hidden flex items-center justify-center">
                  <img
                    src={p.thumb}
                    alt={`Halaman ${idx + 1}`}
                    style={{ transform: `rotate(${p.angle}deg)` }}
                    className="max-w-full max-h-full object-contain transition-transform duration-200"
                  />
                  <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-slate-900/75 text-white text-[11px] font-bold">
                    {idx + 1} {p.angle ? `(${p.angle}°)` : ''}
                  </span>
                </div>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => rotateOne(idx, -90)}
                    className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                    title="Putar kiri 90°"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => rotateOne(idx, 90)}
                    className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                    title="Putar kanan 90°"
                  >
                    <RotateCw className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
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
          <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
          <span>{doneMsg}</span>
        </div>
      )}
    </div>
  );
}
