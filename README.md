# CBT Exambro — Aplikasi Ulangan Digital Anti-Curang (Gratis)

Kombinasi **Opsi B (PWA Offline-First & Cloud-Ready)** + **Opsi C (Exambro Android & Safe Exam Browser `.seb`)**, dirancang untuk **perangkat campuran** (HP Android, Laptop Windows/Mac, Chromebook) dengan koneksi internet maupun Wi-Fi lokal, serta **import soal super mudah dari Excel & Word**.

## Fitur Utama
1. **Anti-Curang Berlapis:**
   - Wajib layar penuh (*fullscreen*), deteksi pindah tab/aplikasi (`visibilitychange` & `blur`).
   - Blokir klik kanan, copy/cut/paste, seleksi teks, drag gambar, dan shortcut DevTools (`F12`, `Ctrl+U`, `Ctrl+S`, `Ctrl+P`).
   - Kunci otomatis setelah mencapai batas pelanggaran (hanya bisa dibuka Pengawas).
   - Acak urutan soal & opsi A/B/C/D secara deterministik per siswa.
   - Satu akun = satu perangkat (*single session*), token 6 karakter dinamis, timer berdasarkan jam server.
   - **Offline Queue Auto-Save:** Jika sinyal putus, jawaban tersimpan di HP/Laptop dan otomatis dikirim saat koneksi kembali.
   - **Exambro Android (`exambro-android/`)** & **Generator File `.seb`** untuk Safe Exam Browser (gratis).
2. **Import Soal Super Mudah:**
   - **Excel (`.xlsx` / `.csv`)** — lengkap dengan tombol Download Template, validasi & pratinjau sebelum simpan.
   - **Word (`.docx`) / Copy-Paste Teks** — otomatis mengenali nomor soal, opsi A–E, `KUNCI:`, `JENIS:`, dan `POIN:`.
   - **Editor Visual** — mendukung 5 tipe soal (`PG`, `PGK`, `BS`, `ISIAN`, `ESSAY`) dan upload gambar.
3. **Dashboard Lengkap:**
   - **Admin / Guru:** Bank Soal, Jadwal & Token Ujian, Import Siswa Excel, Cetak Kartu Peserta, Koreksi Essay, Analisis Butir Soal, Export Rekap Nilai Excel.
   - **Pengawas Live:** Pantau progres & pelanggaran *real-time* (auto-refresh 3 detik), Buka Kunci, Reset Login Ganda, Tambah Waktu (+5 menit), Paksa Selesai.

## Akun Demo Siap Pakai
| Peran | Username | Password | Token Ujian Demo |
| :--- | :--- | :--- | :--- |
| Admin / Guru | `admin` | `admin123` | - |
| Pengawas | `pengawas` | `pengawas123` | - |
| Siswa 1 | `siswa1` | `123456` | `CBT26A` |
| Siswa 2 | `siswa2` | `123456` | `CBT26A` |
| Siswa 3 | `siswa3` | `123456` | `CBT26A` |

## Menjalankan Aplikasi di Komputer Sendiri
```bash
npm install
npm run build
npm start
```
Lalu buka browser ke `http://localhost:3001`.
(Untuk mode pengembangan dengan hot-reload: `npm run dev` lalu buka `http://localhost:5173`).

## Cara Online-kan Gratis ke Internet
- **Cloudflare Tunnel (paling cepat dari laptop sekolah):**
  `cloudflared tunnel --url http://localhost:3001`
- **Render / Railway (gratis 24 jam):**
  Build Command: `npm run build` • Start Command: `npm start`
