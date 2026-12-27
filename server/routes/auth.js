import express from 'express';
import crypto from 'node:crypto';
import { loadDb, saveDb } from '../db.js';
import { verifyPassword, signToken, requireAuth } from '../auth.js';

const router = express.Router();

router.post('/login', (req, res) => {
  const { username, password, examToken } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: 'Username/NISN dan password wajib diisi.' });
  }

  const db = loadDb();
  const user = db.users.find(
    (u) => u.username.toLowerCase() === String(username).trim().toLowerCase()
  );

  if (!user || !verifyPassword(password, user.passwordHash)) {
    return res.status(401).json({ error: 'Username atau password salah.' });
  }

  // If student logs in with examToken, verify it exists and is active
  let matchedExam = null;
  if (user.role === 'siswa' && examToken) {
    const cleanToken = String(examToken).trim().toUpperCase();
    matchedExam = db.exams.find((e) => e.aktif && e.token.toUpperCase() === cleanToken);
    if (!matchedExam) {
      return res.status(400).json({ error: 'Token ujian tidak valid atau ujian belum diaktifkan.' });
    }
    if (
      matchedExam.kelasTarget &&
      matchedExam.kelasTarget !== 'Semua Kelas' &&
      matchedExam.kelasTarget !== user.kelas
    ) {
      return res.status(403).json({
        error: `Ujian ini khusus untuk kelas ${matchedExam.kelasTarget} (kelas Anda: ${user.kelas}).`,
      });
    }
  }

  // Single-session check for students
  if (user.role === 'siswa' && user.activeSessionToken) {
    return res.status(409).json({
      error:
        'Akun Anda terdeteksi masih aktif di perangkat lain. Minta Pengawas menekan tombol "Reset Login" jika Anda pindah perangkat.',
      code: 'ALREADY_LOGGED_IN',
    });
  }

  const sid = crypto.randomBytes(12).toString('hex');
  if (user.role === 'siswa') {
    user.activeSessionToken = sid;
    saveDb();
  }

  const authToken = signToken({ uid: user.id, role: user.role, sid });
  res.json({
    token: authToken,
    user: {
      id: user.id,
      nama: user.nama,
      username: user.username,
      role: user.role,
      kelas: user.kelas,
    },
    examId: matchedExam ? matchedExam.id : null,
  });
});

router.post('/logout', requireAuth, (req, res) => {
  const db = loadDb();
  const user = db.users.find((u) => u.id === req.user.id);
  if (user && user.role === 'siswa') {
    user.activeSessionToken = null;
    saveDb();
  }
  res.json({ ok: true });
});

router.get('/me', requireAuth, (req, res) => {
  const { id, nama, username, role, kelas } = req.user;
  res.json({ user: { id, nama, username, role, kelas } });
});

export default router;
