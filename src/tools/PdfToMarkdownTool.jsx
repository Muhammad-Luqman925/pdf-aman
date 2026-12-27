import React, { useState } from 'react';
import { Copy, Check, Download, Loader2 } from 'lucide-react';
import DropZone from '../components/DropZone.jsx';
import { downloadBlob, loadPdfJsDoc, stripExtension } from '../lib/pdfClient.js';

export default function PdfToMarkdownTool() {
  const [file, setFile] = useState(null);
  const [markdown, setMarkdown] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const handleConvert = async (selected) => {
    const f = selected[0];
    setFile(f);
    setBusy(true);
    setError('');
    setMarkdown('');
    try {
      const pdfJs = await loadPdfJsDoc(f);
      const chunks = [];

      for (let pageNum = 1; pageNum <= pdfJs.numPages; pageNum++) {
        const page = await pdfJs.getPage(pageNum);
        const content = await page.getTextContent();
        const linesMap = new Map();

        for (const item of content.items) {
          if (!('str' in item) || !item.str.trim()) continue;
          const y = Math.round(item.transform[5] / 3) * 3;
          const fontSize = Math.abs(item.transform[0]) || Math.abs(item.transform[3]) || 11;
          if (!linesMap.has(y)) linesMap.set(y, { y, items: [], maxFont: fontSize });
          const entry = linesMap.get(y);
          entry.items.push({ x: item.transform[4], str: item.str });
          if (fontSize > entry.maxFont) entry.maxFont = fontSize;
        }

        const sortedLines = Array.from(linesMap.values()).sort((a, b) => b.y - a.y);
        const sizes = sortedLines.map((l) => l.maxFont).sort((a, b) => a - b);
        const median = sizes.length ? sizes[Math.floor(sizes.length / 2)] : 11;

        const pageLines = [];
        for (const line of sortedLines) {
          line.items.sort((a, b) => a.x - b.x);
          const txt = line.items.map((i) => i.str).join(' ').replace(/\s+/g, ' ').trim();
          if (!txt) continue;

          if (line.maxFont >= median * 1.45 && txt.length < 140) {
            pageLines.push(`# ${txt}`);
          } else if (line.maxFont >= median * 1.2 && txt.length < 140) {
            pageLines.push(`## ${txt}`);
          } else if (/^[•\-–—*]\s+/.test(txt)) {
            pageLines.push(`- ${txt.replace(/^[•\-–—*]\s+/, '')}`);
          } else {
            pageLines.push(txt);
          }
        }

        if (pdfJs.numPages > 1) {
          chunks.push(`<!-- Halaman ${pageNum} -->\n\n${pageLines.join('\n\n')}`);
        } else {
          chunks.push(pageLines.join('\n\n'));
        }
      }

      setMarkdown(chunks.join('\n\n---\n\n') || '*(Tidak ada teks yang dapat diekstrak dari PDF ini)*');
    } catch (err) {
      setError(err?.message || 'Gagal mengekstrak Markdown dari PDF.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(markdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    downloadBlob(blob, `${stripExtension(file?.name || 'dokumen')}.md`);
  };

  return (
    <div className="space-y-6">
      <DropZone
        files={file ? [file] : []}
        onFilesSelected={handleConvert}
        onRemoveFile={() => {
          setFile(null);
          setMarkdown('');
        }}
        label="Pilih file PDF untuk diubah menjadi Markdown (.md)"
        privacy="local"
      />

      {busy && (
        <div className="flex items-center justify-center py-8 gap-2 text-slate-600 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-violet-600" />
          <span>Mengekstrak struktur Markdown...</span>
        </div>
      )}

      {error && (
        <div role="alert" className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      {markdown && !busy && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-slate-800">Hasil Markdown</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Tersalin!' : 'Salin'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-xs font-semibold text-white"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh .MD</span>
              </button>
            </div>
          </div>
          <textarea
            value={markdown}
            onChange={(e) => setMarkdown(e.target.value)}
            rows={14}
            className="w-full p-4 text-sm font-mono text-slate-800 focus:outline-none resize-y"
          />
        </div>
      )}
    </div>
  );
}
