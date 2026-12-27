import React, { useEffect, useRef, useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import {
  Type,
  Pencil,
  Square,
  Highlighter,
  ImagePlus,
  Undo2,
  Trash2,
  Download,
  ChevronLeft,
  ChevronRight,
  Loader2,
  CheckCircle2,
  PenLine,
} from 'lucide-react';
import DropZone from '../components/DropZone.jsx';
import {
  downloadBytes,
  loadPdfJsDoc,
  renderPageToCanvas,
  stripExtension,
} from '../lib/pdfClient.js';

export default function EditSignRedactTool({ mode = 'edit' }) {
  // mode: 'edit' | 'sign' | 'redact'
  const [file, setFile] = useState(null);
  const [pdfJsDoc, setPdfJsDoc] = useState(null);
  const [totalPages, setTotalPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageBg, setPageBg] = useState(null); // { dataUrl, width, height }

  // Annotations stored per page number: { [pageNum]: Array<Action> }
  const [annotations, setAnnotations] = useState({});
  const [activeBrush, setActiveBrush] = useState(
    mode === 'redact' ? 'redact' : mode === 'sign' ? 'sign' : 'text'
  );
  const [color, setColor] = useState(mode === 'redact' ? '#000000' : '#0f172a');
  const [textInput, setTextInput] = useState('Catatan baru');
  const [fontSize, setFontSize] = useState(18);

  // Signature state
  const [sigTab, setSigTab] = useState('draw'); // 'draw' | 'type' | 'upload'
  const [sigTyped, setSigTyped] = useState('Nama Anda');
  const [sigDataUrl, setSigDataUrl] = useState('');
  const sigCanvasRef = useRef(null);
  const sigDrawingRef = useRef(false);

  // Main overlay canvas drawing state
  const overlayRef = useRef(null);
  const isDrawingRef = useRef(false);
  const startPtRef = useRef(null);
  const currentPathRef = useRef([]);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [doneMsg, setDoneMsg] = useState('');

  useEffect(() => {
    setActiveBrush(mode === 'redact' ? 'redact' : mode === 'sign' ? 'sign' : 'text');
    setColor(mode === 'redact' ? '#000000' : '#0f172a');
    setAnnotations({});
    setDoneMsg('');
    setError('');
  }, [mode]);

  const loadPage = async (doc, pageNum) => {
    const { canvas, width, height } = await renderPageToCanvas(doc, pageNum, 1.4);
    setPageBg({ dataUrl: canvas.toDataURL('image/png'), width, height });
  };

  const handleFileSelect = async (selected) => {
    const f = selected[0];
    setFile(f);
    setError('');
    setDoneMsg('');
    setAnnotations({});
    try {
      const doc = await loadPdfJsDoc(f);
      setPdfJsDoc(doc);
      setTotalPages(doc.numPages);
      setCurrentPage(1);
      await loadPage(doc, 1);
    } catch {
      setError('Gagal membuka file PDF. Pastikan file tidak terkunci kata sandi.');
      setFile(null);
    }
  };

  // Redraw overlay canvas whenever pageBg or annotations change
  useEffect(() => {
    if (!overlayRef.current || !pageBg) return;
    const canvas = overlayRef.current;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const items = annotations[currentPage] || [];
    for (const item of items) {
      drawItem(ctx, item);
    }
  }, [pageBg, annotations, currentPage]);

  const drawItem = (ctx, item) => {
    ctx.save();
    if (item.type === 'text') {
      ctx.font = `600 ${item.fontSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = item.color;
      ctx.fillText(item.text, item.x, item.y);
    } else if (item.type === 'pen') {
      ctx.strokeStyle = item.color;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      item.points.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
    } else if (item.type === 'rect') {
      ctx.strokeStyle = item.color;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(item.x, item.y, item.w, item.h);
    } else if (item.type === 'highlight') {
      ctx.fillStyle = 'rgba(250, 204, 21, 0.38)';
      ctx.fillRect(item.x, item.y, item.w, item.h);
    } else if (item.type === 'redact') {
      ctx.fillStyle = '#000000';
      ctx.fillRect(item.x, item.y, item.w, item.h);
    } else if (item.type === 'image' && item.imgEl) {
      ctx.drawImage(item.imgEl, item.x, item.y, item.w, item.h);
    }
    ctx.restore();
  };

  const getCanvasPoint = (e) => {
    const canvas = overlayRef.current;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  };

  const addAnnotation = (item) => {
    setAnnotations((prev) => ({
      ...prev,
      [currentPage]: [...(prev[currentPage] || []), item],
    }));
  };

  const handlePointerDown = (e) => {
    if (!overlayRef.current) return;
    const pt = getCanvasPoint(e);

    if (activeBrush === 'text') {
      if (!textInput.trim()) return;
      addAnnotation({ type: 'text', x: pt.x, y: pt.y, text: textInput, color, fontSize });
      return;
    }

    if (activeBrush === 'sign') {
      if (!sigDataUrl) {
        setError('Buat atau unggah tanda tangan terlebih dahulu di panel atas.');
        return;
      }
      setError('');
      const img = new Image();
      img.onload = () => {
        const w = 180;
        const h = (img.height / img.width) * w;
        addAnnotation({ type: 'image', x: pt.x - w / 2, y: pt.y - h / 2, w, h, imgEl: img, dataUrl: sigDataUrl });
      };
      img.src = sigDataUrl;
      return;
    }

    isDrawingRef.current = true;
    startPtRef.current = pt;
    currentPathRef.current = [pt];
  };

  const handlePointerMove = (e) => {
    if (!isDrawingRef.current || !overlayRef.current) return;
    const pt = getCanvasPoint(e);
    const canvas = overlayRef.current;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    (annotations[currentPage] || []).forEach((it) => drawItem(ctx, it));

    if (activeBrush === 'pen') {
      currentPathRef.current.push(pt);
      drawItem(ctx, { type: 'pen', points: currentPathRef.current, color });
    } else if (['rect', 'highlight', 'redact'].includes(activeBrush)) {
      const s = startPtRef.current;
      drawItem(ctx, {
        type: activeBrush,
        x: Math.min(s.x, pt.x),
        y: Math.min(s.y, pt.y),
        w: Math.abs(pt.x - s.x),
        h: Math.abs(pt.y - s.y),
        color,
      });
    }
  };

  const handlePointerUp = (e) => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    const pt = getCanvasPoint(e);

    if (activeBrush === 'pen' && currentPathRef.current.length > 1) {
      addAnnotation({ type: 'pen', points: [...currentPathRef.current], color });
    } else if (['rect', 'highlight', 'redact'].includes(activeBrush) && startPtRef.current) {
      const s = startPtRef.current;
      const w = Math.abs(pt.x - s.x);
      const h = Math.abs(pt.y - s.y);
      if (w > 4 && h > 4) {
        addAnnotation({
          type: activeBrush,
          x: Math.min(s.x, pt.x),
          y: Math.min(s.y, pt.y),
          w,
          h,
          color,
        });
      }
    }
    startPtRef.current = null;
    currentPathRef.current = [];
  };

  const handleStampImage = (e) => {
    const imgFile = e.target.files?.[0];
    if (!imgFile || !pageBg) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result;
      const img = new Image();
      img.onload = () => {
        const w = Math.min(220, pageBg.width * 0.4);
        const h = (img.height / img.width) * w;
        addAnnotation({
          type: 'image',
          x: (pageBg.width - w) / 2,
          y: (pageBg.height - h) / 2,
          w,
          h,
          imgEl: img,
          dataUrl,
        });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(imgFile);
    e.target.value = '';
  };

  // Signature pad helpers
  const buildTypedSignature = () => {
    const c = document.createElement('canvas');
    c.width = 420;
    c.height = 140;
    const ctx = c.getContext('2d');
    ctx.font = '64px "Caveat", cursive';
    ctx.fillStyle = '#0f172a';
    ctx.textBaseline = 'middle';
    ctx.fillText(sigTyped || 'Tanda Tangan', 20, 75);
    setSigDataUrl(c.toDataURL('image/png'));
  };

  const handleSigPadDown = (e) => {
    const c = sigCanvasRef.current;
    if (!c) return;
    sigDrawingRef.current = true;
    const rect = c.getBoundingClientRect();
    const ctx = c.getContext('2d');
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
  };

  const handleSigPadMove = (e) => {
    if (!sigDrawingRef.current || !sigCanvasRef.current) return;
    const c = sigCanvasRef.current;
    const rect = c.getBoundingClientRect();
    const ctx = c.getContext('2d');
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.stroke();
  };

  const handleSigPadUp = () => {
    if (!sigDrawingRef.current || !sigCanvasRef.current) return;
    sigDrawingRef.current = false;
    setSigDataUrl(sigCanvasRef.current.toDataURL('image/png'));
  };

  const clearSigPad = () => {
    const c = sigCanvasRef.current;
    if (c) c.getContext('2d').clearRect(0, 0, c.width, c.height);
    setSigDataUrl('');
  };

  const undo = () => {
    setAnnotations((prev) => {
      const list = prev[currentPage] || [];
      if (!list.length) return prev;
      return { ...prev, [currentPage]: list.slice(0, -1) };
    });
  };

  const handleSave = async () => {
    if (!file || !pdfJsDoc) return;
    setBusy(true);
    setError('');
    setDoneMsg('');
    try {
      if (mode === 'redact') {
        // Permanent redaction: rasterize every annotated page so underlying text is truly destroyed
        const srcDoc = await PDFDocument.load(await file.arrayBuffer());
        const outDoc = await PDFDocument.create();

        for (let p = 1; p <= pdfJsDoc.numPages; p++) {
          const items = annotations[p] || [];
          if (items.length === 0) {
            const [copied] = await outDoc.copyPages(srcDoc, [p - 1]);
            outDoc.addPage(copied);
          } else {
            const { canvas } = await renderPageToCanvas(pdfJsDoc, p, 1.4);
            const ctx = canvas.getContext('2d');
            items.forEach((it) => drawItem(ctx, it));
            const jpgUrl = canvas.toDataURL('image/jpeg', 0.92);
            const jpgBytes = await (await fetch(jpgUrl)).arrayBuffer();
            const img = await outDoc.embedJpg(jpgBytes);
            const pageMeta = await pdfJsDoc.getPage(p);
            const vp = pageMeta.getViewport({ scale: 1 });
            const newPage = outDoc.addPage([vp.width, vp.height]);
            newPage.drawImage(img, { x: 0, y: 0, width: vp.width, height: vp.height });
          }
        }
        const bytes = await outDoc.save();
        downloadBytes(bytes, `${stripExtension(file.name)}-disamarkan.pdf`);
        setDoneMsg('Informasi sensitif telah disamarkan secara permanen (halaman dirasterisasi).');
      } else {
        // Edit / Sign: overlay transparent PNG annotation layer onto original vector PDF pages
        const pdfDoc = await PDFDocument.load(await file.arrayBuffer());
        const docPages = pdfDoc.getPages();

        for (const [pageStr, items] of Object.entries(annotations)) {
          if (!items || items.length === 0) continue;
          const pageNum = Number(pageStr);
          const pageMeta = await pdfJsDoc.getPage(pageNum);
          const vp = pageMeta.getViewport({ scale: 1.4 });
          const tempCanvas = document.createElement('canvas');
          tempCanvas.width = Math.floor(vp.width);
          tempCanvas.height = Math.floor(vp.height);
          const ctx = tempCanvas.getContext('2d');
          items.forEach((it) => drawItem(ctx, it));

          const pngUrl = tempCanvas.toDataURL('image/png');
          const pngBytes = await (await fetch(pngUrl)).arrayBuffer();
          const pngImg = await pdfDoc.embedPng(pngBytes);
          const pdfPage = docPages[pageNum - 1];
          const { width, height } = pdfPage.getSize();
          pdfPage.drawImage(pngImg, { x: 0, y: 0, width, height });
        }

        const bytes = await pdfDoc.save();
        const suffix = mode === 'sign' ? 'ditandatangani' : 'diedit';
        downloadBytes(bytes, `${stripExtension(file.name)}-${suffix}.pdf`);
        setDoneMsg(
          mode === 'sign'
            ? 'PDF berhasil ditandatangani dan diunduh!'
            : 'Perubahan edit PDF berhasil disimpan dan diunduh!'
        );
      }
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
        onFilesSelected={handleFileSelect}
        onRemoveFile={() => {
          setFile(null);
          setPageBg(null);
          setAnnotations({});
        }}
        label={
          mode === 'sign'
            ? 'Pilih file PDF untuk ditandatangani'
            : mode === 'redact'
            ? 'Pilih file PDF yang berisi data sensitif untuk disamarkan permanen'
            : 'Pilih file PDF untuk diedit (tambah teks, coretan, bentuk, atau gambar)'
        }
        privacy="local"
      />

      {file && pageBg && (
        <div className="space-y-4">
          {/* Signature Studio Panel */}
          {mode === 'sign' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold text-sm text-slate-800 flex items-center gap-2">
                  <PenLine className="w-4 h-4 text-sky-600" />
                  <span>1. Buat Tanda Tangan Anda, lalu klik di halaman PDF untuk menempelkannya</span>
                </h3>
                <div className="flex gap-1.5">
                  {[
                    { id: 'draw', label: 'Gambar' },
                    { id: 'type', label: 'Ketik' },
                    { id: 'upload', label: 'Unggah PNG' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSigTab(t.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                        sigTab === t.id ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {sigTab === 'draw' && (
                <div className="flex flex-wrap items-center gap-4">
                  <canvas
                    ref={sigCanvasRef}
                    width={360}
                    height={110}
                    onMouseDown={handleSigPadDown}
                    onMouseMove={handleSigPadMove}
                    onMouseUp={handleSigPadUp}
                    onMouseLeave={handleSigPadUp}
                    className="border border-dashed border-slate-300 rounded-xl bg-slate-50 cursor-crosshair"
                  />
                  <button
                    type="button"
                    onClick={clearSigPad}
                    className="px-3 py-2 rounded-lg text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200"
                  >
                    Hapus Coretan
                  </button>
                </div>
              )}

              {sigTab === 'type' && (
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="text"
                    value={sigTyped}
                    onChange={(e) => setSigTyped(e.target.value)}
                    className="px-4 py-2 rounded-xl border border-slate-300 font-signature text-3xl text-slate-900 w-72"
                  />
                  <button
                    type="button"
                    onClick={buildTypedSignature}
                    className="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold"
                  >
                    Gunakan Tanda Tangan Ini
                  </button>
                </div>
              )}

              {sigTab === 'upload' && (
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const reader = new FileReader();
                    reader.onload = () => setSigDataUrl(reader.result);
                    reader.readAsDataURL(f);
                  }}
                  className="text-sm text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-sky-50 file:text-sky-700 file:font-semibold"
                />
              )}

              {sigDataUrl && (
                <div className="inline-flex items-center gap-3 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-medium">
                  <img src={sigDataUrl} alt="Tanda tangan siap" className="h-8 bg-white rounded px-2 border" />
                  <span>Tanda tangan siap! Klik di mana saja pada halaman PDF di bawah untuk menempelkannya.</span>
                </div>
              )}
            </div>
          )}

          {/* Toolbar */}
          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-3 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              {mode === 'edit' && (
                <>
                  {[
                    { id: 'text', icon: Type, label: 'Teks' },
                    { id: 'pen', icon: Pencil, label: 'Coret' },
                    { id: 'rect', icon: Square, label: 'Kotak' },
                    { id: 'highlight', icon: Highlighter, label: 'Stabilo' },
                  ].map((b) => {
                    const Icon = b.icon;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setActiveBrush(b.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                          activeBrush === b.id
                            ? 'bg-purple-600 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span>{b.label}</span>
                      </button>
                    );
                  })}

                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer">
                    <ImagePlus className="w-4 h-4" />
                    <span>Sisip Gambar</span>
                    <input type="file" accept="image/png,image/jpeg" onChange={handleStampImage} className="hidden" />
                  </label>

                  <input
                    type="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="w-8 h-8 rounded-lg border border-slate-300 cursor-pointer"
                    title="Warna"
                  />

                  {activeBrush === 'text' && (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={textInput}
                        onChange={(e) => setTextInput(e.target.value)}
                        placeholder="Ketik teks lalu klik halaman..."
                        className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs w-44"
                      />
                      <input
                        type="number"
                        min="10"
                        max="64"
                        value={fontSize}
                        onChange={(e) => setFontSize(Number(e.target.value) || 16)}
                        className="px-2 py-1.5 rounded-lg border border-slate-300 text-xs w-14"
                        title="Ukuran font"
                      />
                    </div>
                  )}
                </>
              )}

              {mode === 'redact' && (
                <span className="text-xs font-semibold text-slate-700 px-2">
                  Seret kotak hitam di atas teks/area sensitif yang ingin dihapus permanen
                </span>
              )}

              <button
                type="button"
                onClick={undo}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
              >
                <Undo2 className="w-4 h-4" />
                <span>Undo</span>
              </button>
              <button
                type="button"
                onClick={() => setAnnotations((prev) => ({ ...prev, [currentPage]: [] }))}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold"
              >
                <Trash2 className="w-4 h-4" />
                <span>Bersihkan Hal.</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              {totalPages > 1 && (
                <div className="flex items-center gap-1 bg-slate-100 rounded-xl px-2 py-1 text-xs font-semibold text-slate-700">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => {
                      const next = currentPage - 1;
                      setCurrentPage(next);
                      loadPage(pdfJsDoc, next);
                    }}
                    className="p-1 disabled:opacity-30"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span>
                    {currentPage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={currentPage >= totalPages}
                    onClick={() => {
                      const next = currentPage + 1;
                      setCurrentPage(next);
                      loadPage(pdfJsDoc, next);
                    }}
                    className="p-1 disabled:opacity-30"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={handleSave}
                disabled={busy}
                className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl disabled:opacity-50 text-white text-xs sm:text-sm font-semibold shadow-sm transition ${
                  mode === 'redact'
                    ? 'bg-slate-800 hover:bg-slate-900'
                    : mode === 'sign'
                    ? 'bg-sky-600 hover:bg-sky-700'
                    : 'bg-purple-600 hover:bg-purple-700'
                }`}
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                <span>{busy ? 'Menyimpan...' : 'Simpan & Unduh PDF'}</span>
              </button>
            </div>
          </div>

          {/* Interactive PDF Canvas */}
          <div className="bg-slate-200/75 rounded-2xl p-4 sm:p-6 overflow-auto flex justify-center">
            <div className="relative inline-block shadow-lg bg-white select-none">
              <img
                src={pageBg.dataUrl}
                alt={`Halaman ${currentPage}`}
                className="block max-w-full h-auto pointer-events-none"
                style={{ width: pageBg.width, maxWidth: '100%' }}
              />
              <canvas
                ref={overlayRef}
                width={pageBg.width}
                height={pageBg.height}
                onMouseDown={handlePointerDown}
                onMouseMove={handlePointerMove}
                onMouseUp={handlePointerUp}
                onMouseLeave={handlePointerUp}
                className="absolute inset-0 w-full h-full cursor-crosshair"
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
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{doneMsg}</span>
        </div>
      )}
    </div>
  );
}
