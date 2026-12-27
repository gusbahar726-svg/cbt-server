import React, { useEffect, useState } from 'react';
import {
  Plus,
  RefreshCw,
  Trash2,
  Power,
  Download,
  Shield,
  Clock,
  Shuffle,
  Eye,
} from 'lucide-react';
import { apiFetch, downloadWithAuth } from '../api.js';
import { Modal } from '../components/Modal.jsx';

export function ExamsPage({ user, notify }) {
  const [exams, setExams] = useState([]);
  const [banks, setBanks] = useState([]);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({
    judul: '',
    bankId: '',
    kelasTarget: 'Semua Kelas',
    durasiMenit: 45,
    acakSoal: true,
    acakOpsi: true,
    batasPelanggaran: 3,
    wajibExambro: false,
    tampilkanNilai: true,
    aktif: true,
  });

  const load = async () => {
    try {
      const [eRes, bRes] = await Promise.all([apiFetch('/api/exams'), apiFetch('/api/banks')]);
      setExams(eRes.exams || []);
      setBanks(bRes.banks || []);
      if (!form.bankId && bRes.banks?.length) {
        setForm((f) => ({ ...f, bankId: bRes.banks[0].id }));
      }
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const createExam = async (e) => {
    e.preventDefault();
    try {
      await apiFetch('/api/exams', { method: 'POST', body: JSON.stringify(form) });
      setModal(false);
      notify('Jadwal ujian berhasil dibuat.', 'success');
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const toggleActive = async (exam) => {
    try {
      await apiFetch(`/api/exams/${exam.id}`, {
        method: 'PUT',
        body: JSON.stringify({ aktif: !exam.aktif }),
      });
      notify(exam.aktif ? 'Ujian dinonaktifkan.' : 'Ujian diaktifkan!', 'success');
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const toggleExambro = async (exam) => {
    try {
      await apiFetch(`/api/exams/${exam.id}`, {
        method: 'PUT',
        body: JSON.stringify({ wajibExambro: !exam.wajibExambro }),
      });
      notify(
        !exam.wajibExambro
          ? 'Mode Wajib Exambro / SEB diaktifkan.'
          : 'Ujian kini bisa diakses dari browser biasa (tetap anti-curang).',
        'info'
      );
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const refreshToken = async (exam) => {
    try {
      const res = await apiFetch(`/api/exams/${exam.id}/refresh-token`, { method: 'POST' });
      notify(`Token baru untuk "${exam.judul}": ${res.token}`, 'success');
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const removeExam = async (exam) => {
    if (!confirm(`Hapus ujian "${exam.judul}" beserta seluruh sesi pesertanya?`)) return;
    try {
      await apiFetch(`/api/exams/${exam.id}`, { method: 'DELETE' });
      notify('Ujian dihapus.', 'success');
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const downloadSeb = (exam) => {
    const startUrl = encodeURIComponent(window.location.origin);
    downloadWithAuth(`/api/exams/${exam.id}/seb-config?startUrl=${startUrl}`, `CBT_${exam.id}.seb`);
    notify('File konfigurasi Safe Exam Browser (.seb) diunduh.', 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-800">Jadwal &amp; Token Ujian</h2>
          <p className="text-sm text-slate-500">
            Atur durasi, pengacakan soal, batas pelanggaran, token masuk, serta file konfigurasi Safe Exam Browser (.seb).
          </p>
        </div>
        {['admin', 'guru'].includes(user.role) && (
          <button
            onClick={() => setModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold shadow-sm"
          >
            <Plus className="w-4 h-4" /> Buat Jadwal Ujian
          </button>
        )}
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        {exams.map((exam) => (
          <div
            key={exam.id}
            className={`bg-white rounded-2xl border p-5 shadow-xs ${
              exam.aktif ? 'border-emerald-300' : 'border-slate-200 opacity-85'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      exam.aktif ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {exam.aktif ? 'AKTIF' : 'NONAKTIF'}
                  </span>
                  {exam.wajibExambro && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-100 text-indigo-700 inline-flex items-center gap-1">
                      <Shield className="w-3 h-3" /> Wajib Exambro / SEB
                    </span>
                  )}
                </div>
                <h3 className="font-bold text-slate-800 text-base">{exam.judul}</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Bank: {exam.bankJudul} ({exam.totalSoal} soal) • Target: {exam.kelasTarget}
                </p>
              </div>
              {['admin', 'guru'].includes(user.role) && (
                <button
                  onClick={() => removeExam(exam)}
                  className="p-1.5 text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Token Display */}
            <div className="mt-4 p-3.5 rounded-2xl bg-slate-900 text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                  Token Ujian
                </p>
                <p className="text-2xl font-mono font-extrabold tracking-widest text-amber-400">
                  {exam.token}
                </p>
              </div>
              <button
                onClick={() => refreshToken(exam)}
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Acak Token
              </button>
            </div>

            <div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-blue-600" /> {exam.durasiMenit} menit
              </span>
              <span className="inline-flex items-center gap-1">
                <Shuffle className="w-3.5 h-3.5 text-indigo-600" /> Acak:{' '}
                {exam.acakSoal ? 'Soal' : '-'} / {exam.acakOpsi ? 'Opsi' : '-'}
              </span>
              <span className="inline-flex items-center gap-1">
                <Shield className="w-3.5 h-3.5 text-rose-600" /> Maks Pelanggaran: {exam.batasPelanggaran}x
              </span>
              <span className="inline-flex items-center gap-1">
                <Eye className="w-3.5 h-3.5 text-emerald-600" /> Nilai: {exam.tampilkanNilai ? 'Tampil' : 'Sembunyi'}
              </span>
            </div>

            <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap gap-2">
              <button
                onClick={() => toggleActive(exam)}
                className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 ${
                  exam.aktif
                    ? 'bg-rose-50 hover:bg-rose-100 text-rose-700'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                }`}
              >
                <Power className="w-3.5 h-3.5" /> {exam.aktif ? 'Tutup Ujian' : 'Aktifkan'}
              </button>
              <button
                onClick={() => toggleExambro(exam)}
                className="px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Shield className="w-3.5 h-3.5" />
                {exam.wajibExambro ? 'Matikan Wajib SEB' : 'Wajibkan Exambro'}
              </button>
              <button
                onClick={() => downloadSeb(exam)}
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> File .SEB
              </button>
            </div>
          </div>
        ))}
      </div>

      <Modal open={modal} title="Buat Jadwal Ujian Baru" onClose={() => setModal(false)} size="md">
        <form onSubmit={createExam} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Judul Ujian</label>
            <input
              required
              value={form.judul}
              onChange={(e) => setForm({ ...form, judul: e.target.value })}
              placeholder="Contoh: Sumatif Tengah Semester Matematika"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Pilih Bank Soal</label>
            <select
              required
              value={form.bankId}
              onChange={(e) => setForm({ ...form, bankId: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
            >
              {banks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.judul} ({b.totalSoal} soal)
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Target Kelas</label>
              <input
                value={form.kelasTarget}
                onChange={(e) => setForm({ ...form, kelasTarget: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Durasi (Menit)</label>
              <input
                type="number"
                min={5}
                value={form.durasiMenit}
                onChange={(e) => setForm({ ...form, durasiMenit: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Batas Curang</label>
              <input
                type="number"
                min={1}
                value={form.batasPelanggaran}
                onChange={(e) => setForm({ ...form, batasPelanggaran: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            {[
              ['acakSoal', 'Acak Urutan Soal'],
              ['acakOpsi', 'Acak Pilihan A/B/C/D'],
              ['tampilkanNilai', 'Tampilkan Nilai ke Siswa'],
              ['wajibExambro', 'Wajib Exambro / SEB'],
              ['aktif', 'Langsung Aktifkan Ujian'],
            ].map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form[key]}
                  onChange={(e) => setForm({ ...form, [key]: e.target.checked })}
                />
                <span className="font-medium text-slate-700">{label}</span>
              </label>
            ))}
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm"
          >
            Simpan &amp; Buat Token Ujian
          </button>
        </form>
      </Modal>
    </div>
  );
}
