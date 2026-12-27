import React, { useState } from 'react';
import { ShieldCheck, Lock, User, KeyRound, Eye, EyeOff, ArrowRight, Smartphone } from 'lucide-react';
import { apiFetch, setAuth } from '../api.js';
import { isExambroBrowser } from '../utils/antiCheat.js';

export function LoginPage({ onLoginSuccess, notify }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [examToken, setExamToken] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const exambroActive = isExambroBrowser();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password, examToken: examToken || undefined }),
      });
      setAuth(res.token, res.user);
      notify(`Selamat datang, ${res.user.nama}!`, 'success');
      onLoginSuccess(res.user, res.examId, examToken.trim().toUpperCase());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const quickFill = (u, p, t = '') => {
    setUsername(u);
    setPassword(p);
    setExamToken(t);
    setError('');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-blue-600 shadow-xl shadow-blue-900/50 mb-4">
            <ShieldCheck className="w-9 h-9 text-white" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            CBT Exambro
          </h1>
          <p className="text-blue-200/80 text-sm mt-1">
            Aplikasi Ulangan Digital Anti-Curang • PWA &amp; Safe Exam Browser
          </p>
          {exambroActive && (
            <div className="inline-flex items-center gap-1.5 mt-3 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-semibold">
              <Smartphone className="w-3.5 h-3.5" />
              Mode Exambro / SEB Terdeteksi
            </div>
          )}
        </div>

        <div className="bg-white rounded-3xl shadow-2xl p-6 sm:p-8">
          <h2 className="text-lg font-bold text-slate-800 mb-1">Masuk ke Sistem Ujian</h2>
          <p className="text-xs text-slate-500 mb-5">
            Siswa masukkan Username/NISN, Password, dan Token Ujian dari pengawas.
          </p>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Username / NISN
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Contoh: siswa1 atau admin"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Token Ujian <span className="font-normal text-slate-400">(opsional untuk guru/admin)</span>
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={examToken}
                  onChange={(e) => setExamToken(e.target.value.toUpperCase())}
                  placeholder="Contoh: CBT26A"
                  maxLength={10}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none text-sm uppercase tracking-widest font-mono"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-blue-200 transition-all"
            >
              {loading ? 'Memverifikasi...' : 'Masuk Sekarang'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Demo Quick-Fill */}
          <div className="mt-6 pt-5 border-t border-slate-100">
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2.5 text-center">
              Akun Uji Coba Cepat
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => quickFill('admin', 'admin123')}
                className="px-2 py-2 rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-xs font-semibold text-slate-700 transition-colors"
              >
                Admin / Guru
              </button>
              <button
                type="button"
                onClick={() => quickFill('pengawas', 'pengawas123')}
                className="px-2 py-2 rounded-lg bg-slate-100 hover:bg-amber-50 hover:text-amber-700 text-xs font-semibold text-slate-700 transition-colors"
              >
                Pengawas
              </button>
              <button
                type="button"
                onClick={() => quickFill('siswa1', '123456', 'CBT26A')}
                className="px-2 py-2 rounded-lg bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 text-xs font-semibold text-slate-700 transition-colors"
              >
                Siswa 1
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
