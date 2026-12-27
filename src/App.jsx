import React, { useEffect, useMemo, useState } from 'react';
import * as Icons from 'lucide-react';
import { Search, Lock, ShieldCheck, ArrowRight, Download, ExternalLink, X, FileCheck2 } from 'lucide-react';
import Navbar from './components/Navbar.jsx';
import { CATEGORIES, TOOLS } from './data/tools.js';
import { formatBytes, loadPdfJsDoc, renderPageToDataUrl, subscribeLastDownload } from './lib/pdfClient.js';

import MergeTool from './tools/MergeTool.jsx';
import SplitTool from './tools/SplitTool.jsx';
import OrganizeTool from './tools/OrganizeTool.jsx';
import RotateTool from './tools/RotateTool.jsx';
import CompressTool from './tools/CompressTool.jsx';
import OcrTool from './tools/OcrTool.jsx';
import PdfToJpgTool from './tools/PdfToJpgTool.jsx';
import JpgToPdfTool from './tools/JpgToPdfTool.jsx';
import PdfToMarkdownTool from './tools/PdfToMarkdownTool.jsx';
import WordConvertTool from './tools/WordConvertTool.jsx';
import WatermarkTool from './tools/WatermarkTool.jsx';
import PageNumberTool from './tools/PageNumberTool.jsx';
import CropTool from './tools/CropTool.jsx';
import SecurityTool from './tools/SecurityTool.jsx';
import EditSignRedactTool from './tools/EditSignRedactTool.jsx';

function ToolWorkspace({ tool }) {
  switch (tool.id) {
    case 'merge':
      return <MergeTool />;
    case 'split':
      return <SplitTool />;
    case 'organize':
      return <OrganizeTool />;
    case 'rotate':
      return <RotateTool />;
    case 'compress':
      return <CompressTool />;
    case 'ocr':
      return <OcrTool />;
    case 'pdf-to-jpg':
      return <PdfToJpgTool />;
    case 'jpg-to-pdf':
      return <JpgToPdfTool />;
    case 'pdf-to-markdown':
      return <PdfToMarkdownTool />;
    case 'pdf-to-word':
      return <WordConvertTool mode="pdf-to-word" />;
    case 'word-to-pdf':
      return <WordConvertTool mode="word-to-pdf" />;
    case 'watermark':
      return <WatermarkTool />;
    case 'page-numbers':
      return <PageNumberTool />;
    case 'crop':
      return <CropTool />;
    case 'protect':
      return <SecurityTool mode="protect" />;
    case 'unlock':
      return <SecurityTool mode="unlock" />;
    case 'edit':
      return <EditSignRedactTool mode="edit" />;
    case 'sign':
      return <EditSignRedactTool mode="sign" />;
    case 'redact':
      return <EditSignRedactTool mode="redact" />;
    default:
      return null;
  }
}

function PdfCanvasPreview({ blob }) {
  const [pageImages, setPageImages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErr('');
    setPageImages([]);

    (async () => {
      try {
        const doc = await loadPdfJsDoc(blob);
        const imgs = [];
        const maxPages = Math.min(doc.numPages, 10);
        for (let i = 1; i <= maxPages; i++) {
          const url = await renderPageToDataUrl(doc, i, 1.35, 'image/jpeg', 0.9);
          if (cancelled) return;
          imgs.push({ page: i, url });
        }
        setPageImages(imgs);
      } catch (e) {
        if (!cancelled) {
          setErr(
            e?.name === 'PasswordException'
              ? 'Pratinjau tidak tersedia untuk PDF terenkripsi.'
              : `Gagal memuat pratinjau: ${e?.message || 'Kesalahan tidak diketahui'}`
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [blob]);

  if (loading) {
    return (
      <div className="py-12 text-center text-xs text-slate-300">
        Merender pratinjau halaman PDF...
      </div>
    );
  }
  if (err) {
    return <div className="py-8 text-center text-xs text-amber-300">{err}</div>;
  }

  return (
    <div className="max-h-[58vh] overflow-y-auto space-y-4 p-4 bg-slate-800 rounded-xl border border-slate-700">
      {pageImages.map((item) => (
        <div key={item.page} className="space-y-1">
          <p className="text-[11px] font-semibold text-slate-400">Halaman {item.page}</p>
          <img
            src={item.url}
            alt={`Halaman ${item.page}`}
            className="w-full max-w-[680px] mx-auto rounded-lg shadow bg-white"
          />
        </div>
      ))}
    </div>
  );
}

export default function App() {
  const [activeToolId, setActiveToolId] = useState(null);
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [lastFile, setLastFile] = useState(null);
  const [showPreview, setShowPreview] = useState(false);

  useEffect(() => {
    return subscribeLastDownload((fileInfo) => {
      setLastFile(fileInfo);
      setShowPreview(false);
    });
  }, []);

  const activeTool = useMemo(
    () => TOOLS.find((t) => t.id === activeToolId) || null,
    [activeToolId]
  );

  const filteredTools = useMemo(() => {
    const q = search.trim().toLowerCase();
    return TOOLS.filter((t) => {
      const catOk = category === 'all' || t.category === category;
      const qOk =
        !q ||
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [category, search]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar
        activeTool={activeTool}
        onGoHome={() => setActiveToolId(null)}
        onSelectTool={(id) => setActiveToolId(id)}
      />

      <main className="flex-1">
        {!activeTool ? (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
            {/* Hero Section */}
            <div className="text-center max-w-3xl mx-auto space-y-4 mb-10">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>100% Privat • Tanpa Login • Tanpa Penyimpanan File • Tanpa AI Pihak Ketiga</span>
              </div>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 leading-tight">
                Semua alat PDF privat yang Anda butuhkan di satu tempat
              </h1>
              <p className="text-base sm:text-lg text-slate-600">
                Gabungkan, pisahkan, kompres, konversi, edit, tanda tangani, samarkan, dan proteksi
                dokumen PDF Anda dengan tenang — data sensitif tetap berada dalam kendali penuh Anda.
              </p>
            </div>

            {/* Category Pills + Search */}
            <div className="flex flex-col md:flex-row items-center justify-between gap-4 mb-8">
              <div className="flex flex-wrap items-center justify-center gap-2">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`px-4 py-2 rounded-full text-sm font-semibold transition ${
                      category === cat.id
                        ? 'bg-slate-900 text-white shadow-sm'
                        : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full md:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari alat PDF..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-full bg-white border border-slate-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none text-sm"
                />
              </div>
            </div>

            {/* Tool Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredTools.map((tool) => {
                const IconComp = Icons[tool.icon] || Icons.FileText;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => {
                      setActiveToolId(tool.id);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="group text-left bg-white rounded-2xl border border-slate-200/90 p-6 hover:border-emerald-400 hover:shadow-md transition-all flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-4">
                        <div
                          className={`w-12 h-12 rounded-xl ${tool.color} text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform`}
                        >
                          <IconComp className="w-6 h-6" />
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                            tool.privacy === 'local'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-blue-50 text-blue-700'
                          }`}
                        >
                          {tool.privacy === 'local' ? (
                            <>
                              <Lock className="w-3 h-3" />
                              <span>Lokal Browser</span>
                            </>
                          ) : (
                            <>
                              <ShieldCheck className="w-3 h-3" />
                              <span>Server Pribadi</span>
                            </>
                          )}
                        </span>
                      </div>

                      <h2 className="text-base font-bold text-slate-900 group-hover:text-emerald-700 transition">
                        {tool.name}
                      </h2>
                      <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">
                        {tool.description}
                      </p>
                    </div>

                    <div className="flex items-center text-xs font-semibold text-emerald-600 opacity-0 group-hover:opacity-100 transition">
                      <span>Buka alat</span>
                      <ArrowRight className="w-3.5 h-3.5 ml-1" />
                    </div>
                  </button>
                );
              })}
            </div>

            {filteredTools.length === 0 && (
              <div className="text-center py-16 text-slate-500 text-sm">
                Tidak ada alat PDF yang cocok dengan pencarian &ldquo;{search}&rdquo;.
              </div>
            )}
          </div>
        ) : (
          <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
            <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                {(() => {
                  const IconComp = Icons[activeTool.icon] || Icons.FileText;
                  return (
                    <div
                      className={`w-12 h-12 rounded-2xl ${activeTool.color} text-white flex items-center justify-center shadow-sm shrink-0`}
                    >
                      <IconComp className="w-6 h-6" />
                    </div>
                  );
                })()}
                <div>
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                    {activeTool.name}
                  </h1>
                  <p className="text-sm text-slate-600 mt-0.5">{activeTool.description}</p>
                </div>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold ${
                  activeTool.privacy === 'local'
                    ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                    : 'bg-blue-50 border border-blue-200 text-blue-800'
                }`}
              >
                {activeTool.privacy === 'local' ? (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    <span>100% Lokal di Browser</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Server Pribadi • Nol Penyimpanan</span>
                  </>
                )}
              </span>
            </div>

            <ToolWorkspace tool={activeTool} />
          </div>
        )}
      </main>

      {lastFile && (
        <div className="fixed bottom-4 inset-x-4 z-40 max-w-3xl mx-auto">
          <div className="bg-slate-900 text-white rounded-2xl shadow-2xl border border-slate-700 p-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                  <FileCheck2 className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold truncate">{lastFile.filename}</p>
                  <p className="text-xs text-slate-400">
                    Siap diunduh • {formatBytes(lastFile.size)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={lastFile.url}
                  download={lastFile.filename}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold transition"
                >
                  <Download className="w-4 h-4" />
                  <span>Unduh File</span>
                </a>
                {lastFile.type === 'application/pdf' && (
                  <button
                    type="button"
                    onClick={() => setShowPreview((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-xs font-semibold transition"
                  >
                    <span>{showPreview ? 'Tutup Pratinjau' : 'Lihat PDF'}</span>
                  </button>
                )}
                <a
                  href={lastFile.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-semibold transition"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Tab Baru</span>
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setLastFile(null);
                    setShowPreview(false);
                  }}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                  title="Tutup"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <p className="text-[11px] text-slate-400">
              Tips: Pada browser biasa file otomatis masuk ke folder <strong>Downloads</strong>. Jika Anda sedang menggunakan jendela pratinjau terbatas, klik <strong>Unduh File</strong> atau <strong>Tab Baru</strong> (lalu simpan dengan Ctrl+S).
            </p>

            {showPreview && lastFile.type === 'application/pdf' && lastFile.blob && (
              <PdfCanvasPreview blob={lastFile.blob} />
            )}
          </div>
        </div>
      )}

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <p className="font-medium text-slate-600">
            PDF Aman — Ruang kerja PDF pribadi tanpa penyimpanan dokumen & tanpa pelacak.
          </p>
          <p>15 alat 100% lokal di browser • 4 alat diproses sementara di RAM server pribadi</p>
        </div>
      </footer>
    </div>
  );
}
