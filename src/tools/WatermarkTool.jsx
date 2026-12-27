import React, { useState } from 'react';
import { PDFDocument, StandardFonts, rgb, degrees } from 'pdf-lib';
import { Download, Loader2, CheckCircle2 } from 'lucide-react';
import DropZone from '../components/DropZone.jsx';
import { downloadBytes, stripExtension } from '../lib/pdfClient.js';

function hexToRgb01(hex) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return rgb(Number.isNaN(r) ? 0.5 : r, Number.isNaN(g) ? 0.5 : g, Number.isNaN(b) ? 0.5 : b);
}

export default function WatermarkTool() {
  const [file, setFile] = useState(null);
  const [wmType, setWmType] = useState('text'); // 'text' | 'image'
  const [text, setText] = useState('RAHASIA');
  const [imageFile, setImageFile] = useState(null);
  const [fontSize, setFontSize] = useState(48);
  const [opacity, setOpacity] = useState(0.28);
  const [angle, setAngle] = useState(45);
  const [color, setColor] = useState('#dc2626');
  const [layout, setLayout] = useState('center'); // 'center' | 'tiled' | 'bottom-right'
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [doneMsg, setDoneMsg] = useState('');

  const handleApply = async () => {
    if (!file) return;
    if (wmType === 'text' && !text.trim()) {
      setError('Masukkan teks tanda air terlebih dahulu.');
      return;
    }
    if (wmType === 'image' && !imageFile) {
      setError('Pilih gambar logo/tanda air terlebih dahulu.');
      return;
    }

    setBusy(true);
    setError('');
    setDoneMsg('');
    try {
      const pdfDoc = await PDFDocument.load(await file.arrayBuffer());
      const pages = pdfDoc.getPages();

      if (wmType === 'text') {
        const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
        const col = hexToRgb01(color);

        for (const page of pages) {
          const { width, height } = page.getSize();
          const textWidth = font.widthOfTextAtSize(text, fontSize);

          if (layout === 'tiled') {
            const stepX = Math.max(textWidth + 80, 220);
            const stepY = 180;
            for (let x = -40; x < width + 100; x += stepX) {
              for (let y = 20; y < height + 100; y += stepY) {
                page.drawText(text, {
                  x,
                  y,
                  size: fontSize,
                  font,
                  color: col,
                  opacity,
                  rotate: degrees(angle),
                });
              }
            }
          } else if (layout === 'bottom-right') {
            page.drawText(text, {
              x: Math.max(20, width - textWidth - 30),
              y: 30,
              size: Math.min(fontSize, 28),
              font,
              color: col,
              opacity,
            });
          } else {
            page.drawText(text, {
              x: width / 2 - textWidth / 2,
              y: height / 2 - fontSize / 2,
              size: fontSize,
              font,
              color: col,
              opacity,
              rotate: degrees(angle),
            });
          }
        }
      } else {
        const imgBytes = await imageFile.arrayBuffer();
        const embedded =
          imageFile.type === 'image/png'
            ? await pdfDoc.embedPng(imgBytes)
            : await pdfDoc.embedJpg(imgBytes);
        for (const page of pages) {
          const { width, height } = page.getSize();
          const targetW = Math.min(width * 0.45, embedded.width);
          const targetH = (embedded.height / embedded.width) * targetW;
          const x = layout === 'bottom-right' ? width - targetW - 24 : (width - targetW) / 2;
          const y = layout === 'bottom-right' ? 24 : (height - targetH) / 2;
          page.drawImage(embedded, {
            x,
            y,
            width: targetW,
            height: targetH,
            opacity,
            rotate: layout === 'bottom-right' ? degrees(0) : degrees(angle),
          });
        }
      }

      const out = await pdfDoc.save();
      downloadBytes(out, `${stripExtension(file.name)}-watermark.pdf`);
      setDoneMsg('Tanda air berhasil diterapkan ke seluruh halaman PDF.');
    } catch (err) {
      setError(err?.message || 'Gagal menerapkan tanda air.');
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
        label="Pilih file PDF untuk diberi tanda air (watermark)"
        privacy="local"
      />

      {file && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 shadow-sm">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setWmType('text')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition ${
                wmType === 'text' ? 'bg-pink-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Tanda Air Teks
            </button>
            <button
              type="button"
              onClick={() => setWmType('image')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition ${
                wmType === 'image' ? 'bg-pink-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Tanda Air Gambar/Logo
            </button>
          </div>

          {wmType === 'text' ? (
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Teks Tanda Air</label>
                <input
                  type="text"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Ukuran ({fontSize}pt)</label>
                  <input
                    type="range"
                    min="14"
                    max="96"
                    value={fontSize}
                    onChange={(e) => setFontSize(Number(e.target.value))}
                    className="w-full mt-2 accent-pink-600"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Warna</label>
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="w-full h-10 rounded-xl border border-slate-300 cursor-pointer"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Pilih Gambar (PNG/JPG)</label>
              <input
                type="file"
                accept="image/png,image/jpeg"
                onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                className="block w-full text-sm text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-pink-50 file:text-pink-700 file:font-semibold"
              />
            </div>
          )}

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Posisi</label>
              <select
                value={layout}
                onChange={(e) => setLayout(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="center">Tengah Halaman</option>
                {wmType === 'text' && <option value="tiled">Pola Berulang (Diagonal)</option>}
                <option value="bottom-right">Pojok Kanan Bawah</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Transparansi ({Math.round(opacity * 100)}%)
              </label>
              <input
                type="range"
                min="0.08"
                max="0.95"
                step="0.05"
                value={opacity}
                onChange={(e) => setOpacity(Number(e.target.value))}
                className="w-full mt-2 accent-pink-600"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Sudut Rotasi ({angle}°)</label>
              <input
                type="range"
                min="-90"
                max="90"
                step="5"
                value={angle}
                onChange={(e) => setAngle(Number(e.target.value))}
                className="w-full mt-2 accent-pink-600"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleApply}
              disabled={busy}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-pink-600 hover:bg-pink-700 disabled:opacity-50 text-white font-semibold shadow-sm transition"
            >
              {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <Download className="w-5 h-5" />}
              <span>{busy ? 'Menerapkan...' : 'Terapkan & Unduh PDF'}</span>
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
