# Aplikasi Android Khusus Sekolah — CBT Exambro SDN 251

Proyek Android Kotlin lengkap yang siap di-compile menjadi file **`.apk`** untuk dibagikan ke HP Android siswa.

## Fitur Anti-Curang & Kenyamanan Siswa
- **Simpan Link Server Otomatis:** Siswa cukup mengetik alamat server ujian sekali saja.
- **Dukung Deep Link / QR Code:** Format `exambro://open?url=https://link-ujian-anda.com`.
- **Blokir Screenshot & Rekam Layar** (`FLAG_SECURE`).
- **Kunci Layar / Screen Pinning** (`startLockTask()`).
- **Blokir Split-Screen / Multi-Window** & **blokir long-press copy**.
- **Layar Penuh & Tetap Menyala** selama ujian.
- **User-Agent Khusus `Exambro-CBT/1.0`** → otomatis lolos filter **Wajib Exambro / SEB** di server.
- **Menu Pengawas Ber-PIN** (tekan tombol Back → masukkan PIN Pengawas default **`2026`** → bisa *Muat Ulang*, *Ganti Link Server*, atau *Keluar Aplikasi*).

## Cara Mengubah Nama Sekolah / PIN Pengawas
Edit file [strings.xml](app/src/main/res/values/strings.xml):
- `app_name` → Nama aplikasi yang tampil di HP siswa.
- `default_exit_pin` → PIN Pengawas untuk keluar dari ruang ujian.

## Cara Mendapatkan File `.apk` (Gratis, Tanpa Install Android Studio!)
Karena laptop Anda belum memiliki Android SDK / Java 17, cara termudah dan gratis adalah lewat **GitHub Actions**:
1. Buat repositori gratis di **GitHub.com**, lalu upload seluruh folder `cbt-exambro` ke sana.
2. Buka tab **Actions** di repositori GitHub Anda.
3. Pilih workflow **"Build CBT Exambro APK"** → klik **"Run workflow"**.
4. Tunggu sekitar 2–3 menit sampai centang hijau ✅.
5. Klik hasil build tersebut → unduh **`CBT-Exambro-SDN251-APK`** (di dalamnya berisi file `app-debug.apk`).
6. Bagikan file `.apk` tersebut ke HP Android siswa (via WhatsApp / kabel USB / Google Drive) lalu instal!

## Alternatif: Build di Komputer Sendiri (Jika Pakai Android Studio)
1. Buka **Android Studio** → **Open** → pilih folder `exambro-android/`.
2. Tunggu Gradle Sync selesai.
3. Klik **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
