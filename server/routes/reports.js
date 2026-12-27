import express from 'express';
import * as XLSX from 'xlsx';
import { loadDb, saveDb } from '../db.js';
import { requireAuth, requireRole } from '../auth.js';
import { calculateSessionScore, evaluateAnswer, suggestEssayScore } from '../helpers.js';

const router = express.Router();
router.use(requireAuth, requireRole('admin', 'guru', 'pengawas'));

// Detailed report for an exam (scores + item analysis)
router.get('/exam/:examId', (req, res) => {
  const db = loadDb();
  const examId = Number(req.params.examId);
  const exam = db.exams.find((e) => e.id === examId);
  if (!exam) return res.status(404).json({ error: 'Ujian tidak ditemukan.' });

  const questions = db.questions.filter((q) => q.bankId === exam.bankId);
  const sessions = db.sessions.filter((s) => s.examId === examId);

  const results = sessions.map((s) => {
    const u = db.users.find((user) => user.id === s.userId);
    const calc = calculateSessionScore(s, questions);
    // Keep stored score in sync
    if (s.status === 'selesai') s.nilaiAkhir = calc.nilaiAkhir;
    return {
      sessionId: s.id,
      userId: s.userId,
      nama: u?.nama || 'Siswa Dihapus',
      username: u?.username || '-',
      kelas: u?.kelas || '-',
      status: s.status,
      jumlahPelanggaran: s.jumlahPelanggaran || 0,
      answeredCount: calc.answeredCount,
      totalQuestions: calc.totalQuestions,
      correctCount: calc.correctCount,
      earnedPoints: calc.earnedPoints,
      totalPoints: calc.totalPoints,
      nilaiAkhir: calc.nilaiAkhir,
      hasUngradedEssay: calc.hasUngradedEssay,
      selesaiPada: s.selesaiPada,
    };
  });

  // Item analysis
  const itemAnalysis = questions.map((q, idx) => {
    let totalAnswered = 0;
    let totalCorrect = 0;
    for (const s of sessions) {
      const a = s.answers?.[q.id];
      if (!a || String(a.jawaban || '').trim() === '') continue;
      totalAnswered++;
      if (q.jenis === 'ESSAY') {
        if (typeof a.manualScore === 'number' && a.manualScore >= q.poin * 0.6) totalCorrect++;
      } else if (evaluateAnswer(q, a.jawaban).isCorrect) {
        totalCorrect++;
      }
    }
    return {
      no: idx + 1,
      questionId: q.id,
      jenis: q.jenis,
      pertanyaan: q.pertanyaan,
      kunci: q.kunci,
      poin: q.poin,
      totalAnswered,
      totalCorrect,
      persentaseBenar: totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : 0,
    };
  });

  const finishedScores = results.filter((r) => r.status === 'selesai').map((r) => r.nilaiAkhir);
  const avg =
    finishedScores.length > 0
      ? Math.round((finishedScores.reduce((a, b) => a + b, 0) / finishedScores.length) * 10) / 10
      : 0;

  saveDb();
  res.json({
    exam,
    stats: {
      totalPeserta: results.length,
      selesai: finishedScores.length,
      rataRata: avg,
      tertinggi: finishedScores.length > 0 ? Math.max(...finishedScores) : 0,
      terendah: finishedScores.length > 0 ? Math.min(...finishedScores) : 0,
    },
    results,
    itemAnalysis,
  });
});

// Get single student session details for Essay grading
router.get('/session/:sessionId/detail', (req, res) => {
  const db = loadDb();
  const s = db.sessions.find((ses) => ses.id === Number(req.params.sessionId));
  if (!s) return res.status(404).json({ error: 'Sesi tidak ditemukan.' });
  const exam = db.exams.find((e) => e.id === s.examId);
  const user = db.users.find((u) => u.id === s.userId);
  const questions = db.questions.filter((q) => q.bankId === exam?.bankId);

  const items = questions.map((q, idx) => {
    const a = s.answers?.[q.id] || {};
    const ev = evaluateAnswer(q, a.jawaban);
    return {
      no: idx + 1,
      questionId: q.id,
      jenis: q.jenis,
      pertanyaan: q.pertanyaan,
      opsi: q.opsi,
      kunci: q.kunci,
      poin: q.poin,
      jawabanSiswa: a.jawaban || '',
      isCorrect: ev.isCorrect,
      autoScore: ev.score,
      manualScore: typeof a.manualScore === 'number' ? a.manualScore : null,
      essaySuggestion:
        q.jenis === 'ESSAY' ? suggestEssayScore(q.kunci, a.jawaban, Number(q.poin) || 10) : null,
    };
  });

  res.json({
    session: s,
    student: { nama: user?.nama, username: user?.username, kelas: user?.kelas },
    exam: { id: exam?.id, judul: exam?.judul },
    items,
  });
});

// Save manual essay grade
router.post('/session/:sessionId/grade-essay', (req, res) => {
  const db = loadDb();
  const s = db.sessions.find((ses) => ses.id === Number(req.params.sessionId));
  if (!s) return res.status(404).json({ error: 'Sesi tidak ditemukan.' });

  const { questionId, score } = req.body || {};
  const q = db.questions.find((item) => item.id === Number(questionId));
  if (!q) return res.status(404).json({ error: 'Soal tidak ditemukan.' });

  const clamped = Math.max(0, Math.min(Number(q.poin) || 0, Number(score) || 0));
  if (!s.answers[q.id]) s.answers[q.id] = { jawaban: '', ragu: false };
  s.answers[q.id].manualScore = clamped;

  const exam = db.exams.find((e) => e.id === s.examId);
  const questions = db.questions.filter((item) => item.bankId === exam?.bankId);
  const calc = calculateSessionScore(s, questions);
  s.nilaiAkhir = calc.nilaiAkhir;

  saveDb();
  res.json({ ok: true, manualScore: clamped, nilaiAkhir: calc.nilaiAkhir });
});

// Export exam results to Excel (.xlsx)
router.get('/exam/:examId/export-excel', (req, res) => {
  const db = loadDb();
  const examId = Number(req.params.examId);
  const exam = db.exams.find((e) => e.id === examId);
  if (!exam) return res.status(404).json({ error: 'Ujian tidak ditemukan.' });

  const questions = db.questions.filter((q) => q.bankId === exam.bankId);
  const sessions = db.sessions.filter((s) => s.examId === examId);

  const rows = sessions.map((s, idx) => {
    const u = db.users.find((user) => user.id === s.userId);
    const calc = calculateSessionScore(s, questions);
    return {
      No: idx + 1,
      Nama: u?.nama || '-',
      'Username/NISN': u?.username || '-',
      Kelas: u?.kelas || '-',
      Status: s.status,
      'Dijawab': `${calc.answeredCount}/${calc.totalQuestions}`,
      'Benar': calc.correctCount,
      'Poin': `${calc.earnedPoints}/${calc.totalPoints}`,
      'Nilai Akhir': calc.nilaiAkhir,
      'Pelanggaran': s.jumlahPelanggaran || 0,
      'Selesai Pada': s.selesaiPada ? new Date(s.selesaiPada).toLocaleString('id-ID') : '-',
    };
  });

  const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{ Info: 'Belum ada peserta' }]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Rekap Nilai');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

  const safeName = exam.judul.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 40);
  res.setHeader('Content-Disposition', `attachment; filename="Rekap_Nilai_${safeName}.xlsx"`);
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.send(buf);
});

export default router;
