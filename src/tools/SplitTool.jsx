import React, { useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import JSZip from 'jszip';
import { Download, Loader2, CheckCircle2 } from 'lucide-react';
import DropZone from '../components/DropZone.jsx';
import { downloadBlob, downloadBytes, parsePageRanges, stripExtension } from '../lib/pdfClient.js';

export default function SplitTool() {
  const [file, setFile] = useState(null);
  const [totalPages, setTotalPages] = useState(0);
  const [mode, setMode] = useState('range'); // 'range' | 'all'
  const [rangeText, setRangeText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [doneMsg, setDoneMsg] = useState('');

  const handleSelect = async (selected) => {
    const f = selected[0];
    setFile(f);
    setError('');
    setDoneMsg('');
    try {
      const doc = await PDFDocument.load(await f.arrayBuffer());
      const count = doc.getPageCount();
      setTotalPages(count);
      setRangeText(`1-${Math.min(count, 2)}`);
    } catch (err) {
      setError('Gagal membaca PDF. Pastikan file valid dan tidak terkunci kata sandi.');
      setFile(null);
      setTotalPages(0);
    }
  };

  const handleSplit = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    setDoneMsg('');
    try {
      const srcDoc = await PDFDocument.load(await file.arrayBuffer());
      const baseName = stripExtension(file.name);

      if (mode === 'range') {
        const indices = parsePageRanges(rangeText, srcDoc.getPageCount());
        if (indices.length === 0) {
          setError('Rentang halaman tidak valid. Contoh: 1-3, 5');
          setBusy(false);
          return;
        }
        const outDoc = await PDFDocument.create();
        const copied = await outDoc.copyPages(srcDoc, indices);
        copied.forEach((p) => outDoc.addPage(p));
        const bytes = await outDoc.save();
        downloadBytes(bytes, `${baseName}-ekstrak.pdf`);
        setDoneMsg(`Berhasil mengekstrak ${indices.length} halaman ke file PDF baru.`);
      } else {
        const zip = new JSZip();
        const count = srcDoc.getPageCount();
        for (let i = 0; i < count; i++) {
          const single = await PDFDocument.create();
          const [page] = await single.copyPages(srcDoc, [i]);
          single.addPage(page);
          const bytes = await single.save();
          zip.file(`${baseName}-halaman-${i + 1}.pdf`, bytes);
        }
        const blob = await zip.generateAsync({ type: 'blob' });
        downloadBlob(blob, `${baseName}-semua-halaman.zip`);
        setDoneMsg(`Berhasil memisahkan ${count} halaman menjadi file terpisah (ZIP).`);
      }
    } catch (err) {
      setError(err?.message || 'Gagal memisahkan PDF.');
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
          setTotalPages(0);
        }}
        label="Pilih file PDF yang ingin dipisahkan"
        privacy="local"
      />

      {file && totalPages > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-slate-800">Pengaturan Pemisahan</h3>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">
              Total {totalPages} halaman
            </span>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setMode('range')}
              className={`p-4 rounded-xl border text-left transition ${
                mode === 'range'
                  ? 'border-orange-500 bg-orange-50/70 ring-1 ring-orange-500'
                  : 'border-slate-200 hover:bg-slate-50'
              }`}
            >
              <p className="font-semibold text-sm text-slate-900">Ekstrak Rentang Halaman</p>
              <p className="text-xs text-slate-500 mt-1">
                Pilih halaman tertentu (mis. 1-3, 5) menjadi 1 file PDF baru.
              </p>
            </button>
            <button
              type="button"
              onClick={() => setMode('all')}
              className={`p-4 rounded-xl border text-left transition ${
                mode === 'all'
                  ? 'border-orange-500 bg-orange-50/70 ring-1 ring-orange-500'
                  : 'border-slate-200 hover:bg-slate-50'
              }`}
            >
              <p className="font-semibold text-sm text-slate-900">Pisahkan Semua Halaman (ZIP)</p>
              <p className="text-xs text-slate-500 mt-1">
                Setiap halaman menjadi 1 file PDF terpisah dan diunduh sebagai ZIP.
              </p>
            </button>
          </div>

          {mode === 'range' && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Rentang Halaman (1 sampai {totalPages})
              </label>
              <input
                type="text"
                value={rangeText}
                onChange={(e) => setRangeText(e.target.value)}
                placeholder="Contoh: 1-3, 5, 7-9"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:border-orange-500 focus:ring-2 focus:ring-orange-200 outline-none text-sm"
              />
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSplit}
              disabled={busy}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-semibold shadow-sm transition"
            >
              {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <Download className="w-5 h-5" />}
              <span>{busy ? 'Memproses...' : 'Pisahkan & Unduh'}</span>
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
          <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
          <span>{doneMsg}</span>
        </div>
      )}
    </div>
  );
}
