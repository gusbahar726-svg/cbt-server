import React, { useEffect, useState } from 'react';
import {
  Users,
  BookOpenCheck,
  CalendarClock,
  CheckCircle2,
  ShieldAlert,
  ArrowRight,
  FileSpreadsheet,
  FileText,
  Smartphone,
} from 'lucide-react';
import { apiFetch } from '../api.js';

export function AdminDashboard({ user, onNavigate }) {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    apiFetch('/api/dashboard-stats')
      .then(setStats)
      .catch(() => {});
  }, []);

  const cards = [
    {
      label: 'Total Siswa',
      value: stats?.totalSiswa ?? '-',
      icon: Users,
      color: 'bg-blue-50 text-blue-700',
    },
    {
      label: 'Total Soal Tersimpan',
      value: stats?.totalSoal ?? '-',
      icon: BookOpenCheck,
      color: 'bg-indigo-50 text-indigo-700',
    },
    {
      label: 'Ujian Aktif',
      value: stats?.ujianAktif ?? '-',
      icon: CalendarClock,
      color: 'bg-emerald-50 text-emerald-700',
    },
    {
      label: 'Peserta Selesai',
      value: stats?.totalSesiSelesai ?? '-',
      icon: CheckCircle2,
      color: 'bg-sky-50 text-sky-700',
    },
    {
      label: 'Catatan Pelanggaran',
      value: stats?.totalPelanggaran ?? '-',
      icon: ShieldAlert,
      color: 'bg-rose-50 text-rose-700',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-blue-700 to-indigo-700 rounded-3xl p-6 sm:p-8 text-white shadow-lg">
        <p className="text-blue-200 text-xs font-semibold uppercase tracking-wider">
          {stats?.schoolName || 'CBT Exambro'}
        </p>
        <h2 className="text-2xl sm:text-3xl font-extrabold mt-1">
          Selamat datang, {user.nama}
        </h2>
        <p className="text-blue-100 text-sm mt-2 max-w-2xl">
          Kelola bank soal dengan import cepat <strong>Excel / Word</strong>, pantau peserta secara
          <em> real-time</em>, dan amankan ujian di perangkat campuran dengan <strong>PWA Anti-Curang + Exambro / SEB</strong>.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.label}
              className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs"
            >
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 ${c.color}`}>
                <Icon className="w-5 h-5" />
              </div>
              <p className="text-2xl font-extrabold text-slate-800">{c.value}</p>
              <p className="text-xs text-slate-500 mt-0.5">{c.label}</p>
            </div>
          );
        })}
      </div>

      <div className="grid md:grid-cols-3 gap-4">
        {['admin', 'guru'].includes(user.role) && (
          <button
            onClick={() => onNavigate('banks')}
            className="text-left bg-white p-5 rounded-2xl border border-slate-200 hover:border-blue-400 hover:shadow-md transition-all group"
          >
            <div className="flex items-center gap-2 mb-2 text-blue-700 font-bold">
              <FileSpreadsheet className="w-5 h-5" />
              <FileText className="w-5 h-5" />
              <span>Import Soal Excel &amp; Word</span>
            </div>
            <p className="text-xs text-slate-500 mb-3">
              Upload file .xlsx atau .docx, lihat pratinjau otomatis, lalu simpan ke bank soal dalam sekali klik.
            </p>
            <span className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 group-hover:translate-x-1 transition-transform">
              Buka Bank Soal <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </button>
        )}

        <button
          onClick={() => onNavigate('monitor')}
          className="text-left bg-white p-5 rounded-2xl border border-slate-200 hover:border-emerald-400 hover:shadow-md transition-all group"
        >
          <div className="flex items-center gap-2 mb-2 text-emerald-700 font-bold">
            <ShieldAlert className="w-5 h-5" />
            <span>Pengawas Live Anti-Curang</span>
          </div>
          <p className="text-xs text-slate-500 mb-3">
            Pantau siswa yang pindah tab, buka kunci sesi, reset login ganda, atau tambah waktu ujian.
          </p>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 group-hover:translate-x-1 transition-transform">
            Pantau Sekarang <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </button>

        <button
          onClick={() => onNavigate('exambro')}
          className="text-left bg-white p-5 rounded-2xl border border-slate-200 hover:border-indigo-400 hover:shadow-md transition-all group"
        >
          <div className="flex items-center gap-2 mb-2 text-indigo-700 font-bold">
            <Smartphone className="w-5 h-5" />
            <span>Exambro Android &amp; SEB</span>
          </div>
          <p className="text-xs text-slate-500 mb-3">
            Unduh konfigurasi Safe Exam Browser (.seb) untuk laptop &amp; panduan mode kunci layar Android.
          </p>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 group-hover:translate-x-1 transition-transform">
            Lihat Pengaturan <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </button>
      </div>
    </div>
  );
}
