import express from 'express';
import { loadDb, saveDb } from '../db.js';
import { requireAuth, requireRole } from '../auth.js';
import { calculateSessionScore } from '../helpers.js';

const router = express.Router();
router.use(requireAuth, requireRole('admin', 'guru', 'pengawas'));

// Live monitoring overview for an exam
router.get('/exam/:examId', (req, res) => {
  const db = loadDb();
  const examId = Number(req.params.examId);
  const exam = db.exams.find((e) => e.id === examId);
  if (!exam) return res.status(404).json({ error: 'Ujian tidak ditemukan.' });

  const questions = db.questions.filter((q) => q.bankId === exam.bankId);
  const targetStudents = db.users.filter((u) => {
    if (u.role !== 'siswa') return false;
    if (exam.kelasTarget && exam.kelasTarget !== 'Semua Kelas') {
      return u.kelas === exam.kelasTarget;
    }
    return true;
  });

  const rows = targetStudents.map((u) => {
    const s = db.sessions.find((ses) => ses.examId === examId && ses.userId === u.id);
    if (!s) {
      return {
        userId: u.id,
        sessionId: null,
        nama: u.nama,
        username: u.username,
        kelas: u.kelas,
        status: 'belum',
        isOnline: Boolean(u.activeSessionToken),
        answeredCount: 0,
        totalQuestions: questions.length,
        jumlahPelanggaran: 0,
        remainingSec: exam.durasiMenit * 60,
        nilaiAkhir: null,
        lastSeenAt: null,
      };
    }

    const answeredCount = Object.values(s.answers || {}).filter(
      (a) => a && String(a.jawaban || '').trim() !== ''
    ).length;
    const remainingSec =
      s.status === 'selesai'
        ? 0
        : Math.max(0, Math.floor((new Date(s.berakhirPada).getTime() - Date.now()) / 1000));

    return {
      userId: u.id,
      sessionId: s.id,
      nama: u.nama,
      username: u.username,
      kelas: u.kelas,
      status: s.status,
      isOnline: Boolean(u.activeSessionToken),
      answeredCount,
      totalQuestions: questions.length,
      jumlahPelanggaran: s.jumlahPelanggaran || 0,
      remainingSec,
      nilaiAkhir: s.status === 'selesai' ? s.nilaiAkhir : null,
      lastSeenAt: s.lastSeenAt,
      mulaiPada: s.mulaiPada,
      selesaiPada: s.selesaiPada,
    };
  });

  const violations = db.violations
    .filter((v) => v.examId === examId)
    .slice(-50)
    .reverse();

  const summary = {
    total: rows.length,
    belum: rows.filter((r) => r.status === 'belum').length,
    mengerjakan: rows.filter((r) => r.status === 'mengerjakan').length,
    terkunci: rows.filter((r) => r.status === 'terkunci').length,
    selesai: rows.filter((r) => r.status === 'selesai').length,
    totalPelanggaran: violations.length,
  };

  res.json({ exam, summary, participants: rows, violations });
});

// Unlock locked session (and optionally reset violation count)
router.post('/session/:sessionId/unlock', (req, res) => {
  const db = loadDb();
  const s = db.sessions.find((ses) => ses.id === Number(req.params.sessionId));
  if (!s) return res.status(404).json({ error: 'Sesi tidak ditemukan.' });
  s.status = 'mengerjakan';
  if (req.body?.resetViolations) s.jumlahPelanggaran = 0;
  saveDb();
  res.json({ ok: true, session: s });
});

// Add extra minutes
router.post('/session/:sessionId/add-time', (req, res) => {
  const db = loadDb();
  const s = db.sessions.find((ses) => ses.id === Number(req.params.sessionId));
  if (!s) return res.status(404).json({ error: 'Sesi tidak ditemukan.' });
  const minutes = Math.max(1, Number(req.body?.minutes) || 5);
  const currentEnd = new Date(s.berakhirPada).getTime();
  const base = Math.max(currentEnd, Date.now());
  s.berakhirPada = new Date(base + minutes * 60 * 1000).toISOString();
  s.extraMenit = (s.extraMenit || 0) + minutes;
  saveDb();
  res.json({ ok: true, berakhirPada: s.berakhirPada, extraMenit: s.extraMenit });
});

// Force finish session
router.post('/session/:sessionId/force-submit', (req, res) => {
  const db = loadDb();
  const s = db.sessions.find((ses) => ses.id === Number(req.params.sessionId));
  if (!s) return res.status(404).json({ error: 'Sesi tidak ditemukan.' });
  const exam = db.exams.find((e) => e.id === s.examId);
  const questions = db.questions.filter((q) => q.bankId === exam?.bankId);
  const score = calculateSessionScore(s, questions);
  s.status = 'selesai';
  s.selesaiPada = new Date().toISOString();
  s.nilaiAkhir = score.nilaiAkhir;
  saveDb();
  res.json({ ok: true, nilaiAkhir: s.nilaiAkhir });
});

export default router;
