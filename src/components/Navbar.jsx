import React from 'react';
import { Shield, Lock, ArrowLeft } from 'lucide-react';

export default function Navbar({ activeTool, onGoHome, onSelectTool }) {
  return (
    <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onGoHome}
            className="flex items-center gap-2.5 group focus:outline-none"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white flex items-center justify-center shadow-sm group-hover:shadow transition">
              <Shield className="w-5 h-5" />
            </div>
            <div className="text-left">
              <span className="text-lg font-extrabold tracking-tight text-slate-900">
                PDF<span className="text-emerald-600">Aman</span>
              </span>
            </div>
          </button>

          {!activeTool && (
            <nav className="hidden md:flex items-center gap-1 ml-4">
              {[
                { id: 'merge', label: 'Gabungkan' },
                { id: 'split', label: 'Pisahkan' },
                { id: 'compress', label: 'Kompres' },
                { id: 'pdf-to-word', label: 'PDF ke Word' },
                { id: 'edit', label: 'Edit PDF' },
                { id: 'protect', label: 'Proteksi' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTool(item.id)}
                  className="px-3 py-1.5 rounded-lg text-sm font-medium text-slate-600 hover:text-emerald-700 hover:bg-emerald-50/70 transition"
                >
                  {item.label}
                </button>
              ))}
            </nav>
          )}
        </div>

        <div className="flex items-center gap-3">
          {activeTool && (
            <button
              type="button"
              onClick={onGoHome}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Semua Alat</span>
            </button>
          )}
          <div className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-800 text-xs font-semibold">
            <Lock className="w-3.5 h-3.5 text-emerald-600" />
            <span>Privasi Penuh • Nol Penyimpanan</span>
          </div>
        </div>
      </div>
    </header>
  );
}
