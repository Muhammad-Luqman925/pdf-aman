# PDF Aman — Aplikasi Web PDF Privat

Aplikasi web pengolah PDF lengkap berbahasa Indonesia dengan arsitektur **Hybrid Privasi Penuh**:
- **15 alat berjalan 100% lokal di browser** (file tidak pernah keluar dari perangkat Anda).
- **4 alat berat (PDF ↔ Word, Proteksi & Buka Kunci PDF) berjalan di RAM server pribadi Anda** (*in-memory*, tanpa disk, tanpa database, langsung dihapus setelah selesai).
- **Tanpa login, tanpa penyimpanan riwayat, tanpa pelacak, dan tanpa layanan AI pihak ketiga.**

## 19 Fitur Inti

- **Atur PDF**: Gabungkan PDF, Pisahkan PDF, Atur PDF, Putar PDF
- **Optimalkan & OCR**: Kompres PDF (Lossless / Seimbang / Maksimal), OCR PDF lokal (Bahasa Indonesia & Inggris)
- **Konversi PDF**: PDF ke JPG/PNG, JPG ke PDF, PDF ke Markdown (`.md`), PDF ke Word (`.docx`), Word (`.docx`) ke PDF
- **Edit & Tanda Tangan**: Edit PDF (teks, coretan, bentuk, stabilo, gambar), Tanda Tangani PDF, Tanda Air (Watermark), Nomor Halaman, Potong PDF (Crop)
- **Keamanan PDF**: Samarkan PDF (Redact permanen via rasterisasi), Proteksi PDF (kata sandi), Buka PDF Terkunci

## Menjalankan Secara Lokal

Pastikan **Node.js 20+** sudah terpasang di komputer Anda:

```bash
git clone https://github.com/Muhammad-Luqman925/pdf-aman.git
cd pdf-aman
npm install
npm run build
npm start
```

Lalu buka `http://localhost:8080` di browser Anda.

## Deploy ke Cloud (Render / Railway / Cloud Run)

- **Build Command**: `npm install && npm run build`
- **Start Command**: `npm start`
- **Port**: Aplikasi otomatis mendengarkan environment variable `PORT` (default `8080`).
