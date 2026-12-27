import React, { useEffect, useState } from 'react';
import { Smartphone, Laptop, ShieldCheck, Download, Globe, CheckCircle2 } from 'lucide-react';
import { apiFetch, downloadWithAuth } from '../api.js';

export function ExambroGuidePage({ notify }) {
  const [exams, setExams] = useState([]);

  useEffect(() => {
    apiFetch('/api/exams')
      .then((res) => setExams(res.exams || []))
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-800">
          Pengaturan Exambro Android &amp; Safe Exam Browser (SEB)
        </h2>
        <p className="text-sm text-slate-500">
          Solusi <strong>100% gratis</strong> untuk mengunci perangkat campuran (HP Android, Laptop Windows/Mac, Chromebook).
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-5">
        {/* Safe Exam Browser (Laptop / PC / iPad) */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center">
              <Laptop className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-slate-800">Laptop / PC / iPad (SEB)</h3>
              <p className="text-xs text-slate-500">Safe Exam Browser — Gratis &amp; Open Source</p>
            </div>
          </div>

          <ul className="text-xs text-slate-600 space-y-2">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              Memblokir Alt+Tab, Task Manager, Copy-Paste, dan Screenshot.
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              Mengirim User-Agent khusus <code>SEB-CBT-Exambro/1.0</code> agar lolos filter wajib Exambro.
            </li>
          </ul>

          <div className="pt-2 space-y-2">
            <p className="text-xs font-bold text-slate-700">Unduh File Konfigurasi `.seb` per Ujian:</p>
            {exams.length === 0 ? (
              <p className="text-xs text-slate-400">Buat jadwal ujian terlebih dahulu.</p>
            ) : (
              exams.map((ex) => (
                <button
                  key={ex.id}
                  onClick={() => {
                    const url = encodeURIComponent(window.location.origin);
                    downloadWithAuth(`/api/exams/${ex.id}/seb-config?startUrl=${url}`, `CBT_${ex.id}.seb`);
                    notify(`File .seb untuk "${ex.judul}" diunduh.`, 'success');
                  }}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-bold"
                >
                  <span className="truncate">{ex.judul}</span>
                  <Download className="w-4 h-4 shrink-0 ml-2" />
                </button>
              ))
            )}
          </div>
        </div>

        {/* Android Exambro */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <Smartphone className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-slate-800">HP Android (Exambro App)</h3>
              <p className="text-xs text-slate-500">Kiosk Mode / Screen Pinning + Anti-Screenshot</p>
            </div>
          </div>

          <ul className="text-xs text-slate-600 space-y-2">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              Sumber kode Kotlin lengkap sudah tersedia di folder proyek: <code>exambro-android/</code>.
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              Dilengkapi <code>FLAG_SECURE</code> (blokir screenshot &amp; rekam layar), <code>startLockTask()</code> (kunci tombol Home/Recent), blokir multi-window/split-screen, serta User-Agent <code>Exambro-CBT/1.0</code>.
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              Atau siswa bisa langsung membuka lewat browser (Chrome) lalu pilih <strong>Instal Aplikasi (PWA)</strong> — perlindungan anti-curang layar penuh &amp; deteksi pindah tab tetap aktif otomatis!
            </li>
          </ul>
        </div>
      </div>

      {/* Free Internet Deployment */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 space-y-3">
        <div className="flex items-center gap-2 text-amber-400 font-bold text-sm">
          <Globe className="w-5 h-5" />
          <span>Cara Deploy Gratis ke Internet (Akses dari Mana Saja)</span>
        </div>
        <p className="text-xs text-slate-300 leading-relaxed">
          Proyek ini sudah dirancang untuk <strong>biaya Rp 0</strong>. Untuk diakses siswa melalui internet:
        </p>
        <div className="grid sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-slate-800 border border-slate-700">
            <p className="font-bold text-white mb-1">1. Cloud Gratis (Render / Railway)</p>
            <p className="text-slate-400">
              Upload folder ini ke GitHub → hubungkan ke Render Web Service (Build: <code>npm run build</code>, Start: <code>npm start</code>).
            </p>
          </div>
          <div className="p-3 rounded-xl bg-slate-800 border border-slate-700">
            <p className="font-bold text-white mb-1">2. Cloudflare Tunnel (Dari PC Sekolah)</p>
            <p className="text-slate-400">
              Jalankan server di laptop guru lalu buka link HTTPS gratis dengan <code>cloudflared tunnel --url http://localhost:3001</code>.
            </p>
          </div>
          <div className="p-3 rounded-xl bg-slate-800 border border-slate-700">
            <p className="font-bold text-white mb-1">3. Database Cloud (Supabase Opsional)</p>
            <p className="text-slate-400">
              Skema SQL PostgreSQL gratis sudah disiapkan di <code>supabase/schema.sql</code> jika ingin skala ribuan siswa.
            </p>
          </div>
        </div>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
        <p className="text-xs text-blue-900">
          <strong>Tips Perangkat Campuran:</strong> Jika sebagian siswa memakai HP lama yang belum terinstal Exambro, biarkan toggle <strong>Wajib Exambro / SEB</strong> dalam keadaan mati — sistem anti-curang web (Fullscreen wajib, blokir pindah tab, blokir copy-paste, acak soal, &amp; kunci otomatis setelah 3x pelanggaran) tetap melindungi ujian dengan ketat.
        </p>
      </div>
    </div>
  );
}
