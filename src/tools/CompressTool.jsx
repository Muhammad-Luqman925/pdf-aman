import React, { useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import { Download, Loader2, CheckCircle2 } from 'lucide-react';
import DropZone from '../components/DropZone.jsx';
import {
  downloadBytes,
  formatBytes,
  loadPdfJsDoc,
  renderPageToCanvas,
  stripExtension,
} from '../lib/pdfClient.js';

const PRESETS = [
  {
    id: 'lossless',
    label: 'Optimasi Struktur (Lossless)',
    desc: 'Pertahankan teks dapat dipilih & kualitas asli, bersihkan metadata berlebih.',
  },
  {
    id: 'balanced',
    label: 'Kompresi Seimbang (Direkomendasikan)',
    desc: 'Cocok untuk PDF hasil scan atau banyak gambar (130 DPI, kualitas 70%).',
    scale: 1.5,
    quality: 0.7,
  },
  {
    id: 'extreme',
    label: 'Kompresi Maksimal (Ukuran Terkecil)',
    desc: 'Memperkecil ukuran secara drastis untuk pengiriman cepat (96 DPI, kualitas 48%).',
    scale: 1.15,
    quality: 0.48,
  },
];

export default function CompressTool() {
  const [file, setFile] = useState(null);
  const [preset, setPreset] = useState('balanced');
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [resultInfo, setResultInfo] = useState(null);
  const [error, setError] = useState('');

  const handleCompress = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    setResultInfo(null);
    setProgress(5);
    try {
      let outBytes;
      if (preset === 'lossless') {
        const srcDoc = await PDFDocument.load(await file.arrayBuffer());
        srcDoc.setTitle('');
        srcDoc.setAuthor('');
        srcDoc.setSubject('');
        srcDoc.setKeywords([]);
        srcDoc.setProducer('');
        srcDoc.setCreator('');
        outBytes = await srcDoc.save({ useObjectStreams: true });
        setProgress(100);
      } else {
        const cfg = PRESETS.find((p) => p.id === preset);
        const pdfJs = await loadPdfJsDoc(file);
        const outDoc = await PDFDocument.create();
        for (let i = 1; i <= pdfJs.numPages; i++) {
          const { canvas } = await renderPageToCanvas(pdfJs, i, cfg.scale);
          const jpgDataUrl = canvas.toDataURL('image/jpeg', cfg.quality);
          const jpgBytes = await (await fetch(jpgDataUrl)).arrayBuffer();
          const img = await outDoc.embedJpg(jpgBytes);
          const page = await pdfJs.getPage(i);
          const vp = page.getViewport({ scale: 1 });
          const pdfPage = outDoc.addPage([vp.width, vp.height]);
          pdfPage.drawImage(img, { x: 0, y: 0, width: vp.width, height: vp.height });
          setProgress(Math.round((i / pdfJs.numPages) * 100));
        }
        outBytes = await outDoc.save({ useObjectStreams: true });
      }

      downloadBytes(outBytes, `${stripExtension(file.name)}-kompres.pdf`);
      const savedPct = Math.max(
        0,
        Math.round(((file.size - outBytes.byteLength) / file.size) * 100)
      );
      setResultInfo({
        before: file.size,
        after: outBytes.byteLength,
        savedPct,
      });
    } catch (err) {
      setError(err?.message || 'Gagal mengompres PDF.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <DropZone
        files={file ? [file] : []}
        onFilesSelected={(selected) => {
          setFile(selected[0]);
          setResultInfo(null);
          setError('');
        }}
        onRemoveFile={() => {
          setFile(null);
          setResultInfo(null);
        }}
        label="Pilih file PDF yang ingin dikompres"
        privacy="local"
      />

      {file && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 shadow-sm">
          <h3 className="font-semibold text-slate-800">Pilih Tingkat Kompresi</h3>
          <div className="grid sm:grid-cols-3 gap-3">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPreset(p.id)}
                className={`p-4 rounded-xl border text-left transition ${
                  preset === p.id
                    ? 'border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-600'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <p className="font-semibold text-sm text-slate-900">{p.label}</p>
                <p className="text-xs text-slate-500 mt-1">{p.desc}</p>
              </button>
            ))}
          </div>

          {busy && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-medium text-slate-600">
                <span>Mengompres dokumen...</span>
                <span>{progress}%</span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-600 transition-all duration-200"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleCompress}
              disabled={busy}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold shadow-sm transition"
            >
              {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <Download className="w-5 h-5" />}
              <span>{busy ? 'Mengompres...' : 'Kompres & Unduh PDF'}</span>
            </button>
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}
      {resultInfo && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>
              Kompresi selesai: <strong>{formatBytes(resultInfo.before)}</strong> →{' '}
              <strong>{formatBytes(resultInfo.after)}</strong>
            </span>
          </div>
          {resultInfo.savedPct > 0 && (
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-xs font-bold">
              Hemat {resultInfo.savedPct}%
            </span>
          )}
        </div>
      )}
    </div>
  );
}
