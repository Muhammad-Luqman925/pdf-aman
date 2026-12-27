import React, { useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import { ArrowUp, ArrowDown, Trash2, Download, Loader2, CheckCircle2, FileText } from 'lucide-react';
import DropZone from '../components/DropZone.jsx';
import { downloadBytes, formatBytes } from '../lib/pdfClient.js';

export default function MergeTool() {
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [doneMsg, setDoneMsg] = useState('');

  const move = (idx, dir) => {
    const next = [...files];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setFiles(next);
  };

  const remove = (idx) => {
    setFiles(files.filter((_, i) => i !== idx));
  };

  const handleMerge = async () => {
    if (files.length < 2) {
      setError('Pilih minimal 2 file PDF untuk digabungkan.');
      return;
    }
    setBusy(true);
    setError('');
    setDoneMsg('');
    try {
      const merged = await PDFDocument.create();
      let totalPages = 0;
      for (const file of files) {
        const bytes = await file.arrayBuffer();
        const doc = await PDFDocument.load(bytes, { ignoreEncryption: false });
        const copied = await merged.copyPages(doc, doc.getPageIndices());
        copied.forEach((p) => merged.addPage(p));
        totalPages += copied.length;
      }
      const out = await merged.save();
      downloadBytes(out, 'dokumen-gabungan.pdf');
      setDoneMsg(`Berhasil menggabungkan ${files.length} file (${totalPages} halaman).`);
    } catch (err) {
      setError(err?.message || 'Gagal menggabungkan PDF. Pastikan file tidak terkunci kata sandi.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <DropZone
        multiple
        files={files}
        onFilesSelected={(selected) => {
          setFiles(selected);
          setDoneMsg('');
          setError('');
        }}
        label="Pilih beberapa file PDF untuk digabungkan"
        sublabel="Anda dapat mengatur urutan file sebelum menggabungkannya"
        privacy="local"
      />

      {files.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-700">
              Urutan Penggabungan ({files.length} file)
            </span>
            <button
              type="button"
              onClick={() => setFiles([])}
              className="text-xs font-medium text-rose-600 hover:underline"
            >
              Hapus Semua
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {files.map((f, idx) => (
              <div key={`${f.name}-${idx}`} className="flex items-center justify-between px-4 py-3 gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-6 h-6 rounded-full bg-orange-100 text-orange-700 text-xs font-bold flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-800 truncate">{f.name}</p>
                    <p className="text-xs text-slate-500">{formatBytes(f.size)}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => move(idx, -1)}
                    disabled={idx === 0}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                    title="Pindah ke atas"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(idx, 1)}
                    disabled={idx === files.length - 1}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                    title="Pindah ke bawah"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(idx)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                    title="Hapus"
                  >
                    <Trash2 className="w-4 h-4" />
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

      {files.length > 0 && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleMerge}
            disabled={busy || files.length < 2}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-semibold shadow-sm transition"
          >
            {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <Download className="w-5 h-5" />}
            <span>{busy ? 'Menggabungkan...' : 'Gabungkan & Unduh PDF'}</span>
          </button>
        </div>
      )}
    </div>
  );
}
