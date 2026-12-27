import React, { useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import { ArrowLeft, ArrowRight, Copy, Trash2, Download, Loader2, CheckCircle2 } from 'lucide-react';
import DropZone from '../components/DropZone.jsx';
import {
  downloadBytes,
  loadPdfJsDoc,
  renderPageToDataUrl,
  stripExtension,
} from '../lib/pdfClient.js';

export default function OrganizeTool() {
  const [file, setFile] = useState(null);
  const [pages, setPages] = useState([]); // [{ uid, sourceIndex, thumb }]
  const [loadingThumbs, setLoadingThumbs] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [doneMsg, setDoneMsg] = useState('');

  const handleSelect = async (selected) => {
    const f = selected[0];
    setFile(f);
    setError('');
    setDoneMsg('');
    setLoadingThumbs(true);
    try {
      const pdfJs = await loadPdfJsDoc(f);
      const list = [];
      for (let i = 1; i <= pdfJs.numPages; i++) {
        const thumb = await renderPageToDataUrl(pdfJs, i, 0.35);
        list.push({ uid: `${i}-${Date.now()}-${Math.random()}`, sourceIndex: i - 1, thumb });
      }
      setPages(list);
    } catch (err) {
      setError('Gagal memuat halaman PDF. Pastikan file tidak terkunci kata sandi.');
      setFile(null);
      setPages([]);
    } finally {
      setLoadingThumbs(false);
    }
  };

  const move = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= pages.length) return;
    const next = [...pages];
    [next[idx], next[target]] = [next[target], next[idx]];
    setPages(next);
  };

  const duplicate = (idx) => {
    const item = pages[idx];
    const next = [...pages];
    next.splice(idx + 1, 0, {
      ...item,
      uid: `${item.sourceIndex}-${Date.now()}-${Math.random()}`,
    });
    setPages(next);
  };

  const remove = (idx) => {
    if (pages.length <= 1) return;
    setPages(pages.filter((_, i) => i !== idx));
  };

  const handleSave = async () => {
    if (!file || pages.length === 0) return;
    setBusy(true);
    setError('');
    setDoneMsg('');
    try {
      const srcDoc = await PDFDocument.load(await file.arrayBuffer());
      const outDoc = await PDFDocument.create();
      const copied = await outDoc.copyPages(
        srcDoc,
        pages.map((p) => p.sourceIndex)
      );
      copied.forEach((p) => outDoc.addPage(p));
      const bytes = await outDoc.save();
      downloadBytes(bytes, `${stripExtension(file.name)}-diatur.pdf`);
      setDoneMsg(`Berhasil menyimpan PDF baru dengan ${pages.length} halaman.`);
    } catch (err) {
      setError(err?.message || 'Gagal menyimpan PDF.');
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
        label="Pilih file PDF untuk diatur halamannya"
        privacy="local"
      />

      {loadingThumbs && (
        <div className="flex items-center justify-center py-10 text-slate-500 gap-2 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-rose-500" />
          <span>Membuat pratinjau halaman...</span>
        </div>
      )}

      {pages.length > 0 && !loadingThumbs && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-slate-700">
              {pages.length} Halaman — Urutkan, duplikat, atau hapus sesuai kebutuhan
            </p>
            <button
              type="button"
              onClick={handleSave}
              disabled={busy}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 disabled:opacity-50 text-white text-sm font-semibold shadow-sm transition"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              <span>{busy ? 'Menyimpan...' : 'Simpan & Unduh PDF'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {pages.map((p, idx) => (
              <div
                key={p.uid}
                className="bg-white rounded-xl border border-slate-200 p-2.5 flex flex-col gap-2 shadow-sm hover:border-rose-300 transition"
              >
                <div className="relative aspect-[3/4] bg-slate-100 rounded-lg overflow-hidden flex items-center justify-center">
                  <img src={p.thumb} alt={`Halaman ${idx + 1}`} className="w-full h-full object-contain" />
                  <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-slate-900/75 text-white text-[11px] font-bold">
                    {idx + 1}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-1">
                  <button
                    type="button"
                    onClick={() => move(idx, -1)}
                    disabled={idx === 0}
                    className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                    title="Geser kiri"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(idx, 1)}
                    disabled={idx === pages.length - 1}
                    className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                    title="Geser kanan"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => duplicate(idx)}
                    className="p-1.5 rounded-lg text-slate-600 hover:bg-blue-50 hover:text-blue-600"
                    title="Duplikat halaman"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(idx)}
                    disabled={pages.length <= 1}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                    title="Hapus halaman"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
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
