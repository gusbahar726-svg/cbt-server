import React, { useEffect, useState } from 'react';
import { Plus, Upload, Download, Trash2, Printer, RotateCcw } from 'lucide-react';
import { apiFetch, downloadWithAuth } from '../api.js';
import { Modal } from '../components/Modal.jsx';

export function UsersPage({ user, notify }) {
  const [users, setUsers] = useState([]);
  const [modal, setModal] = useState(false);
  const [printMode, setPrintMode] = useState(false);
  const [form, setForm] = useState({ nama: '', username: '', password: '', kelas: '6A', role: 'siswa' });

  const load = async () => {
    try {
      const res = await apiFetch('/api/users');
      setUsers(res.users || []);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const createUser = async (e) => {
    e.preventDefault();
    try {
      await apiFetch('/api/users', { method: 'POST', body: JSON.stringify(form) });
      setModal(false);
      setForm({ nama: '', username: '', password: '', kelas: '6A', role: 'siswa' });
      notify('Pengguna berhasil ditambahkan.', 'success');
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleImport = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await apiFetch('/api/users/import/excel', { method: 'POST', body: fd });
      notify(`Import selesai: ${res.imported} berhasil, ${res.skipped} dilewati.`, 'success');
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
    e.target.value = '';
  };

  const deleteUser = async (u) => {
    if (!confirm(`Hapus akun ${u.nama}?`)) return;
    try {
      await apiFetch(`/api/users/${u.id}`, { method: 'DELETE' });
      notify('Pengguna dihapus.', 'success');
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const resetLogin = async (u) => {
    try {
      await apiFetch(`/api/users/${u.id}/reset-login`, { method: 'POST' });
      notify(`Login ${u.nama} di-reset.`, 'success');
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  if (printMode) {
    const students = users.filter((u) => u.role === 'siswa');
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between no-print">
          <h2 className="text-lg font-bold text-slate-800">Cetak Kartu Peserta Ujian</h2>
          <div className="flex gap-2">
            <button
              onClick={() => window.print()}
              className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" /> Cetak Sekarang
            </button>
            <button
              onClick={() => setPrintMode(false)}
              className="px-4 py-2 rounded-xl bg-slate-200 text-slate-700 text-xs font-bold"
            >
              Kembali
            </button>
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {students.map((s) => (
            <div key={s.id} className="border-2 border-slate-800 rounded-xl p-4 bg-white">
              <div className="border-b border-slate-300 pb-2 mb-2 text-center">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Kartu Peserta CBT Exambro
                </p>
                <p className="font-extrabold text-sm text-slate-900">Ujian Digital Sekolah</p>
              </div>
              <div className="text-xs space-y-1">
                <p>
                  <span className="text-slate-500">Nama:</span> <strong>{s.nama}</strong>
                </p>
                <p>
                  <span className="text-slate-500">Kelas:</span> <strong>{s.kelas}</strong>
                </p>
                <p>
                  <span className="text-slate-500">Username:</span>{' '}
                  <strong className="font-mono">{s.username}</strong>
                </p>
                <p>
                  <span className="text-slate-500">Password:</span>{' '}
                  <span className="italic text-slate-400">(sesuai data admin)</span>
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-800">Peserta &amp; Kartu Ujian</h2>
          <p className="text-sm text-slate-500">Kelola akun siswa, guru, pengawas, import Excel, dan cetak kartu.</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setPrintMode(true)}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Printer className="w-4 h-4" /> Cetak Kartu
          </button>
          <button
            onClick={() => downloadWithAuth('/api/users/template/excel', 'template_siswa_cbt.xlsx')}
            className="px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" /> Template Siswa
          </button>
          {user.role === 'admin' && (
            <>
              <label className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-4 h-4" /> Import Excel
                <input type="file" accept=".xlsx,.xls,.csv" onChange={handleImport} className="hidden" />
              </label>
              <button
                onClick={() => setModal(true)}
                className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Tambah Akun
              </button>
            </>
          )}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="p-3">Nama Lengkap</th>
              <th className="p-3">Username / NISN</th>
              <th className="p-3">Peran</th>
              <th className="p-3">Kelas</th>
              <th className="p-3">Status Sesi</th>
              <th className="p-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="p-3 font-bold text-slate-800">{u.nama}</td>
                <td className="p-3 font-mono text-slate-600">{u.username}</td>
                <td className="p-3 uppercase font-bold text-[10px]">
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">{u.role}</span>
                </td>
                <td className="p-3">{u.kelas}</td>
                <td className="p-3">
                  {u.isOnline ? (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-bold text-[10px]">
                      Aktif Login
                    </span>
                  ) : (
                    <span className="text-slate-400">Offline</span>
                  )}
                </td>
                <td className="p-3 text-right space-x-1">
                  {u.isOnline && (
                    <button
                      onClick={() => resetLogin(u)}
                      className="px-2 py-1 rounded bg-amber-50 text-amber-700 font-bold inline-flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" /> Reset
                    </button>
                  )}
                  {user.role === 'admin' && u.id !== user.id && (
                    <button
                      onClick={() => deleteUser(u)}
                      className="p-1.5 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={modal} title="Tambah Pengguna Baru" onClose={() => setModal(false)} size="sm">
        <form onSubmit={createUser} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap</label>
            <input
              required
              value={form.nama}
              onChange={(e) => setForm({ ...form, nama: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Username / NISN</label>
            <input
              required
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
            <input
              required
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Peran</label>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="siswa">Siswa</option>
                <option value="guru">Guru</option>
                <option value="pengawas">Pengawas</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kelas</label>
              <input
                value={form.kelas}
                onChange={(e) => setForm({ ...form, kelas: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm"
          >
            Simpan Akun
          </button>
        </form>
      </Modal>
    </div>
  );
}
