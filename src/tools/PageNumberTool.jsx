import React, { useState } from 'react';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { Download, Loader2, CheckCircle2 } from 'lucide-react';
import DropZone from '../components/DropZone.jsx';
import { downloadBytes, stripExtension } from '../lib/pdfClient.js';

export default function PageNumberTool() {
  const [file, setFile] = useState(null);
  const [position, setPosition] = useState('bottom-center');
  const [format, setFormat] = useState('n-of-total'); // 'n' | 'n-of-total' | 'halaman-n'
  const [startNum, setStartNum] = useState(1);
  const [fontSize, setFontSize] = useState(11);
  const [margin, setMargin] = useState(24);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [doneMsg, setDoneMsg] = useState('');

  const handleApply = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    setDoneMsg('');
    try {
      const pdfDoc = await PDFDocument.load(await file.arrayBuffer());
      const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
      const pages = pdfDoc.getPages();
      const total = pages.length;

      pages.forEach((page, idx) => {
        const { width, height } = page.getSize();
        const num = startNum + idx;
        const label =
          format === 'n'
            ? `${num}`
            : format === 'halaman-n'
            ? `Halaman ${num} dari ${startNum + total - 1}`
            : `${num} / ${startNum + total - 1}`;

        const tw = font.widthOfTextAtSize(label, fontSize);
        const [vPos, hPos] = position.split('-');
        const y = vPos === 'top' ? height - margin - fontSize : margin;
        const x =
          hPos === 'left'
            ? margin
            : hPos === 'right'
            ? width - margin - tw
            : (width - tw) / 2;

        page.drawText(label, {
          x,
          y,
          size: fontSize,
          font,
          color: rgb(0.2, 0.23, 0.28),
        });
      });

      const out = await pdfDoc.save();
      downloadBytes(out, `${stripExtension(file.name)}-bernomor.pdf`);
      setDoneMsg(`Berhasil menambahkan nomor halaman pada ${total} halaman.`);
    } catch (err) {
      setError(err?.message || 'Gagal menambahkan nomor halaman.');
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
          setDoneMsg('');
          setError('');
        }}
        onRemoveFile={() => setFile(null)}
        label="Pilih file PDF untuk ditambahkan nomor halaman"
        privacy="local"
      />

      {file && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 shadow-sm">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Posisi Nomor</label>
              <select
                value={position}
                onChange={(e) => setPosition(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="bottom-center">Bawah Tengah</option>
                <option value="bottom-right">Bawah Kanan</option>
                <option value="bottom-left">Bawah Kiri</option>
                <option value="top-center">Atas Tengah</option>
                <option value="top-right">Atas Kanan</option>
                <option value="top-left">Atas Kiri</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Format Teks</label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="n-of-total">1 / 10</option>
                <option value="n">1</option>
                <option value="halaman-n">Halaman 1 dari 10</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Mulai dari Nomor</label>
              <input
                type="number"
                min="1"
                value={startNum}
                onChange={(e) => setStartNum(Math.max(1, Number(e.target.value) || 1))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Ukuran Font ({fontSize}pt)</label>
              <input
                type="range"
                min="8"
                max="22"
                value={fontSize}
                onChange={(e) => setFontSize(Number(e.target.value))}
                className="w-full mt-2 accent-indigo-600"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleApply}
              disabled={busy}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold shadow-sm transition"
            >
              {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <Download className="w-5 h-5" />}
              <span>{busy ? 'Memproses...' : 'Tambahkan Nomor & Unduh'}</span>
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
