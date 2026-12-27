import React, { useRef, useState } from 'react';
import { UploadCloud, FileText, X, ShieldCheck, Lock } from 'lucide-react';
import { formatBytes } from '../lib/pdfClient.js';

export default function DropZone({
  accept = '.pdf,application/pdf',
  multiple = false,
  files = [],
  onFilesSelected,
  onRemoveFile,
  label = 'Pilih file PDF atau seret ke sini',
  sublabel = 'Mendukung file hingga 50 MB',
  privacy = 'local',
}) {
  const inputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = (fileList) => {
    const arr = Array.from(fileList || []);
    if (arr.length === 0) return;
    onFilesSelected(multiple ? [...files, ...arr] : [arr[0]]);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  return (
    <div className="space-y-4">
      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 sm:p-10 text-center cursor-pointer transition-all ${
          isDragging
            ? 'border-emerald-500 bg-emerald-50/70 scale-[1.01]'
            : 'border-slate-300 bg-white hover:border-emerald-400 hover:bg-slate-50/70'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4 shadow-sm">
          <UploadCloud className="w-7 h-7" />
        </div>
        <p className="text-base sm:text-lg font-semibold text-slate-800">{label}</p>
        <p className="text-sm text-slate-500 mt-1">{sublabel}</p>
        <button
          type="button"
          className="mt-5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition"
        >
          {multiple ? 'Pilih File' : 'Pilih Satu File'}
        </button>

        <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1 rounded-full bg-slate-100 text-slate-600">
          {privacy === 'local' ? (
            <>
              <Lock className="w-3.5 h-3.5 text-emerald-600" />
              <span>Diproses 100% di browser Anda — file tidak diunggah ke server mana pun</span>
            </>
          ) : (
            <>
              <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
              <span>Diproses di RAM server pribadi Anda — langsung dihapus tanpa disimpan</span>
            </>
          )}
        </div>
      </div>

      {files.length > 0 && onRemoveFile && (
        <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
          {files.map((file, idx) => (
            <div key={`${file.name}-${idx}`} className="flex items-center justify-between px-4 py-3 gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-800 truncate">{file.name}</p>
                  <p className="text-xs text-slate-500">{formatBytes(file.size)}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onRemoveFile(idx)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                title="Hapus file"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
