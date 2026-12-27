import React, { useState } from 'react';
import { Lock, Unlock, Eye, EyeOff, Loader2, CheckCircle2 } from 'lucide-react';
import DropZone from '../components/DropZone.jsx';
import { downloadBlob, stripExtension } from '../lib/pdfClient.js';

export default function SecurityTool({ mode = 'protect' }) {
  const isProtect = mode === 'protect';
  const [file, setFile] = useState(null);
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [allowPrint, setAllowPrint] = useState(true);
  const [allowCopy, setAllowCopy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [doneMsg, setDoneMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) return;
    if (!password.trim()) {
      setError('Masukkan kata sandi terlebih dahulu.');
      return;
    }

    setBusy(true);
    setError('');
    setDoneMsg('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('password', password);
      if (isProtect) {
        formData.append('allowPrint', String(allowPrint));
        formData.append('allowCopy', String(allowCopy));
      }

      const endpoint = isProtect ? '/api/pdf/protect' : '/api/pdf/unlock';
      const res = await fetch(endpoint, { method: 'POST', body: formData });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Gagal memproses file PDF.');
      }

      const blob = await res.blob();
      const suffix = isProtect ? 'terproteksi' : 'terbuka';
      downloadBlob(blob, `${stripExtension(file.name)}-${suffix}.pdf`);
      setDoneMsg(
        isProtect
          ? 'PDF berhasil dikunci dengan kata sandi dan diunduh. Buffer memori langsung dibersihkan.'
          : 'Kunci kata sandi PDF berhasil dihapus dan file diunduh.'
      );
      setPassword('');
    } catch (err) {
      setError(err?.message || 'Terjadi kesalahan saat memproses PDF.');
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
        label={
          isProtect
            ? 'Pilih file PDF yang ingin dikunci dengan kata sandi'
            : 'Pilih file PDF terkunci yang ingin dibuka kata sandinya'
        }
        sublabel="Diproses di RAM server pribadi Anda — file dan kata sandi tidak pernah dicatat atau disimpan"
        privacy="server"
      />

      {file && (
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 shadow-sm"
        >
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              {isProtect ? 'Atur Kata Sandi PDF' : 'Masukkan Kata Sandi PDF Saat Ini'}
            </label>
            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi..."
                className="w-full px-4 py-2.5 pr-11 rounded-xl border border-slate-300 focus:border-teal-600 focus:ring-2 focus:ring-teal-100 outline-none text-sm"
                required
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {isProtect && (
            <div className="flex flex-wrap gap-6 pt-1">
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowPrint}
                  onChange={(e) => setAllowPrint(e.target.checked)}
                  className="rounded accent-teal-600"
                />
                <span>Izinkan mencetak dokumen</span>
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowCopy}
                  onChange={(e) => setAllowCopy(e.target.checked)}
                  className="rounded accent-teal-600"
                />
                <span>Izinkan menyalin teks</span>
              </label>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busy}
              className={`inline-flex items-center gap-2 px-6 py-3 rounded-xl disabled:opacity-50 text-white font-semibold shadow-sm transition ${
                isProtect ? 'bg-teal-700 hover:bg-teal-800' : 'bg-cyan-700 hover:bg-cyan-800'
              }`}
            >
              {busy ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : isProtect ? (
                <Lock className="w-5 h-5" />
              ) : (
                <Unlock className="w-5 h-5" />
              )}
              <span>
                {busy
                  ? 'Memproses...'
                  : isProtect
                  ? 'Proteksi & Unduh PDF'
                  : 'Buka Kunci & Unduh PDF'}
              </span>
            </button>
          </div>
        </form>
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
