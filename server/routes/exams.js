import express from 'express';
import { loadDb, saveDb, nextId } from '../db.js';
import { requireAuth, requireRole } from '../auth.js';
import {
  generateExamToken,
  seededShuffle,
  calculateSessionScore,
  generateSebConfigXml,
  isExambroUserAgent,
} from '../helpers.js';

const router = express.Router();

// Download Safe Exam Browser (.seb) config file
router.get('/:id/seb-config', requireAuth, requireRole('admin', 'guru', 'pengawas'), (req, res) => {
  const db = loadDb();
  const exam = db.exams.find((e) => e.id === Number(req.params.id));
  if (!exam) return res.status(404).json({ error: 'Ujian tidak ditemukan.' });

  const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.headers['x-forwarded-host'] || req.get('host');
  const startUrl = req.query.startUrl || `${protocol}://${host}`;
  const xml = generateSebConfigXml({
    startUrl,
    examTitle: exam.judul,
    quitPassword: req.query.quitPassword || '',
  });

  const safeName = exam.judul.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 40);
  res.setHeader('Content-Disposition', `attachment; filename="CBT_${safeName}.seb"`);
  res.setHeader('Content-Type', 'application/seb+xml; charset=utf-8');
  res.send(xml);
});

router.use(requireAuth);

// List exams (admin/guru/pengawas see all, siswa sees available active exams)
router.get('/', (req, res) => {
  const db = loadDb();
  const isStaff = ['admin', 'guru', 'pengawas'].includes(req.user.role);

  const list = db.exams
    .filter((e) => {
      if (isStaff) return true;
      if (!e.aktif) return false;
      if (e.kelasTarget && e.kelasTarget !== 'Semua Kelas' && e.kelasTarget !== req.user.kelas) {
        return false;
      }
      return true;
    })
    .map((e) => {
      const bank = db.banks.find((b) => b.id === e.bankId);
      const qCount = db.questions.filter((q) => q.bankId === e.bankId).length;
      const mySession = !isStaff
        ? db.sessions.find((s) => s.examId === e.id && s.userId === req.user.id)
        : null;
      const totalPeserta = isStaff ? db.sessions.filter((s) => s.examId === e.id).length : undefined;

      return {
        ...e,
        token: isStaff ? e.token : undefined,
        bankJudul: bank?.judul || '-',
        mapel: bank?.mapel || '-',
        totalSoal: qCount,
        totalPeserta,
        myStatus: mySession ? mySession.status : 'belum',
        myScore:
          mySession && mySession.status === 'selesai' && e.tampilkanNilai
            ? mySession.nilaiAkhir
            : undefined,
      };
    });

  res.json({ exams: list });
});

// Create exam
router.post('/', requireRole('admin', 'guru'), (req, res) => {
  const {
    bankId,
    judul,
    kelasTarget,
    durasiMenit,
    token,
    aktif,
    acakSoal,
    acakOpsi,
    batasPelanggaran,
    wajibExambro,
    tampilkanNilai,
  } = req.body || {};

  const db = loadDb();
  if (!judul || !bankId) {
    return res.status(400).json({ error: 'Judul ujian dan Bank Soal wajib dipilih.' });
  }
  const bank = db.banks.find((b) => b.id === Number(bankId));
  if (!bank) return res.status(404).json({ error: 'Bank soal tidak ditemukan.' });

  const exam = {
    id: nextId('exams'),
    bankId: Number(bankId),
    judul: String(judul).trim(),
    kelasTarget: String(kelasTarget || 'Semua Kelas').trim(),
    durasiMenit: Math.max(5, Number(durasiMenit) || 45),
    token: String(token || generateExamToken()).trim().toUpperCase(),
    aktif: Boolean(aktif),
    acakSoal: acakSoal !== false,
    acakOpsi: acakOpsi !== false,
    batasPelanggaran: Math.max(1, Number(batasPelanggaran) || 3),
    wajibExambro: Boolean(wajibExambro),
    tampilkanNilai: tampilkanNilai !== false,
    waktuMulai: new Date().toISOString(),
    waktuSelesai: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    createdAt: new Date().toISOString(),
  };

  db.exams.push(exam);
  saveDb();
  res.status(201).json({ exam });
});

// Update exam
router.put('/:id', requireRole('admin', 'guru', 'pengawas'), (req, res) => {
  const db = loadDb();
  const exam = db.exams.find((e) => e.id === Number(req.params.id));
  if (!exam) return res.status(404).json({ error: 'Ujian tidak ditemukan.' });

  const fields = [
    'judul',
    'bankId',
    'kelasTarget',
    'durasiMenit',
    'token',
    'aktif',
    'acakSoal',
    'acakOpsi',
    'batasPelanggaran',
    'wajibExambro',
    'tampilkanNilai',
  ];
  for (const f of fields) {
    if (req.body?.[f] !== undefined) {
      if (f === 'bankId' || f === 'durasiMenit' || f === 'batasPelanggaran') {
        exam[f] = Number(req.body[f]);
      } else if (f === 'token') {
        exam[f] = String(req.body[f]).trim().toUpperCase();
      } else {
        exam[f] = req.body[f];
      }
    }
  }
  saveDb();
  res.json({ exam });
});

// Refresh exam token
router.post('/:id/refresh-token', requireRole('admin', 'guru', 'pengawas'), (req, res) => {
  const db = loadDb();
  const exam = db.exams.find((e) => e.id === Number(req.params.id));
  if (!exam) return res.status(404).json({ error: 'Ujian tidak ditemukan.' });
  exam.token = generateExamToken(6);
  saveDb();
  res.json({ token: exam.token, exam });
});

// Delete exam
router.delete('/:id', requireRole('admin', 'guru'), (req, res) => {
  const db = loadDb();
  const id = Number(req.params.id);
  const idx = db.exams.findIndex((e) => e.id === id);
  if (idx === -1) return res.status(404).json({ error: 'Ujian tidak ditemukan.' });
  db.exams.splice(idx, 1);
  db.sessions = db.sessions.filter((s) => s.examId !== id);
  db.violations = db.violations.filter((v) => v.examId !== id);
  saveDb();
  res.json({ ok: true });
});

// Student starts or resumes an exam
router.post('/:id/start', requireRole('siswa'), (req, res) => {
  const db = loadDb();
  const exam = db.exams.find((e) => e.id === Number(req.params.id));
  if (!exam || !exam.aktif) {
    return res.status(404).json({ error: 'Ujian tidak ditemukan atau sedang tidak aktif.' });
  }

  // Optional Exambro/SEB User-Agent guard
  if (exam.wajibExambro && !isExambroUserAgent(req.headers['user-agent'])) {
    return res.status(403).json({
      error:
        'Ujian ini WAJIB dikerjakan melalui aplikasi Exambro (Android) atau Safe Exam Browser (Laptop/PC).',
      code: 'EXAMBRO_REQUIRED',
    });
  }

  let session = db.sessions.find((s) => s.examId === exam.id && s.userId === req.user.id);

  if (!session) {
    const cleanToken = String(req.body?.token || '').trim().toUpperCase();
    if (cleanToken !== exam.token.toUpperCase()) {
      return res.status(400).json({ error: 'Token ujian salah! Tanyakan token kepada pengawas.' });
    }

    const now = Date.now();
    const endTime = now + exam.durasiMenit * 60 * 1000;
    session = {
      id: nextId('sessions'),
      examId: exam.id,
      userId: req.user.id,
      status: 'mengerjakan',
      mulaiPada: new Date(now).toISOString(),
      berakhirPada: new Date(endTime).toISOString(),
      selesaiPada: null,
      jumlahPelanggaran: 0,
      extraMenit: 0,
      answers: {}, // { [questionId]: { jawaban, ragu, updatedAt } }
      nilaiAkhir: 0,
      lastSeenAt: new Date(now).toISOString(),
      userAgent: req.headers['user-agent'] || '',
    };
    db.sessions.push(session);
    saveDb();
  }

  if (session.status === 'selesai') {
    return res.json({
      status: 'selesai',
      session: {
        id: session.id,
        status: session.status,
        selesaiPada: session.selesaiPada,
        nilaiAkhir: exam.tampilkanNilai ? session.nilaiAkhir : null,
        tampilkanNilai: exam.tampilkanNilai,
      },
    });
  }

  const questionsRaw = db.questions.filter((q) => q.bankId === exam.bankId);
  const remainingSec = Math.max(
    0,
    Math.floor((new Date(session.berakhirPada).getTime() - Date.now()) / 1000)
  );

  // Auto-submit if time already ran out
  if (remainingSec <= 0) {
    const result = calculateSessionScore(session, questionsRaw);
    session.status = 'selesai';
    session.selesaiPada = new Date().toISOString();
    session.nilaiAkhir = result.nilaiAkhir;
    saveDb();
    return res.json({
      status: 'selesai',
      session: {
        id: session.id,
        status: 'selesai',
        selesaiPada: session.selesaiPada,
        nilaiAkhir: exam.tampilkanNilai ? session.nilaiAkhir : null,
        tampilkanNilai: exam.tampilkanNilai,
      },
    });
  }

  const seedBase = `${exam.id}:${req.user.id}:${session.id}`;
  const orderedQuestions = exam.acakSoal ? seededShuffle(questionsRaw, seedBase) : questionsRaw;

  const clientQuestions = orderedQuestions.map((q) => {
    const shouldShuffleOpts = exam.acakOpsi && (q.jenis === 'PG' || q.jenis === 'PGK');
    const opsi = shouldShuffleOpts ? seededShuffle(q.opsi, `${seedBase}:q:${q.id}`) : q.opsi;
    return {
      id: q.id,
      jenis: q.jenis,
      pertanyaan: q.pertanyaan,
      gambarUrl: q.gambarUrl,
      opsi,
      poin: q.poin,
    };
  });

  res.json({
    status: session.status,
    exam: {
      id: exam.id,
      judul: exam.judul,
      durasiMenit: exam.durasiMenit,
      batasPelanggaran: exam.batasPelanggaran,
      tampilkanNilai: exam.tampilkanNilai,
      wajibExambro: exam.wajibExambro,
    },
    session: {
      id: session.id,
      status: session.status,
      mulaiPada: session.mulaiPada,
      berakhirPada: session.berakhirPada,
      remainingSec,
      jumlahPelanggaran: session.jumlahPelanggaran,
      answers: session.answers,
    },
    questions: clientQuestions,
  });
});

// Auto-save answer (supports batch sync for offline resilience!)
router.post('/:id/answer', requireRole('siswa'), (req, res) => {
  const db = loadDb();
  const examId = Number(req.params.id);
  const session = db.sessions.find((s) => s.examId === examId && s.userId === req.user.id);
  if (!session) return res.status(404).json({ error: 'Sesi ujian tidak ditemukan.' });
  if (session.status === 'selesai') return res.status(400).json({ error: 'Ujian sudah selesai.' });

  const now = new Date().toISOString();
  session.lastSeenAt = now;

  // Accept either single { questionId, jawaban, ragu } or batch { items: [...] }
  const items = Array.isArray(req.body?.items)
    ? req.body.items
    : [
        {
          questionId: req.body?.questionId,
          jawaban: req.body?.jawaban,
          ragu: req.body?.ragu,
        },
      ];

  for (const it of items) {
    if (!it.questionId) continue;
    const prev = session.answers[it.questionId] || {};
    session.answers[it.questionId] = {
      ...prev,
      jawaban: it.jawaban !== undefined ? String(it.jawaban) : prev.jawaban || '',
      ragu: it.ragu !== undefined ? Boolean(it.ragu) : Boolean(prev.ragu),
      updatedAt: now,
    };
  }

  saveDb();
  const remainingSec = Math.max(
    0,
    Math.floor((new Date(session.berakhirPada).getTime() - Date.now()) / 1000)
  );
  res.json({
    ok: true,
    status: session.status,
    remainingSec,
    jumlahPelanggaran: session.jumlahPelanggaran,
  });
});

// Record violation (tab switch, fullscreen exit, blocked shortcut)
router.post('/:id/violation', requireRole('siswa'), (req, res) => {
  const db = loadDb();
  const exam = db.exams.find((e) => e.id === Number(req.params.id));
  if (!exam) return res.status(404).json({ error: 'Ujian tidak ditemukan.' });
  const session = db.sessions.find((s) => s.examId === exam.id && s.userId === req.user.id);
  if (!session || session.status === 'selesai') {
    return res.json({ ok: true, status: session?.status || 'none' });
  }

  const jenis = String(req.body?.jenis || 'Pelanggaran').slice(0, 60);
  const detail = String(req.body?.detail || '').slice(0, 160);
  const now = new Date().toISOString();

  session.jumlahPelanggaran = (session.jumlahPelanggaran || 0) + 1;
  session.lastSeenAt = now;

  db.violations.push({
    id: nextId('violations'),
    examId: exam.id,
    sessionId: session.id,
    userId: req.user.id,
    userName: req.user.nama,
    kelas: req.user.kelas,
    jenis,
    detail,
    timestamp: now,
  });

  if (session.jumlahPelanggaran >= exam.batasPelanggaran) {
    session.status = 'terkunci';
  }

  saveDb();
  res.json({
    ok: true,
    status: session.status,
    jumlahPelanggaran: session.jumlahPelanggaran,
    batasPelanggaran: exam.batasPelanggaran,
    locked: session.status === 'terkunci',
  });
});

// Heartbeat / sync check (lets proctor unlock or force-finish reflect immediately)
router.get('/:id/heartbeat', requireRole('siswa'), (req, res) => {
  const db = loadDb();
  const exam = db.exams.find((e) => e.id === Number(req.params.id));
  const session = db.sessions.find((s) => s.examId === Number(req.params.id) && s.userId === req.user.id);
  if (!exam || !session) return res.status(404).json({ error: 'Sesi tidak ditemukan.' });

  session.lastSeenAt = new Date().toISOString();
  const remainingSec = Math.max(
    0,
    Math.floor((new Date(session.berakhirPada).getTime() - Date.now()) / 1000)
  );
  saveDb();

  res.json({
    status: session.status,
    remainingSec,
    jumlahPelanggaran: session.jumlahPelanggaran,
    batasPelanggaran: exam.batasPelanggaran,
  });
});

// Submit exam
router.post('/:id/submit', requireRole('siswa'), (req, res) => {
  const db = loadDb();
  const exam = db.exams.find((e) => e.id === Number(req.params.id));
  if (!exam) return res.status(404).json({ error: 'Ujian tidak ditemukan.' });
  const session = db.sessions.find((s) => s.examId === exam.id && s.userId === req.user.id);
  if (!session) return res.status(404).json({ error: 'Sesi ujian tidak ditemukan.' });

  const questions = db.questions.filter((q) => q.bankId === exam.bankId);
  const score = calculateSessionScore(session, questions);

  session.status = 'selesai';
  session.selesaiPada = new Date().toISOString();
  session.nilaiAkhir = score.nilaiAkhir;
  saveDb();

  res.json({
    ok: true,
    status: 'selesai',
    tampilkanNilai: exam.tampilkanNilai,
    nilaiAkhir: exam.tampilkanNilai ? score.nilaiAkhir : null,
    hasUngradedEssay: score.hasUngradedEssay,
    answeredCount: score.answeredCount,
    totalQuestions: score.totalQuestions,
  });
});

export default router;
