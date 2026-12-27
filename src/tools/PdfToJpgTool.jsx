import React, { useState } from 'react';
import JSZip from 'jszip';
import { Download, Loader2, CheckCircle2 } from 'lucide-react';
import DropZone from '../components/DropZone.jsx';
import {
  downloadBlob,
  loadPdfJsDoc,
  renderPageToCanvas,
  stripExtension,
} from '../lib/pdfClient.js';

export default function PdfToJpgTool() {
  const [file, setFile] = useState(null);
  const [format, setFormat] = useState('jpeg'); // 'jpeg' | 'png'
  const [dpiScale, setDpiScale] = useState(2); // 1 = 72dpi, 2 = 144dpi, 3 = 216dpi
  const [images, setImages] = useState([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');

  const handleConvert = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    setImages([]);
    setProgress(0);
    try {
      const pdfJs = await loadPdfJsDoc(file);
      const mime = format === 'png' ? 'image/png' : 'image/jpeg';
      const ext = format === 'png' ? 'png' : 'jpg';
      const out = [];

      for (let i = 1; i <= pdfJs.numPages; i++) {
        const { canvas } = await renderPageToCanvas(pdfJs, i, dpiScale);
        const dataUrl = canvas.toDataURL(mime, 0.92);
        out.push({
          page: i,
          dataUrl,
          filename: `${stripExtension(file.name)}-halaman-${i}.${ext}`,
        });
        setProgress(Math.round((i / pdfJs.numPages) * 100));
      }
      setImages(out);
    } catch (err) {
      setError(err?.message || 'Gagal mengonversi PDF ke gambar.');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadAll = async () => {
    if (images.length === 1) {
      const res = await fetch(images[0].dataUrl);
      downloadBlob(await res.blob(), images[0].filename);
      return;
    }
    const zip = new JSZip();
    for (const img of images) {
      const res = await fetch(img.dataUrl);
      zip.file(img.filename, await res.blob());
    }
    const blob = await zip.generateAsync({ type: 'blob' });
    downloadBlob(blob, `${stripExtension(file.name)}-gambar.zip`);
  };

  return (
    <div className="space-y-6">
      <DropZone
        files={file ? [file] : []}
        onFilesSelected={(selected) => {
          setFile(selected[0]);
          setImages([]);
          setError('');
        }}
        onRemoveFile={() => {
          setFile(null);
          setImages([]);
        }}
        label="Pilih file PDF untuk diubah menjadi gambar JPG/PNG"
        privacy="local"
      />

      {file && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 shadow-sm">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Format Gambar</label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="jpeg">JPG (Ukuran ringan)</option>
                <option value="png">PNG (Kualitas tajam tanpa kompresi)</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Resolusi</label>
              <select
                value={dpiScale}
                onChange={(e) => setDpiScale(Number(e.target.value))}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value={1.2}>Standar (Web / Ringan)</option>
                <option value={2}>Tinggi (Direkomendasikan)</option>
                <option value={3}>Sangat Tinggi (Cetak)</option>
              </select>
            </div>
          </div>

          {busy && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-medium text-slate-600">
                <span>Merender halaman...</span>
                <span>{progress}%</span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-amber-500 transition-all" style={{ width: `${progress}%` }} />
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleConvert}
              disabled={busy}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-semibold shadow-sm transition"
            >
              {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <Download className="w-5 h-5" />}
              <span>{busy ? 'Mengonversi...' : 'Konversi ke Gambar'}</span>
            </button>
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      {images.length > 0 && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-emerald-800 text-sm font-medium">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              <span>{images.length} gambar siap diunduh!</span>
            </div>
            <button
              type="button"
              onClick={handleDownloadAll}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm"
            >
              <Download className="w-4 h-4" />
              <span>{images.length > 1 ? 'Unduh Semua (ZIP)' : 'Unduh Gambar'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {images.map((img) => (
              <div key={img.page} className="bg-white rounded-xl border border-slate-200 p-2.5 space-y-2 shadow-sm">
                <img
                  src={img.dataUrl}
                  alt={`Halaman ${img.page}`}
                  className="w-full aspect-[3/4] object-contain bg-slate-100 rounded-lg"
                />
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-600">Hal. {img.page}</span>
                  <a
                    href={img.dataUrl}
                    download={img.filename}
                    className="text-xs font-semibold text-amber-600 hover:underline"
                  >
                    Unduh
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
