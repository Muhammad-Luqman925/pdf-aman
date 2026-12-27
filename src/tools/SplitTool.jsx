import React, { useMemo, useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import JSZip from 'jszip';
import {
  Download,
  Loader2,
  CheckCircle2,
  Check,
  Scissors,
  ZoomIn,
  X,
} from 'lucide-react';
import DropZone from '../components/DropZone.jsx';
import {
  downloadBlob,
  downloadBytes,
  loadPdfJsDoc,
  parsePageRanges,
  renderPageToDataUrl,
  stripExtension,
} from '../lib/pdfClient.js';

function indicesToRangeText(indices) {
  if (!indices.length) return '';
  const sorted = [...new Set(indices)].sort((a, b) => a - b).map((i) => i + 1);
  const parts = [];
  let start = sorted[0];
  let prev = sorted[0];
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === prev + 1) {
      prev = sorted[i];
    } else {
      parts.push(start === prev ? `${start}` : `${start}-${prev}`);
      start = sorted[i];
      prev = sorted[i];
    }
  }
  parts.push(start === prev ? `${start}` : `${start}-${prev}`);
  return parts.join(', ');
}

export default function SplitTool() {
  const [file, setFile] = useState(null);
  const [pages, setPages] = useState([]); // [{ index, pageNum, thumb }]
  const [loadingThumbs, setLoadingThumbs] = useState(false);
  const [mode, setMode] = useState('range'); // 'range' | 'all'
  const [extractAsSeparate, setExtractAsSeparate] = useState(false);
  const [rangeText, setRangeText] = useState('');
  const [zoomedPage, setZoomedPage] = useState(null); // { pageNum, url }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [doneMsg, setDoneMsg] = useState('');

  const totalPages = pages.length;

  const selectedIndices = useMemo(() => {
    if (totalPages === 0) return [];
    if (mode === 'all') return pages.map((p) => p.index);
    if (!rangeText.trim()) return [];
    return parsePageRanges(rangeText, totalPages);
  }, [mode, rangeText, totalPages, pages]);

  const selectedSet = useMemo(() => new Set(selectedIndices), [selectedIndices]);

  const handleSelect = async (selected) => {
    const f = selected[0];
    setFile(f);
    setError('');
    setDoneMsg('');
    setPages([]);
    setZoomedPage(null);
    setLoadingThumbs(true);
    try {
      const pdfJs = await loadPdfJsDoc(f);
      const list = [];
      for (let i = 1; i <= pdfJs.numPages; i++) {
        const thumb = await renderPageToDataUrl(pdfJs, i, 0.45, 'image/jpeg', 0.85);
        list.push({ index: i - 1, pageNum: i, thumb });
      }
      setPages(list);
      setRangeText(`1-${list.length}`);
    } catch {
      setError('Gagal membaca PDF. Pastikan file valid dan tidak terkunci kata sandi.');
      setFile(null);
    } finally {
      setLoadingThumbs(false);
    }
  };

  const togglePage = (index) => {
    if (mode !== 'range') return;
    const next = new Set(selectedSet);
    if (next.has(index)) next.delete(index);
    else next.add(index);
    setRangeText(indicesToRangeText(Array.from(next)));
  };

  const selectPreset = (type) => {
    setMode('range');
    if (type === 'all') {
      setRangeText(`1-${totalPages}`);
    } else if (type === 'none') {
      setRangeText('');
    } else if (type === 'odd') {
      setRangeText(indicesToRangeText(pages.filter((_, i) => i % 2 === 0).map((p) => p.index)));
    } else if (type === 'even') {
      setRangeText(indicesToRangeText(pages.filter((_, i) => i % 2 === 1).map((p) => p.index)));
    }
  };

  const handleZoom = async (pageNum) => {
    if (!file) return;
    try {
      const pdfJs = await loadPdfJsDoc(file);
      const url = await renderPageToDataUrl(pdfJs, pageNum, 1.5, 'image/jpeg', 0.92);
      setZoomedPage({ pageNum, url });
    } catch {
      // Fallback to existing thumb
      const found = pages.find((p) => p.pageNum === pageNum);
      if (found) setZoomedPage({ pageNum, url: found.thumb });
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
        const indices = selectedIndices;
        if (indices.length === 0) {
          setError('Pilih minimal 1 halaman pada pratinjau atau masukkan rentang halaman yang valid.');
          setBusy(false);
          return;
        }

        if (!extractAsSeparate || indices.length === 1) {
          const outDoc = await PDFDocument.create();
          const copied = await outDoc.copyPages(srcDoc, indices);
          copied.forEach((p) => outDoc.addPage(p));
          const bytes = await outDoc.save();
          downloadBytes(bytes, `${baseName}-ekstrak.pdf`);
          setDoneMsg(`Berhasil mengekstrak ${indices.length} halaman terpilih ke 1 file PDF baru.`);
        } else {
          const zip = new JSZip();
          for (const idx of indices) {
            const single = await PDFDocument.create();
            const [page] = await single.copyPages(srcDoc, [idx]);
            single.addPage(page);
            const bytes = await single.save();
            zip.file(`${baseName}-halaman-${idx + 1}.pdf`, bytes);
          }
          const blob = await zip.generateAsync({ type: 'blob' });
          downloadBlob(blob, `${baseName}-halaman-terpilih.zip`);
          setDoneMsg(`Berhasil memisahkan ${indices.length} halaman terpilih menjadi file PDF terpisah (ZIP).`);
        }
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
        setDoneMsg(`Berhasil memisahkan semua ${count} halaman menjadi file terpisah (ZIP).`);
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
          setPages([]);
          setRangeText('');
          setDoneMsg('');
        }}
        label="Pilih file PDF yang ingin dipisahkan"
        privacy="local"
      />

      {loadingThumbs && (
        <div className="flex items-center justify-center py-10 text-slate-500 gap-2 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-orange-500" />
          <span>Memuat pratinjau isi setiap halaman...</span>
        </div>
      )}

      {file && totalPages > 0 && !loadingThumbs && (
        <div className="space-y-6">
          {/* Split settings panel */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold text-slate-800">Pengaturan Pemisahan</h3>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-orange-50 text-orange-700 border border-orange-200">
                {mode === 'all'
                  ? `Akan dipecah menjadi ${totalPages} file terpisah`
                  : `${selectedIndices.length} dari ${totalPages} halaman dipilih`}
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
                <p className="font-semibold text-sm text-slate-900">Pilih Halaman / Rentang</p>
                <p className="text-xs text-slate-500 mt-1">
                  Klik halaman pada pratinjau di bawah atau ketik rentang (mis. 1-3, 5).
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
                  Setiap halaman otomatis menjadi 1 file PDF sendiri dan diunduh sebagai ZIP.
                </p>
              </button>
            </div>

            {mode === 'range' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-sm font-medium text-slate-700">
                    Rentang Halaman (1 sampai {totalPages})
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: 'all', label: 'Pilih Semua' },
                      { id: 'none', label: 'Hapus Pilihan' },
                      { id: 'odd', label: 'Ganjil' },
                      { id: 'even', label: 'Genap' },
                    ].map((btn) => (
                      <button
                        key={btn.id}
                        type="button"
                        onClick={() => selectPreset(btn.id)}
                        className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                </div>

                <input
                  type="text"
                  value={rangeText}
                  onChange={(e) => setRangeText(e.target.value)}
                  placeholder="Klik halaman di bawah atau ketik mis. 1-3, 5"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:border-orange-500 focus:ring-2 focus:ring-orange-200 outline-none text-sm"
                />

                <label className="flex items-center gap-2 text-xs sm:text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={extractAsSeparate}
                    onChange={(e) => setExtractAsSeparate(e.target.checked)}
                    className="rounded accent-orange-500"
                  />
                  <span>Simpan setiap halaman terpilih sebagai file PDF terpisah (ZIP)</span>
                </label>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleSplit}
                disabled={busy || (mode === 'range' && selectedIndices.length === 0)}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-semibold shadow-sm transition"
              >
                {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <Download className="w-5 h-5" />}
                <span>
                  {busy
                    ? 'Memproses...'
                    : mode === 'all'
                    ? `Pisahkan ${totalPages} Halaman (ZIP)`
                    : `Pisahkan & Unduh (${selectedIndices.length} hal.)`}
                </span>
              </button>
            </div>
          </div>

          {/* Interactive Page Thumbnail Preview Grid */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-slate-800">
                Pratinjau Isi Halaman{' '}
                <span className="font-normal text-slate-500">
                  {mode === 'range'
                    ? '(Klik kartu halaman untuk memilih atau membatalkan)'
                    : '(Setiap halaman akan dipisah menjadi 1 file PDF terpisah)'}
                </span>
              </h4>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {pages.map((p) => {
                const isSelected = selectedSet.has(p.index);
                return (
                  <div
                    key={p.pageNum}
                    onClick={() => togglePage(p.index)}
                    className={`group relative bg-white rounded-xl border-2 p-2.5 flex flex-col gap-2 transition-all ${
                      mode === 'range' ? 'cursor-pointer' : ''
                    } ${
                      isSelected
                        ? 'border-orange-500 shadow-md ring-2 ring-orange-100'
                        : 'border-slate-200 opacity-65 hover:opacity-100 hover:border-slate-300'
                    }`}
                  >
                    <div className="relative aspect-[3/4] bg-slate-100 rounded-lg overflow-hidden flex items-center justify-center">
                      <img
                        src={p.thumb}
                        alt={`Halaman ${p.pageNum}`}
                        className="w-full h-full object-contain"
                      />

                      {/* Page number badge */}
                      <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-slate-900/80 text-white text-[11px] font-bold">
                        Hal. {p.pageNum}
                      </span>

                      {/* Selected / Split status badge */}
                      {mode === 'range' ? (
                        <span
                          className={`absolute top-1.5 right-1.5 w-6 h-6 rounded-full flex items-center justify-center border transition ${
                            isSelected
                              ? 'bg-orange-500 border-orange-500 text-white'
                              : 'bg-white/90 border-slate-300 text-transparent'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                        </span>
                      ) : (
                        <span className="absolute top-1.5 right-1.5 px-2 py-0.5 rounded-md bg-orange-500 text-white text-[10px] font-bold inline-flex items-center gap-1">
                          <Scissors className="w-3 h-3" />
                          <span>File {p.pageNum}</span>
                        </span>
                      )}

                      {/* Zoom button */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleZoom(p.pageNum);
                        }}
                        className="absolute bottom-1.5 right-1.5 p-1.5 rounded-lg bg-slate-900/75 hover:bg-slate-900 text-white opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition"
                        title="Perbesar halaman"
                      >
                        <ZoomIn className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between text-[11px] px-0.5">
                      <span className="font-semibold text-slate-700">Halaman {p.pageNum}</span>
                      <span
                        className={
                          isSelected ? 'text-orange-600 font-semibold' : 'text-slate-400'
                        }
                      >
                        {mode === 'all' ? `PDF #${p.pageNum}` : isSelected ? 'Dipilih' : 'Dilewati'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Zoom Modal */}
      {zoomedPage && (
        <div
          onClick={() => setZoomedPage(null)}
          className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-3xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <span className="font-bold text-sm text-slate-800">
                Pratinjau Halaman {zoomedPage.pageNum}
              </span>
              <button
                type="button"
                onClick={() => setZoomedPage(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 overflow-auto bg-slate-100 flex justify-center">
              <img
                src={zoomedPage.url}
                alt={`Pratinjau halaman ${zoomedPage.pageNum}`}
                className="max-w-full h-auto rounded-lg shadow bg-white"
              />
            </div>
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
