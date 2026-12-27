import React, { useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import { PDFDocument } from 'pdf-lib';
import { Download, Loader2, CheckCircle2 } from 'lucide-react';
import DropZone from '../components/DropZone.jsx';
import { downloadBlob, downloadBytes, stripExtension } from '../lib/pdfClient.js';

export default function WordConvertTool({ mode = 'pdf-to-word' }) {
  const isPdfToWord = mode === 'pdf-to-word';
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [previewHtml, setPreviewHtml] = useState('');
  const [doneMsg, setDoneMsg] = useState('');
  const [error, setError] = useState('');
  const previewRef = useRef(null);

  const handleConvertPdfToWord = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    setDoneMsg('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/pdf/to-docx', { method: 'POST', body: formData });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Gagal mengonversi PDF ke Word.');
      }
      const blob = await res.blob();
      downloadBlob(blob, `${stripExtension(file.name)}.docx`);
      setDoneMsg('Berhasil mengonversi PDF ke Word (.docx). Buffer memori server langsung dibersihkan.');
    } catch (err) {
      setError(err?.message || 'Terjadi kesalahan saat konversi.');
    } finally {
      setBusy(false);
    }
  };

  const handleLoadDocx = async (selected) => {
    const f = selected[0];
    setFile(f);
    setError('');
    setDoneMsg('');
    setPreviewHtml('');
    if (isPdfToWord) return;

    setBusy(true);
    try {
      const formData = new FormData();
      formData.append('file', f);
      const res = await fetch('/api/pdf/from-docx', { method: 'POST', body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal membaca file Word.');
      setPreviewHtml(data.html);
    } catch (err) {
      setError(err?.message || 'Gagal memuat file Word (.docx).');
      setFile(null);
    } finally {
      setBusy(false);
    }
  };

  const handleExportWordToPdf = async () => {
    if (!previewRef.current || !file) return;
    setBusy(true);
    setError('');
    setDoneMsg('');
    try {
      const canvas = await html2canvas(previewRef.current, {
        scale: 2,
        backgroundColor: '#ffffff',
        useCORS: true,
      });

      const pdfDoc = await PDFDocument.create();
      const pageWidth = 595.28; // A4 width in pt
      const pageHeight = 841.89; // A4 height in pt
      const margin = 36;
      const contentWidth = pageWidth - margin * 2;
      const contentHeight = pageHeight - margin * 2;

      const pxPerPt = canvas.width / contentWidth;
      const sliceHeightPx = Math.floor(contentHeight * pxPerPt);

      let offsetY = 0;
      while (offsetY < canvas.height) {
        const curHeight = Math.min(sliceHeightPx, canvas.height - offsetY);
        const sliceCanvas = document.createElement('canvas');
        sliceCanvas.width = canvas.width;
        sliceCanvas.height = curHeight;
        const ctx = sliceCanvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
        ctx.drawImage(canvas, 0, offsetY, canvas.width, curHeight, 0, 0, canvas.width, curHeight);

        const jpgUrl = sliceCanvas.toDataURL('image/jpeg', 0.94);
        const jpgBytes = await (await fetch(jpgUrl)).arrayBuffer();
        const img = await pdfDoc.embedJpg(jpgBytes);

        const page = pdfDoc.addPage([pageWidth, pageHeight]);
        const drawH = curHeight / pxPerPt;
        page.drawImage(img, {
          x: margin,
          y: pageHeight - margin - drawH,
          width: contentWidth,
          height: drawH,
        });

        offsetY += sliceHeightPx;
      }

      const bytes = await pdfDoc.save();
      downloadBytes(bytes, `${stripExtension(file.name)}.pdf`);
      setDoneMsg('Berhasil mengonversi Word (.docx) ke PDF!');
    } catch (err) {
      setError(err?.message || 'Gagal membuat PDF dari dokumen Word.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <DropZone
        accept={
          isPdfToWord
            ? '.pdf,application/pdf'
            : '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        }
        files={file ? [file] : []}
        onFilesSelected={handleLoadDocx}
        onRemoveFile={() => {
          setFile(null);
          setPreviewHtml('');
          setDoneMsg('');
        }}
        label={
          isPdfToWord
            ? 'Pilih file PDF untuk diubah menjadi Word (.docx)'
            : 'Pilih file Word (.docx) untuk diubah menjadi PDF'
        }
        sublabel="Diproses di RAM server pribadi tanpa menyimpan file Anda"
        privacy="server"
      />

      {isPdfToWord && file && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleConvertPdfToWord}
            disabled={busy}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold shadow-sm transition"
          >
            {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <Download className="w-5 h-5" />}
            <span>{busy ? 'Mengonversi...' : 'Konversi & Unduh Word (.docx)'}</span>
          </button>
        </div>
      )}

      {!isPdfToWord && busy && !previewHtml && (
        <div className="flex items-center justify-center py-8 gap-2 text-slate-600 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
          <span>Membaca struktur dokumen Word...</span>
        </div>
      )}

      {!isPdfToWord && previewHtml && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-700">Pratinjau Dokumen</span>
            <button
              type="button"
              onClick={handleExportWordToPdf}
              disabled={busy}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold shadow-sm transition"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              <span>{busy ? 'Membuat PDF...' : 'Unduh sebagai PDF'}</span>
            </button>
          </div>
          <div className="bg-slate-200/70 p-4 sm:p-8 rounded-2xl overflow-auto max-h-[600px]">
            <div
              ref={previewRef}
              className="docx-render-content bg-white mx-auto max-w-[760px] p-8 sm:p-12 shadow-md rounded-lg"
              dangerouslySetInnerHTML={{ __html: previewHtml }}
            />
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
