import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  ShieldCheck,
  Clock,
  Wifi,
  WifiOff,
  Flag,
  ChevronLeft,
  ChevronRight,
  Send,
  AlertTriangle,
  Lock,
  Grid3X3,
  CheckCircle2,
  LogOut,
  Maximize2,
  KeyRound,
} from 'lucide-react';
import {
  apiFetch,
  saveOfflineQueue,
  getOfflineQueue,
  clearOfflineQueue,
} from '../api.js';
import {
  attachAntiCheatListeners,
  enterFullscreen,
  exitFullscreen,
  isFullscreenActive,
} from '../utils/antiCheat.js';
import { Modal } from '../components/Modal.jsx';

function fmtTimer(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function StudentExamPage({ user, initialExamId, initialToken, onLogout, notify }) {
  // Phases: 'list' | 'exam' | 'locked' | 'done'
  const [phase, setPhase] = useState('list');
  const [exams, setExams] = useState([]);
  const [tokenInputs, setTokenInputs] = useState({});
  const [loading, setLoading] = useState(false);

  // Active exam state
  const [exam, setExam] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [remainingSec, setRemainingSec] = useState(0);
  const [violations, setViolations] = useState(0);
  const [online, setOnline] = useState(navigator.onLine);
  const [fontSize, setFontSize] = useState('text-base');
  const [warningMsg, setWarningMsg] = useState('');
  const [showNav, setShowNav] = useState(false);
  const [submitModal, setSubmitModal] = useState(false);
  const [result, setResult] = useState(null);
  const [zoomImg, setZoomImg] = useState('');

  const autoStartedRef = useRef(false);
  const examRef = useRef(null);
  examRef.current = exam;

  const loadExams = async () => {
    try {
      const res = await apiFetch('/api/exams');
      setExams(res.exams || []);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  useEffect(() => {
    loadExams();
  }, []);

  // Auto-start if user already provided examToken on login screen
  useEffect(() => {
    if (initialExamId && initialToken && !autoStartedRef.current) {
      autoStartedRef.current = true;
      startExam(initialExamId, initialToken);
    }
  }, [initialExamId, initialToken]);

  const startExam = async (examId, tokenOverride) => {
    const tok = (tokenOverride ?? tokenInputs[examId] ?? '').trim().toUpperCase();
    setLoading(true);
    try {
      const res = await apiFetch(`/api/exams/${examId}/start`, {
        method: 'POST',
        body: JSON.stringify({ token: tok }),
      });

      if (res.status === 'selesai') {
        setResult(res.session);
        setPhase('done');
        return;
      }

      setExam(res.exam);
      setQuestions(res.questions || []);
      setAnswers(res.session.answers || {});
      setRemainingSec(res.session.remainingSec);
      setViolations(res.session.jumlahPelanggaran || 0);
      setCurrentIdx(0);

      if (res.session.status === 'terkunci') {
        setPhase('locked');
      } else {
        await enterFullscreen();
        setPhase('exam');
      }
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  // Sync offline queue whenever online
  const flushOfflineQueue = useCallback(async (activeExamId) => {
    if (!activeExamId) return;
    const items = getOfflineQueue(activeExamId);
    if (!items.length) return;
    try {
      await apiFetch(`/api/exams/${activeExamId}/answer`, {
        method: 'POST',
        body: JSON.stringify({ items }),
      });
      clearOfflineQueue(activeExamId);
    } catch {
      // still offline, keep queue
    }
  }, []);

  useEffect(() => {
    const onOnline = () => {
      setOnline(true);
      if (examRef.current?.id) flushOfflineQueue(examRef.current.id);
    };
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [flushOfflineQueue]);

  // Countdown timer
  useEffect(() => {
    if (phase !== 'exam') return;
    const t = setInterval(() => {
      setRemainingSec((s) => {
        if (s <= 1) {
          clearInterval(t);
          handleSubmitExam(true);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [phase]);

  // Heartbeat every 8 seconds (detects proctor unlock / force finish / extra time)
  useEffect(() => {
    if ((phase !== 'exam' && phase !== 'locked') || !exam?.id) return;
    const hb = setInterval(async () => {
      try {
        const res = await apiFetch(`/api/exams/${exam.id}/heartbeat`);
        setRemainingSec(res.remainingSec);
        setViolations(res.jumlahPelanggaran);
        if (res.status === 'mengerjakan' && phase === 'locked') {
          setPhase('exam');
          notify('Ujian dibuka kembali oleh Pengawas. Silakan lanjutkan.', 'success');
        } else if (res.status === 'selesai') {
          exitFullscreen();
          setResult({ tampilkanNilai: exam.tampilkanNilai, nilaiAkhir: null });
          setPhase('done');
        }
      } catch {
        // ignore temporary offline
      }
    }, 8000);
    return () => clearInterval(hb);
  }, [phase, exam]);

  // Attach anti-cheat listeners during exam phase
  useEffect(() => {
    if (phase !== 'exam' || !exam?.id) return;
    const cleanup = attachAntiCheatListeners({
      onViolation: async (jenis, detail) => {
        try {
          const res = await apiFetch(`/api/exams/${exam.id}/violation`, {
            method: 'POST',
            body: JSON.stringify({ jenis, detail }),
          });
          setViolations(res.jumlahPelanggaran || 0);
          if (res.locked) {
            setPhase('locked');
            setWarningMsg('');
          } else {
            setWarningMsg(
              `PERINGATAN ${res.jumlahPelanggaran}/${res.batasPelanggaran}: ${jenis}! Jangan meninggalkan layar ujian.`
            );
          }
        } catch {
          setWarningMsg(`PERINGATAN: ${jenis}!`);
        }
      },
      onFullscreenExit: () => {
        setWarningMsg('Mode layar penuh ditutup. Klik "Masuk Layar Penuh" untuk melanjutkan.');
      },
    });
    return cleanup;
  }, [phase, exam]);

  const updateAnswer = async (questionId, patch) => {
    const prev = answers[questionId] || { jawaban: '', ragu: false };
    const next = { ...prev, ...patch };
    setAnswers((a) => ({ ...a, [questionId]: next }));

    if (!exam?.id) return;
    try {
      await apiFetch(`/api/exams/${exam.id}/answer`, {
        method: 'POST',
        body: JSON.stringify({ questionId, jawaban: next.jawaban, ragu: next.ragu }),
      });
      setOnline(true);
    } catch {
      setOnline(false);
      saveOfflineQueue(exam.id, { questionId, jawaban: next.jawaban, ragu: next.ragu });
    }
  };

  const handleSubmitExam = async (auto = false) => {
    if (!exam?.id) return;
    setSubmitModal(false);
    try {
      await flushOfflineQueue(exam.id);
      const res = await apiFetch(`/api/exams/${exam.id}/submit`, { method: 'POST' });
      await exitFullscreen();
      setResult(res);
      setPhase('done');
      notify(auto ? 'Waktu habis! Jawaban terkirim otomatis.' : 'Ujian berhasil dikumpulkan!', 'success');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  // --- PHASE 1: EXAM LIST ---
  if (phase === 'list') {
    return (
      <div className="min-h-screen bg-slate-100 p-4 sm:p-8">
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center">
                <ShieldCheck className="w-7 h-7" />
              </div>
              <div>
                <h1 className="font-extrabold text-slate-800 text-lg">{user.nama}</h1>
                <p className="text-xs text-slate-500">
                  NISN: {user.username} • Kelas: {user.kelas}
                </p>
              </div>
            </div>
            <button
              onClick={onLogout}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5"
            >
              <LogOut className="w-4 h-4" /> Keluar
            </button>
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-bold text-slate-600 uppercase tracking-wider px-1">
              Daftar Ujian Tersedia
            </h2>
            {exams.length === 0 ? (
              <div className="bg-white rounded-2xl p-8 text-center text-slate-500 text-sm border border-slate-200">
                Belum ada ujian yang diaktifkan oleh guru saat ini.
              </div>
            ) : (
              exams.map((ex) => (
                <div
                  key={ex.id}
                  className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="font-extrabold text-slate-800 text-base">{ex.judul}</h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {ex.mapel} • {ex.totalSoal} Soal • {ex.durasiMenit} Menit
                      </p>
                    </div>
                    {ex.myStatus === 'selesai' && (
                      <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold">
                        Selesai {ex.myScore !== undefined ? `(${ex.myScore})` : ''}
                      </span>
                    )}
                  </div>

                  {ex.myStatus !== 'selesai' && (
                    <div className="flex flex-col sm:flex-row gap-2">
                      {ex.myStatus === 'belum' && (
                        <div className="relative flex-1">
                          <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            value={tokenInputs[ex.id] || ''}
                            onChange={(e) =>
                              setTokenInputs({ ...tokenInputs, [ex.id]: e.target.value.toUpperCase() })
                            }
                            placeholder="Masukkan Token Ujian"
                            className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm uppercase font-mono tracking-widest"
                          />
                        </div>
                      )}
                      <button
                        disabled={loading}
                        onClick={() => startExam(ex.id)}
                        className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-sm"
                      >
                        {ex.myStatus === 'belum' ? 'Mulai Ujian' : 'Lanjutkan Ujian'}
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    );
  }

  // --- PHASE 2: LOCKED ---
  if (phase === 'locked') {
    return (
      <div className="min-h-screen bg-rose-950 text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white text-slate-800 rounded-3xl p-8 text-center shadow-2xl space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
            <Lock className="w-9 h-9" />
          </div>
          <h2 className="text-xl font-extrabold text-rose-700">Ujian Anda Dikunci Sementara</h2>
          <p className="text-sm text-slate-600">
            Sistem mendeteksi <strong>{violations} pelanggaran</strong> (pindah tab / keluar layar penuh / shortcut terlarang).
          </p>
          <p className="text-xs text-slate-500 bg-slate-100 p-3 rounded-xl">
            Tetap di halaman ini dan angkat tangan / hubungi <strong>Pengawas</strong> untuk membuka kunci ujian Anda. Halaman ini akan terbuka otomatis setelah pengawas menekan tombol <em>Buka</em>.
          </p>
        </div>
      </div>
    );
  }

  // --- PHASE 3: DONE ---
  if (phase === 'done') {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl p-8 text-center shadow-xl border border-slate-200 space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-10 h-10" />
          </div>
          <div>
            <h2 className="text-2xl font-extrabold text-slate-800">Ujian Selesai!</h2>
            <p className="text-sm text-slate-500 mt-1">
              Terima kasih, <strong>{user.nama}</strong>. Seluruh jawaban Anda sudah tersimpan aman di server.
            </p>
          </div>

          {result?.tampilkanNilai && result?.nilaiAkhir !== null && (
            <div className="p-5 rounded-2xl bg-blue-50 border border-blue-200">
              <p className="text-xs font-bold uppercase tracking-wider text-blue-600">Nilai Akhir Anda</p>
              <p className="text-4xl font-extrabold text-blue-800 mt-1">{result.nilaiAkhir}</p>
              {result.hasUngradedEssay && (
                <p className="text-[11px] text-amber-700 mt-1">
                  *Nilai sementara — menunggu koreksi soal uraian/essay oleh guru.
                </p>
              )}
            </div>
          )}

          <button
            onClick={onLogout}
            className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm"
          >
            Selesai &amp; Keluar Akun
          </button>
        </div>
      </div>
    );
  }

  // --- PHASE 4: ACTIVE EXAM ---
  const currentQ = questions[currentIdx];
  const currentAns = currentQ ? answers[currentQ.id] || { jawaban: '', ragu: false } : {};
  const answeredCount = questions.filter((q) => String(answers[q.id]?.jawaban || '').trim() !== '').length;

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col exam-protected">
      {/* Sticky Exam Top Bar */}
      <header className="sticky top-0 z-30 bg-slate-900 text-white px-4 py-3 shadow-lg">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-bold text-sm sm:text-base truncate">{exam?.judul}</h1>
            <div className="flex items-center gap-2 text-[11px] text-slate-300">
              <span className="inline-flex items-center gap-1">
                {online ? (
                  <>
                    <Wifi className="w-3 h-3 text-emerald-400" /> Online
                  </>
                ) : (
                  <>
                    <WifiOff className="w-3 h-3 text-amber-400" /> Tersimpan Offline
                  </>
                )}
              </span>
              <span>•</span>
              <span className={violations > 0 ? 'text-rose-400 font-bold' : ''}>
                Pelanggaran: {violations}/{exam?.batasPelanggaran}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              className={`px-3 py-1.5 rounded-xl font-mono font-extrabold text-sm flex items-center gap-1.5 ${
                remainingSec < 300 ? 'bg-rose-600 animate-pulse' : 'bg-blue-600'
              }`}
            >
              <Clock className="w-4 h-4" />
              {fmtTimer(remainingSec)}
            </div>
            <button
              onClick={() => setShowNav(!showNav)}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Grid3X3 className="w-4 h-4" />
              <span className="hidden sm:inline">
                {answeredCount}/{questions.length}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Anti-Cheat Warning Banner */}
      {warningMsg && (
        <div className="bg-amber-500 text-white px-4 py-2.5 text-xs sm:text-sm font-bold flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {warningMsg}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            {!isFullscreenActive() && (
              <button
                onClick={enterFullscreen}
                className="px-2.5 py-1 rounded-lg bg-white text-amber-700 text-xs font-bold inline-flex items-center gap-1"
              >
                <Maximize2 className="w-3.5 h-3.5" /> Fullscreen
              </button>
            )}
            <button onClick={() => setWarningMsg('')} className="opacity-80 hover:opacity-100">
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Main Exam Body */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-4 sm:p-6">
        {currentQ && (
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-8 space-y-6">
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className="px-3 py-1 rounded-xl bg-blue-600 text-white text-xs font-extrabold">
                  SOAL NO. {currentIdx + 1}
                </span>
                <span className="px-2.5 py-1 rounded-xl bg-slate-100 text-slate-600 text-xs font-bold">
                  {currentQ.jenis}
                </span>
              </div>

              <div className="flex items-center gap-1">
                {[
                  ['text-sm', 'A-'],
                  ['text-base', 'A'],
                  ['text-lg', 'A+'],
                ].map(([cls, lbl]) => (
                  <button
                    key={cls}
                    onClick={() => setFontSize(cls)}
                    className={`w-7 h-7 rounded-lg text-xs font-bold ${
                      fontSize === cls ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className={`${fontSize} font-medium text-slate-800 leading-relaxed whitespace-pre-wrap`}>
              {currentQ.pertanyaan}
            </div>

            {currentQ.gambarUrl && (
              <div>
                <img
                  src={currentQ.gambarUrl}
                  alt="Gambar soal"
                  onClick={() => setZoomImg(currentQ.gambarUrl)}
                  className="max-h-64 rounded-2xl border border-slate-200 object-contain cursor-zoom-in"
                />
              </div>
            )}

            {/* Answer Inputs */}
            {(currentQ.jenis === 'PG' || currentQ.jenis === 'BS') && (
              <div className="space-y-2.5">
                {currentQ.opsi.map((opt) => {
                  const selected = currentAns.jawaban === opt.key;
                  return (
                    <button
                      key={opt.key}
                      onClick={() => updateAnswer(currentQ.id, { jawaban: opt.key })}
                      className={`w-full text-left p-4 rounded-2xl border-2 flex items-center gap-3.5 transition-all ${
                        selected
                          ? 'bg-blue-50 border-blue-600 text-blue-900 font-bold shadow-xs'
                          : 'bg-white border-slate-200 hover:border-blue-300 text-slate-700'
                      }`}
                    >
                      <span
                        className={`w-8 h-8 rounded-xl flex items-center justify-center text-sm font-extrabold shrink-0 ${
                          selected ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {opt.key}
                      </span>
                      <span className={fontSize}>{opt.text}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {currentQ.jenis === 'PGK' && (
              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-indigo-700 bg-indigo-50 px-3 py-1.5 rounded-lg inline-block">
                  Pilih lebih dari satu jawaban yang benar
                </p>
                {currentQ.opsi.map((opt) => {
                  const selectedList = String(currentAns.jawaban || '')
                    .split(',')
                    .filter(Boolean);
                  const selected = selectedList.includes(opt.key);
                  const toggle = () => {
                    const next = selected
                      ? selectedList.filter((k) => k !== opt.key)
                      : [...selectedList, opt.key].sort();
                    updateAnswer(currentQ.id, { jawaban: next.join(',') });
                  };
                  return (
                    <button
                      key={opt.key}
                      onClick={toggle}
                      className={`w-full text-left p-4 rounded-2xl border-2 flex items-center gap-3.5 transition-all ${
                        selected
                          ? 'bg-indigo-50 border-indigo-600 text-indigo-900 font-bold'
                          : 'bg-white border-slate-200 hover:border-indigo-300 text-slate-700'
                      }`}
                    >
                      <span
                        className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-extrabold shrink-0 ${
                          selected ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {selected ? '✓' : opt.key}
                      </span>
                      <span className={fontSize}>{opt.text}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {currentQ.jenis === 'ISIAN' && (
              <input
                value={currentAns.jawaban || ''}
                onChange={(e) => updateAnswer(currentQ.id, { jawaban: e.target.value })}
                placeholder="Ketik jawaban singkat Anda di sini..."
                className="w-full px-4 py-3.5 rounded-2xl border-2 border-slate-300 focus:border-blue-600 outline-none text-base font-medium"
              />
            )}

            {currentQ.jenis === 'ESSAY' && (
              <textarea
                rows={5}
                value={currentAns.jawaban || ''}
                onChange={(e) => updateAnswer(currentQ.id, { jawaban: e.target.value })}
                placeholder="Tulis jawaban uraian Anda dengan jelas..."
                className="w-full px-4 py-3.5 rounded-2xl border-2 border-slate-300 focus:border-blue-600 outline-none text-base"
              />
            )}
          </div>
        )}
      </main>

      {/* Bottom Navigation Bar */}
      <footer className="sticky bottom-0 z-20 bg-white border-t border-slate-200 px-4 py-3">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-2">
          <button
            disabled={currentIdx === 0}
            onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
            className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 font-bold text-xs sm:text-sm inline-flex items-center gap-1"
          >
            <ChevronLeft className="w-4 h-4" /> Sebelumnya
          </button>

          {currentQ && (
            <button
              onClick={() => updateAnswer(currentQ.id, { ragu: !currentAns.ragu })}
              className={`px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 border ${
                currentAns.ragu
                  ? 'bg-amber-400 border-amber-500 text-amber-950'
                  : 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
              }`}
            >
              <Flag className="w-4 h-4" /> Ragu-ragu
            </button>
          )}

          {currentIdx < questions.length - 1 ? (
            <button
              onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
              className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm inline-flex items-center gap-1"
            >
              Berikutnya <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={() => setSubmitModal(true)}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 shadow-md"
            >
              <Send className="w-4 h-4" /> Selesai
            </button>
          )}
        </div>
      </footer>

      {/* Question Navigator Modal */}
      <Modal open={showNav} title="Navigasi Nomor Soal" onClose={() => setShowNav(false)} size="md">
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded bg-emerald-500" /> Dijawab ({answeredCount})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded bg-amber-400" /> Ragu-ragu
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded bg-slate-200" /> Kosong ({questions.length - answeredCount})
            </span>
          </div>
          <div className="grid grid-cols-5 sm:grid-cols-8 gap-2">
            {questions.map((q, i) => {
              const a = answers[q.id];
              const isAnswered = String(a?.jawaban || '').trim() !== '';
              const isRagu = Boolean(a?.ragu);
              const isCurr = i === currentIdx;
              let cls = 'bg-slate-100 text-slate-700 border-slate-200';
              if (isRagu) cls = 'bg-amber-400 text-amber-950 border-amber-500';
              else if (isAnswered) cls = 'bg-emerald-500 text-white border-emerald-600';
              return (
                <button
                  key={q.id}
                  onClick={() => {
                    setCurrentIdx(i);
                    setShowNav(false);
                  }}
                  className={`h-11 rounded-xl border font-bold text-sm ${cls} ${
                    isCurr ? 'ring-2 ring-blue-600 ring-offset-2' : ''
                  }`}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
          <button
            onClick={() => {
              setShowNav(false);
              setSubmitModal(true);
            }}
            className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm"
          >
            Kumpulkan Ujian Sekarang
          </button>
        </div>
      </Modal>

      {/* Submit Confirmation Modal */}
      <Modal open={submitModal} title="Konfirmasi Pengumpulan Ujian" onClose={() => setSubmitModal(false)} size="sm">
        <div className="space-y-4 text-center">
          <p className="text-sm text-slate-600">
            Anda telah menjawab <strong>{answeredCount}</strong> dari <strong>{questions.length}</strong> soal.
          </p>
          {answeredCount < questions.length && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
              Masih ada {questions.length - answeredCount} soal yang belum dijawab!
            </div>
          )}
          <div className="flex gap-2">
            <button
              onClick={() => setSubmitModal(false)}
              className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-sm"
            >
              Periksa Lagi
            </button>
            <button
              onClick={() => handleSubmitExam(false)}
              className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm"
            >
              Ya, Kumpulkan!
            </button>
          </div>
        </div>
      </Modal>

      {/* Image Zoom */}
      {zoomImg && (
        <div
          onClick={() => setZoomImg('')}
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4 cursor-zoom-out"
        >
          <img src={zoomImg} alt="Zoom" className="max-w-full max-h-full rounded-xl" />
        </div>
      )}
    </div>
  );
}
