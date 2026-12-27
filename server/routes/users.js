import express from 'express';
import multer from 'multer';
import * as XLSX from 'xlsx';
import { loadDb, saveDb, nextId } from '../db.js';
import { hashPassword, requireAuth, requireRole } from '../auth.js';

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

router.use(requireAuth, requireRole('admin', 'pengawas'));

router.get('/', (req, res) => {
  const db = loadDb();
  const list = db.users.map((u) => ({
    id: u.id,
    nama: u.nama,
    username: u.username,
    role: u.role,
    kelas: u.kelas,
    isOnline: Boolean(u.activeSessionToken),
    createdAt: u.createdAt,
  }));
  res.json({ users: list });
});

router.post('/', requireRole('admin'), (req, res) => {
  const { nama, username, password, role, kelas } = req.body || {};
  if (!nama || !username || !password) {
    return res.status(400).json({ error: 'Nama, username, dan password wajib diisi.' });
  }
  const db = loadDb();
  const cleanUser = String(username).trim();
  if (db.users.some((u) => u.username.toLowerCase() === cleanUser.toLowerCase())) {
    return res.status(409).json({ error: 'Username/NISN sudah digunakan.' });
  }

  const newUser = {
    id: nextId('users'),
    nama: String(nama).trim(),
    username: cleanUser,
    passwordHash: hashPassword(password),
    role: ['admin', 'guru', 'pengawas', 'siswa'].includes(role) ? role : 'siswa',
    kelas: String(kelas || '-').trim(),
    activeSessionToken: null,
    createdAt: new Date().toISOString(),
  };
  db.users.push(newUser);
  saveDb();

  res.status(201).json({
    user: {
      id: newUser.id,
      nama: newUser.nama,
      username: newUser.username,
      role: newUser.role,
      kelas: newUser.kelas,
    },
  });
});

router.put('/:id', requireRole('admin'), (req, res) => {
  const db = loadDb();
  const id = Number(req.params.id);
  const user = db.users.find((u) => u.id === id);
  if (!user) return res.status(404).json({ error: 'Pengguna tidak ditemukan.' });

  const { nama, username, password, role, kelas } = req.body || {};
  if (username) {
    const clean = String(username).trim();
    if (db.users.some((u) => u.id !== id && u.username.toLowerCase() === clean.toLowerCase())) {
      return res.status(409).json({ error: 'Username/NISN sudah dipakai pengguna lain.' });
    }
    user.username = clean;
  }
  if (nama) user.nama = String(nama).trim();
  if (role && ['admin', 'guru', 'pengawas', 'siswa'].includes(role)) user.role = role;
  if (kelas !== undefined) user.kelas = String(kelas).trim();
  if (password) user.passwordHash = hashPassword(password);

  saveDb();
  res.json({
    user: {
      id: user.id,
      nama: user.nama,
      username: user.username,
      role: user.role,
      kelas: user.kelas,
    },
  });
});

router.delete('/:id', requireRole('admin'), (req, res) => {
  const db = loadDb();
  const id = Number(req.params.id);
  if (id === req.user.id) {
    return res.status(400).json({ error: 'Tidak dapat menghapus akun yang sedang digunakan.' });
  }
  const idx = db.users.findIndex((u) => u.id === id);
  if (idx === -1) return res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
  db.users.splice(idx, 1);
  saveDb();
  res.json({ ok: true });
});

router.post('/:id/reset-login', (req, res) => {
  const db = loadDb();
  const id = Number(req.params.id);
  const user = db.users.find((u) => u.id === id);
  if (!user) return res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
  user.activeSessionToken = null;
  saveDb();
  res.json({ ok: true, message: `Sesi login ${user.nama} berhasil di-reset.` });
});

router.get('/template/excel', (req, res) => {
  const rows = [
    { nama: 'Andi Wijaya', username: '2026001', password: '123456', kelas: '6A', role: 'siswa' },
    { nama: 'Nurul Hidayah', username: '2026002', password: '123456', kelas: '6A', role: 'siswa' },
    { nama: 'Rizky Pratama', username: '2026003', password: '123456', kelas: '6B', role: 'siswa' },
  ];
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template Siswa');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  res.setHeader('Content-Disposition', 'attachment; filename="template_siswa_cbt.xlsx"');
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.send(buf);
});

router.post('/import/excel', requireRole('admin'), upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'File Excel tidak ditemukan.' });
  try {
    const wb = XLSX.read(req.file.buffer, { type: 'buffer' });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' });

    const db = loadDb();
    let imported = 0;
    let skipped = 0;

    for (const row of rows) {
      const nama = String(row.nama || row.Nama || row.NAMA || '').trim();
      const username = String(row.username || row.Username || row.NISN || row.nisn || '').trim();
      const password = String(row.password || row.Password || '123456').trim();
      const kelas = String(row.kelas || row.Kelas || '-').trim();
      const rawRole = String(row.role || row.Role || 'siswa').trim().toLowerCase();
      const role = ['admin', 'guru', 'pengawas', 'siswa'].includes(rawRole) ? rawRole : 'siswa';

      if (!nama || !username) {
        skipped++;
        continue;
      }
      if (db.users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
        skipped++;
        continue;
      }

      db.users.push({
        id: nextId('users'),
        nama,
        username,
        passwordHash: hashPassword(password || '123456'),
        role,
        kelas,
        activeSessionToken: null,
        createdAt: new Date().toISOString(),
      });
      imported++;
    }

    saveDb();
    res.json({ ok: true, imported, skipped });
  } catch (err) {
    res.status(400).json({ error: 'Gagal membaca file Excel: ' + err.message });
  }
});

export default router;
