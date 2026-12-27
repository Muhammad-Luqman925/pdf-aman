import * as pdfjsLib from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

export { pdfjsLib };

export async function loadPdfJsDoc(fileOrBuffer) {
  const buffer =
    fileOrBuffer instanceof ArrayBuffer
      ? fileOrBuffer.slice(0)
      : fileOrBuffer instanceof Uint8Array
      ? fileOrBuffer.slice(0)
      : await fileOrBuffer.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  return await loadingTask.promise;
}

export async function renderPageToCanvas(pdfJsDoc, pageNumber, scale = 1.2) {
  const page = await pdfJsDoc.getPage(pageNumber);
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport }).promise;
  return { canvas, width: canvas.width, height: canvas.height, viewport };
}

export async function renderPageToDataUrl(pdfJsDoc, pageNumber, scale = 0.5, format = 'image/jpeg', quality = 0.85) {
  const { canvas } = await renderPageToCanvas(pdfJsDoc, pageNumber, scale);
  return canvas.toDataURL(format, quality);
}

let lastObjectUrl = null;
const downloadListeners = new Set();

export function subscribeLastDownload(listener) {
  downloadListeners.add(listener);
  return () => downloadListeners.delete(listener);
}

export function downloadBlob(blob, filename) {
  if (lastObjectUrl) {
    URL.revokeObjectURL(lastObjectUrl);
  }
  const url = URL.createObjectURL(blob);
  lastObjectUrl = url;

  const payload = {
    url,
    blob,
    filename,
    size: blob.size,
    type: blob.type || 'application/octet-stream',
    timestamp: Date.now(),
  };
  downloadListeners.forEach((fn) => fn(payload));

  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function downloadBytes(bytes, filename, mimeType = 'application/pdf') {
  const blob = new Blob([bytes], { type: mimeType });
  downloadBlob(blob, filename);
}

export function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

export function stripExtension(filename = 'dokumen') {
  return filename.replace(/\.[^/.]+$/, '');
}

/**
 * Parses page range strings like "1-3, 5, 8-10" into 0-based unique sorted indices.
 */
export function parsePageRanges(input, totalPages) {
  const trimmed = String(input || '').trim();
  if (!trimmed) {
    return Array.from({ length: totalPages }, (_, i) => i);
  }
  const result = [];
  const seen = new Set();
  const parts = trimmed.split(',').map((p) => p.trim()).filter(Boolean);

  for (const part of parts) {
    if (part.includes('-')) {
      const [startRaw, endRaw] = part.split('-').map((n) => parseInt(n.trim(), 10));
      if (Number.isNaN(startRaw) || Number.isNaN(endRaw)) continue;
      const start = Math.max(1, Math.min(startRaw, totalPages));
      const end = Math.max(1, Math.min(endRaw, totalPages));
      const step = start <= end ? 1 : -1;
      for (let p = start; step > 0 ? p <= end : p >= end; p += step) {
        if (!seen.has(p - 1)) {
          seen.add(p - 1);
          result.push(p - 1);
        }
      }
    } else {
      const num = parseInt(part, 10);
      if (!Number.isNaN(num) && num >= 1 && num <= totalPages && !seen.has(num - 1)) {
        seen.add(num - 1);
        result.push(num - 1);
      }
    }
  }
  return result;
}
