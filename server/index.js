import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadDb, UPLOADS_DIR } from './db.js';
import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import bankRoutes from './routes/banks.js';
import examRoutes from './routes/exams.js';
import monitorRoutes from './routes/monitor.js';
import reportRoutes from './routes/reports.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.join(__dirname, '..', 'dist');
const PORT = Number(process.env.PORT) || 3001;

// Initialize database (auto-seeds on first launch)
loadDb();

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

app.use('/uploads', express.static(UPLOADS_DIR));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

app.get('/api/dashboard-stats', (_req, res) => {
  const db = loadDb();
  res.json({
    totalSiswa: db.users.filter((u) => u.role === 'siswa').length,
    totalBankSoal: db.banks.length,
    totalSoal: db.questions.length,
    ujianAktif: db.exams.filter((e) => e.aktif).length,
    totalSesiSelesai: db.sessions.filter((s) => s.status === 'selesai').length,
    totalPelanggaran: db.violations.length,
    schoolName: db.meta.schoolName,
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/banks', bankRoutes);
app.use('/api/exams', examRoutes);
app.use('/api/monitor', monitorRoutes);
app.use('/api/reports', reportRoutes);

// Serve built frontend in production
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.use((err, _req, res, _next) => {
  console.error('Server Error:', err);
  res.status(500).json({ error: err.message || 'Terjadi kesalahan pada server.' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`\n========================================`);
  console.log(`  CBT Exambro Server aktif di port ${PORT}`);
  console.log(`  Buka: http://localhost:${PORT}`);
  console.log(`========================================\n`);
});
