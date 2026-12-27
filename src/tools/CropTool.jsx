import React, { useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import { Download, Loader2, CheckCircle2 } from 'lucide-react';
import DropZone from '../components/DropZone.jsx';
import {
  downloadBytes,
  loadPdfJsDoc,
  renderPageToDataUrl,
  stripExtension,
} from '../lib/pdfClient.js';

export default function CropTool() {
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [totalPages, setTotalPages] = useState(0);
  const [margins, setMargins] = useState({ top: 5, bottom: 5, left: 5, right: 5 }); // percentages
  const [applyAll, setApplyAll] = useState(true);
  const [targetPage, setTargetPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [doneMsg, setDoneMsg] = useState('');

  const loadPreview = async (f, pageNum = 1) => {
    try {
      const pdfJs = await loadPdfJsDoc(f);
      setTotalPages(pdfJs.numPages);
      const url = await renderPageToDataUrl(pdfJs, Math.min(pageNum, pdfJs.numPages), 1.0);
      setPreviewUrl(url);
    } catch {
      setError('Gagal memuat pratinjau PDF.');
    }
  };

  const handleSelect = async (selected) => {
    const f = selected[0];
    setFile(f);
    setError('');
    setDoneMsg('');
    setTargetPage(1);
    await loadPreview(f, 1);
  };

  const handleCrop = async () => {
    if (!file) return;
    if (margins.left + margins.right >= 90 || margins.top + margins.bottom >= 90) {
      setError('Area potongan terlalu besar. Pastikan masih ada area halaman yang tersisa.');
      return;
    }
    setBusy(true);
    setError('');
    setDoneMsg('');
    try {
      const pdfDoc = await PDFDocument.load(await file.arrayBuffer());
      const pages = pdfDoc.getPages();

      pages.forEach((page, idx) => {
        if (!applyAll && idx + 1 !== targetPage) return;
        const { width, height } = page.getSize();
        const x = (margins.left / 100) * width;
        const y = (margins.bottom / 100) * height;
        const w = width * (1 - (margins.left + margins.right) / 100);
        const h = height * (1 - (margins.top + margins.bottom) / 100);
        page.setCropBox(x, y, w, h);
        page.setMediaBox(x, y, w, h);
      });

      const out = await pdfDoc.save();
      downloadBytes(out, `${stripExtension(file.name)}-dipotong.pdf`);
      setDoneMsg(
        applyAll
          ? `Berhasil memotong seluruh ${pages.length} halaman PDF.`
          : `Berhasil memotong halaman ${targetPage}.`
      );
    } catch (err) {
      setError(err?.message || 'Gagal memotong PDF.');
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
          setPreviewUrl('');
        }}
        label="Pilih file PDF untuk dipotong marginnya"
        privacy="local"
      />

      {file && previewUrl && (
        <div className="grid lg:grid-cols-5 gap-6">
          <div className="lg:col-span-3 bg-slate-200/70 rounded-2xl p-6 flex items-center justify-center">
            <div className="relative inline-block shadow-lg bg-white overflow-hidden">
              <img src={previewUrl} alt="Pratinjau halaman" className="max-h-[520px] w-auto block" />
              {/* Crop visual overlay */}
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  borderTop: `${margins.top * 4}px solid rgba(15,23,42,0.45)`,
                  borderBottom: `${margins.bottom * 4}px solid rgba(15,23,42,0.45)`,
                  borderLeft: `${margins.left * 3}px solid rgba(15,23,42,0.45)`,
                  borderRight: `${margins.right * 3}px solid rgba(15,23,42,0.45)`,
                }}
              />
              <div
                className="absolute border-2 border-dashed border-rose-500 pointer-events-none"
                style={{
                  top: `${margins.top}%`,
                  bottom: `${margins.bottom}%`,
                  left: `${margins.left}%`,
                  right: `${margins.right}%`,
                }}
              />
            </div>
          </div>

          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 space-y-5 shadow-sm h-fit">
            <h3 className="font-semibold text-slate-800">Atur Batas Potong (%)</h3>
            {[
              { key: 'top', label: 'Potong Atas' },
              { key: 'bottom', label: 'Potong Bawah' },
              { key: 'left', label: 'Potong Kiri' },
              { key: 'right', label: 'Potong Kanan' },
            ].map((item) => (
              <div key={item.key}>
                <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
                  <span>{item.label}</span>
                  <span>{margins[item.key]}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="40"
                  value={margins[item.key]}
                  onChange={(e) =>
                    setMargins((prev) => ({ ...prev, [item.key]: Number(e.target.value) }))
                  }
                  className="w-full accent-rose-600"
                />
              </div>
            ))}

            <div className="pt-2 border-t border-slate-100 space-y-3">
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={applyAll}
                  onChange={(e) => setApplyAll(e.target.checked)}
                  className="rounded accent-rose-600"
                />
                <span>Terapkan ke semua halaman ({totalPages} hal.)</span>
              </label>
              {!applyAll && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Pilih Halaman (1–{totalPages})
                  </label>
                  <input
                    type="number"
                    min="1"
                    max={totalPages}
                    value={targetPage}
                    onChange={(e) => {
                      const val = Math.max(1, Math.min(totalPages, Number(e.target.value) || 1));
                      setTargetPage(val);
                      loadPreview(file, val);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleCrop}
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-semibold shadow-sm transition"
            >
              {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <Download className="w-5 h-5" />}
              <span>{busy ? 'Memotong...' : 'Potong & Unduh PDF'}</span>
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
