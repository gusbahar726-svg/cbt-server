import React, { useEffect, useState } from 'react';
import {
  RefreshCw,
  Unlock,
  Clock,
  RotateCcw,
  CheckSquare,
  AlertTriangle,
  KeyRound,
} from 'lucide-react';
import { apiFetch } from '../api.js';

function fmtSec(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function MonitorPage({ notify }) {
  const [exams, setExams] = useState([]);
  const [examId, setExamId] = useState('');
  const [data, setData] = useState(null);
  const [autoRefresh, setAutoRefresh] = useState(true);

  const loadExams = async () => {
    const res = await apiFetch('/api/exams');
    setExams(res.exams || []);
    if (!examId && res.exams?.length) {
      setExamId(String(res.exams[0].id));
    }
  };

  const loadMonitor = async (id) => {
    if (!id) return;
    try {
      const res = await apiFetch(`/api/monitor/exam/${id}`);
      setData(res);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  useEffect(() => {
    loadExams();
  }, []);

  useEffect(() => {
    if (!examId) return;
    loadMonitor(examId);
    if (!autoRefresh) return;
    const t = setInterval(() => loadMonitor(examId), 3000);
    return () => clearInterval(t);
  }, [examId, autoRefresh]);

  const unlockSession = async (sessionId, resetViolations = false) => {
    try {
      await apiFetch(`/api/monitor/session/${sessionId}/unlock`, {
        method: 'POST',
        body: JSON.stringify({ resetViolations }),
      });
      notify('Sesi siswa berhasil dibuka kembali.', 'success');
      loadMonitor(examId);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const addTime = async (sessionId, minutes = 5) => {
    try {
      await apiFetch(`/api/monitor/session/${sessionId}/add-time`, {
        method: 'POST',
        body: JSON.stringify({ minutes }),
      });
      notify(`Waktu ujian ditambah +${minutes} menit.`, 'success');
      loadMonitor(examId);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const forceSubmit = async (sessionId, nama) => {
    if (!confirm(`Paksa selesaikan ujian milik ${nama}?`)) return;
    try {
      await apiFetch(`/api/monitor/session/${sessionId}/force-submit`, { method: 'POST' });
      notify(`Ujian ${nama} telah diselesaikan paksa.`, 'info');
      loadMonitor(examId);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const resetLogin = async (userId, nama) => {
    try {
      await apiFetch(`/api/users/${userId}/reset-login`, { method: 'POST' });
      notify(`Login perangkat ${nama} di-reset. Siswa bisa login ulang.`, 'success');
      loadMonitor(examId);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const refreshToken = async () => {
    if (!examId) return;
    try {
      const res = await apiFetch(`/api/exams/${examId}/refresh-token`, { method: 'POST' });
      notify(`Token ujian diperbarui: ${res.token}`, 'success');
      loadMonitor(examId);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const statusBadge = (p) => {
    if (p.status === 'selesai') {
      return <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 text-[11px] font-bold">Selesai</span>;
    }
    if (p.status === 'terkunci') {
      return <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[11px] font-bold">Terkunci!</span>;
    }
    if (p.status === 'mengerjakan' && p.jumlahPelanggaran > 0) {
      return (
        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
          Curang ({p.jumlahPelanggaran}x)
        </span>
      );
    }
    if (p.status === 'mengerjakan') {
      return <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[11px] font-bold">Mengerjakan</span>;
    }
    return <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-bold">Belum Mulai</span>;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-800">Pengawas Live Anti-Curang</h2>
          <p className="text-sm text-slate-500">Pemantauan status pengerjaan &amp; deteksi kecurangan secara real-time.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={examId}
            onChange={(e) => setExamId(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white font-medium"
          >
            {exams.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.judul}
              </option>
            ))}
          </select>
          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
            />
            Auto 3d
          </label>
          <button
            onClick={() => loadMonitor(examId)}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {data && (
        <>
          {/* Token Banner + Summary */}
          <div className="grid lg:grid-cols-6 gap-3">
            <div className="lg:col-span-2 bg-slate-900 text-white rounded-2xl p-4 flex items-center justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold flex items-center gap-1">
                  <KeyRound className="w-3.5 h-3.5" /> Token Ujian Aktif
                </p>
                <p className="text-3xl font-mono font-extrabold tracking-widest text-amber-400 mt-1">
                  {data.exam.token}
                </p>
              </div>
              <button
                onClick={refreshToken}
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold"
              >
                Acak
              </button>
            </div>

            {[
              ['Belum Mulai', data.summary.belum, 'text-slate-600 bg-white'],
              ['Mengerjakan', data.summary.mengerjakan, 'text-emerald-700 bg-emerald-50 border-emerald-200'],
              ['Terkunci', data.summary.terkunci, 'text-rose-700 bg-rose-50 border-rose-200'],
              ['Selesai', data.summary.selesai, 'text-blue-700 bg-blue-50 border-blue-200'],
            ].map(([label, val, cls]) => (
              <div key={label} className={`rounded-2xl p-4 border border-slate-200 ${cls}`}>
                <p className="text-xs font-semibold opacity-80">{label}</p>
                <p className="text-2xl font-extrabold mt-1">{val}</p>
              </div>
            ))}
          </div>

          <div className="grid lg:grid-cols-3 gap-5">
            {/* Participants Table */}
            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 font-bold text-sm text-slate-800">
                Daftar Peserta ({data.participants.length})
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="p-3">Siswa</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Progres</th>
                      <th className="p-3">Sisa Waktu</th>
                      <th className="p-3 text-right">Aksi Pengawas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.participants.map((p) => (
                      <tr key={p.userId} className={p.status === 'terkunci' ? 'bg-rose-50/40' : ''}>
                        <td className="p-3">
                          <p className="font-bold text-slate-800">{p.nama}</p>
                          <p className="text-[11px] text-slate-500">
                            {p.username} • {p.kelas}
                          </p>
                        </td>
                        <td className="p-3">{statusBadge(p)}</td>
                        <td className="p-3 font-semibold text-slate-700">
                          {p.answeredCount}/{p.totalQuestions}
                          {p.status === 'selesai' && (
                            <span className="ml-1.5 text-blue-600 font-bold">({p.nilaiAkhir})</span>
                          )}
                        </td>
                        <td className="p-3 font-mono font-semibold text-slate-700">
                          {p.status === 'selesai' ? '-' : fmtSec(p.remainingSec)}
                        </td>
                        <td className="p-3">
                          <div className="flex items-center justify-end gap-1.5 flex-wrap">
                            {p.status === 'terkunci' && (
                              <button
                                onClick={() => unlockSession(p.sessionId, false)}
                                className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1"
                                title="Buka Kunci"
                              >
                                <Unlock className="w-3 h-3" /> Buka
                              </button>
                            )}
                            {p.sessionId && p.status !== 'selesai' && (
                              <>
                                <button
                                  onClick={() => addTime(p.sessionId, 5)}
                                  className="px-2 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold inline-flex items-center gap-1"
                                  title="Tambah 5 menit"
                                >
                                  <Clock className="w-3 h-3" /> +5m
                                </button>
                                <button
                                  onClick={() => forceSubmit(p.sessionId, p.nama)}
                                  className="px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold inline-flex items-center gap-1"
                                  title="Paksa Selesai"
                                >
                                  <CheckSquare className="w-3 h-3" /> Selesai
                                </button>
                              </>
                            )}
                            {p.isOnline && (
                              <button
                                onClick={() => resetLogin(p.userId, p.nama)}
                                className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold inline-flex items-center gap-1"
                                title="Reset Login Ganda"
                              >
                                <RotateCcw className="w-3 h-3" /> Reset
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Live Violation Log */}
            <div className="bg-white rounded-2xl border border-slate-200 flex flex-col max-h-[520px]">
              <div className="px-4 py-3 border-b border-slate-100 font-bold text-sm text-rose-700 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" />
                Log Pelanggaran Live ({data.violations.length})
              </div>
              <div className="p-3 overflow-y-auto space-y-2 flex-1">
                {data.violations.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-8">
                    Belum ada pelanggaran terdeteksi. Ujian berjalan aman!
                  </p>
                ) : (
                  data.violations.map((v) => (
                    <div
                      key={v.id}
                      className="p-3 rounded-xl bg-rose-50/70 border border-rose-100 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-rose-800">{v.userName}</span>
                        <span className="text-[10px] text-rose-500 font-mono">
                          {new Date(v.timestamp).toLocaleTimeString('id-ID')}
                        </span>
                      </div>
                      <p className="font-semibold text-slate-800 mt-0.5">{v.jenis}</p>
                      <p className="text-[11px] text-slate-500">{v.detail}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
