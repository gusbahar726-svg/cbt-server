import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import { loadDb, saveDb, nextId, UPLOADS_DIR } from '../db.js';
import { requireAuth, requireRole } from '../auth.js';
import { parseTextQuestions } from '../helpers.js';

const router = express.Router();
const memUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

const imgStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '.png').toLowerCase() || '.png';
    cb(null, `soal_${Date.now()}_${Math.random().toString(36).slice(2, 8)}${ext}`);
  },
});
const imgUpload = multer({ storage: imgStorage, limits: { fileSize: 5 * 1024 * 1024 } });

router.use(requireAuth, requireRole('admin', 'guru', 'pengawas'));

// Public-ish template downloads (still auth required via token query or header)
router.get('/template/excel', (_req, res) => {
  const rows = [
    {
      no: 1,
      jenis: 'PG',
      pertanyaan: 'Ibu kota Negara Indonesia adalah ...',
      opsi_a: 'Bandung',
      opsi_b: 'Jakarta',
      opsi_c: 'Surabaya',
      opsi_d: 'Makassar',
      opsi_e: '',
      kunci: 'B',
      poin: 10,
      gambar_url: '',
    },
    {
      no: 2,
      jenis: 'PGK',
      pertanyaan: 'Pilih SEMUA bilangan genap di bawah ini!',
      opsi_a: '2',
      opsi_b: '3',
      opsi_c: '4',
      opsi_d: '5',
      opsi_e: '',
      kunci: 'A,C',
      poin: 15,
      gambar_url: '',
    },
    {
      no: 3,
      jenis: 'BS',
      pertanyaan: 'Matahari terbit dari sebelah timur.',
      opsi_a: 'Benar',
      opsi_b: 'Salah',
      opsi_c: '',
      opsi_d: '',
      opsi_e: '',
      kunci: 'B',
      poin: 10,
      gambar_url: '',
    },
    {
      no: 4,
      jenis: 'ISIAN',
      pertanyaan: 'Hasil dari 8 × 7 adalah ...',
      opsi_a: '',
      opsi_b: '',
      opsi_c: '',
      opsi_d: '',
      opsi_e: '',
      kunci: '56',
      poin: 10,
      gambar_url: '',
    },
    {
      no: 5,
      jenis: 'ESSAY',
      pertanyaan: 'Jelaskan mengapa kita harus menjaga kebersihan kelas!',
      opsi_a: '',
      opsi_b: '',
      opsi_c: '',
      opsi_d: '',
      opsi_e: '',
      kunci: 'Agar kelas nyaman, sehat, dan belajar menjadi fokus.',
      poin: 20,
      gambar_url: '',
    },
  ];

  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 5 },
    { wch: 8 },
    { wch: 45 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 14 },
    { wch: 10 },
    { wch: 7 },
    { wch: 24 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template Soal');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

  res.setHeader('Content-Disposition', 'attachment; filename="template_soal_cbt.xlsx"');
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.send(buf);
});

router.get('/template/word-txt', (_req, res) => {
  const sample = `FORMAT IMPORT SOAL WORD (.docx) / TEKS CBT EXAMBRO
=================================================
Petunjuk: Copy format di bawah ini ke Microsoft Word (.docx) atau langsung paste di aplikasi.

1. Planet terbesar dalam tata surya kita adalah ...
A. Bumi
B. Jupiter
C. Saturnus
D. Mars
KUNCI: B
POIN: 10

2. Pilih semua makhluk hidup yang berkembang biak dengan bertelur!
A. Ayam
B. Kucing
C. Bebek
D. Sapi
KUNCI: A,C
JENIS: PGK
POIN: 15

3. Air membeku pada suhu 0 derajat Celcius.
KUNCI: BENAR
JENIS: BS
POIN: 10

4. Berapa hasil dari 15 + 25?
KUNCI: 40
JENIS: ISIAN
POIN: 10

5. Sebutkan 3 manfaat membaca buku setiap hari!
KUNCI: Menambah wawasan, melatih fokus, dan memperkaya kosakata.
JENIS: ESSAY
POIN: 20
`;
  res.setHeader('Content-Disposition', 'attachment; filename="contoh_format_soal_word.txt"');
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.send(sample);
});

// List banks
router.get('/', (_req, res) => {
  const db = loadDb();
  const banks = db.banks.map((b) => ({
    ...b,
    totalSoal: db.questions.filter((q) => q.bankId === b.id).length,
    totalPoin: db.questions
      .filter((q) => q.bankId === b.id)
      .reduce((sum, q) => sum + (Number(q.poin) || 0), 0),
  }));
  res.json({ banks });
});

// Create bank
router.post('/', requireRole('admin', 'guru'), (req, res) => {
  const { judul, mapel, kelas, kode } = req.body || {};
  if (!judul || !mapel) {
    return res.status(400).json({ error: 'Judul paket soal dan mata pelajaran wajib diisi.' });
  }
  const db = loadDb();
  const now = new Date().toISOString();
  const bank = {
    id: nextId('banks'),
    kode: String(kode || `BS-${Date.now().toString().slice(-4)}`).trim().toUpperCase(),
    judul: String(judul).trim(),
    mapel: String(mapel).trim(),
    kelas: String(kelas || 'Semua').trim(),
    guruId: req.user.id,
    createdAt: now,
    updatedAt: now,
  };
  db.banks.push(bank);
  saveDb();
  res.status(201).json({ bank: { ...bank, totalSoal: 0, totalPoin: 0 } });
});

// Update bank
router.put('/:bankId', requireRole('admin', 'guru'), (req, res) => {
  const db = loadDb();
  const bank = db.banks.find((b) => b.id === Number(req.params.bankId));
  if (!bank) return res.status(404).json({ error: 'Bank soal tidak ditemukan.' });
  const { judul, mapel, kelas, kode } = req.body || {};
  if (judul) bank.judul = String(judul).trim();
  if (mapel) bank.mapel = String(mapel).trim();
  if (kelas !== undefined) bank.kelas = String(kelas).trim();
  if (kode) bank.kode = String(kode).trim().toUpperCase();
  bank.updatedAt = new Date().toISOString();
  saveDb();
  res.json({ bank });
});

// Delete bank
router.delete('/:bankId', requireRole('admin', 'guru'), (req, res) => {
  const db = loadDb();
  const bankId = Number(req.params.bankId);
  const idx = db.banks.findIndex((b) => b.id === bankId);
  if (idx === -1) return res.status(404).json({ error: 'Bank soal tidak ditemukan.' });
  db.banks.splice(idx, 1);
  db.questions = db.questions.filter((q) => q.bankId !== bankId);
  saveDb();
  res.json({ ok: true });
});

// Get questions inside bank
router.get('/:bankId/questions', (req, res) => {
  const db = loadDb();
  const bankId = Number(req.params.bankId);
  const bank = db.banks.find((b) => b.id === bankId);
  if (!bank) return res.status(404).json({ error: 'Bank soal tidak ditemukan.' });
  const questions = db.questions.filter((q) => q.bankId === bankId);
  res.json({ bank, questions });
});

// Add single question
router.post('/:bankId/questions', requireRole('admin', 'guru'), (req, res) => {
  const db = loadDb();
  const bankId = Number(req.params.bankId);
  const bank = db.banks.find((b) => b.id === bankId);
  if (!bank) return res.status(404).json({ error: 'Bank soal tidak ditemukan.' });

  const { jenis, pertanyaan, gambarUrl, opsi, kunci, poin } = req.body || {};
  if (!pertanyaan || !String(pertanyaan).trim()) {
    return res.status(400).json({ error: 'Isi pertanyaan tidak boleh kosong.' });
  }

  const finalJenis = ['PG', 'PGK', 'BS', 'ISIAN', 'ESSAY'].includes(jenis) ? jenis : 'PG';
  const q = {
    id: nextId('questions'),
    bankId,
    jenis: finalJenis,
    pertanyaan: String(pertanyaan).trim(),
    gambarUrl: String(gambarUrl || '').trim(),
    opsi:
      finalJenis === 'BS'
        ? [
            { key: 'B', text: 'Benar' },
            { key: 'S', text: 'Salah' },
          ]
        : Array.isArray(opsi)
          ? opsi.filter((o) => o && String(o.text || '').trim() !== '')
          : [],
    kunci: String(kunci || '').trim(),
    poin: Number(poin) || 10,
  };

  db.questions.push(q);
  bank.updatedAt = new Date().toISOString();
  saveDb();
  res.status(201).json({ question: q });
});

// Update single question
router.put('/:bankId/questions/:qId', requireRole('admin', 'guru'), (req, res) => {
  const db = loadDb();
  const bankId = Number(req.params.bankId);
  const qId = Number(req.params.qId);
  const q = db.questions.find((item) => item.id === qId && item.bankId === bankId);
  if (!q) return res.status(404).json({ error: 'Soal tidak ditemukan.' });

  const { jenis, pertanyaan, gambarUrl, opsi, kunci, poin } = req.body || {};
  if (jenis && ['PG', 'PGK', 'BS', 'ISIAN', 'ESSAY'].includes(jenis)) q.jenis = jenis;
  if (pertanyaan !== undefined) q.pertanyaan = String(pertanyaan).trim();
  if (gambarUrl !== undefined) q.gambarUrl = String(gambarUrl || '').trim();
  if (Array.isArray(opsi)) {
    q.opsi =
      q.jenis === 'BS'
        ? [
            { key: 'B', text: 'Benar' },
            { key: 'S', text: 'Salah' },
          ]
        : opsi.filter((o) => o && String(o.text || '').trim() !== '');
  }
  if (kunci !== undefined) q.kunci = String(kunci).trim();
  if (poin !== undefined) q.poin = Number(poin) || 10;

  saveDb();
  res.json({ question: q });
});

// Delete single question
router.delete('/:bankId/questions/:qId', requireRole('admin', 'guru'), (req, res) => {
  const db = loadDb();
  const bankId = Number(req.params.bankId);
  const qId = Number(req.params.qId);
  const idx = db.questions.findIndex((item) => item.id === qId && item.bankId === bankId);
  if (idx === -1) return res.status(404).json({ error: 'Soal tidak ditemukan.' });
  db.questions.splice(idx, 1);
  saveDb();
  res.json({ ok: true });
});

// Upload image for question
router.post('/upload-image', requireRole('admin', 'guru'), imgUpload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'File gambar tidak ditemukan.' });
  res.json({ url: `/uploads/${req.file.filename}` });
});

// Parse Excel / CSV (preview before commit)
router.post('/parse/excel', requireRole('admin', 'guru'), memUpload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'File Excel/CSV belum dipilih.' });
  try {
    const wb = XLSX.read(req.file.buffer, { type: 'buffer' });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' });

    const parsed = [];
    const errors = [];

    rows.forEach((row, idx) => {
      const getCol = (...keys) => {
        for (const k of keys) {
          for (const rk of Object.keys(row)) {
            if (rk.trim().toLowerCase() === k.toLowerCase()) return row[rk];
          }
        }
        return '';
      };

      const pertanyaan = String(getCol('pertanyaan', 'soal', 'question')).trim();
      if (!pertanyaan) return; // skip empty rows

      let jenis = String(getCol('jenis', 'tipe', 'type') || 'PG').trim().toUpperCase();
      if (jenis === 'URAIAN') jenis = 'ESSAY';
      if (!['PG', 'PGK', 'BS', 'ISIAN', 'ESSAY'].includes(jenis)) jenis = 'PG';

      const opsi = [];
      const optMap = [
        ['A', getCol('opsi_a', 'a', 'pilihan_a')],
        ['B', getCol('opsi_b', 'b', 'pilihan_b')],
        ['C', getCol('opsi_c', 'c', 'pilihan_c')],
        ['D', getCol('opsi_d', 'd', 'pilihan_d')],
        ['E', getCol('opsi_e', 'e', 'pilihan_e')],
      ];
      for (const [k, v] of optMap) {
        const text = String(v ?? '').trim();
        if (text) opsi.push({ key: k, text });
      }

      let kunci = String(getCol('kunci', 'jawaban', 'kunci_jawaban', 'key')).trim().toUpperCase();
      if (jenis === 'BS') {
        if (kunci.startsWith('B')) kunci = 'B';
        else if (kunci.startsWith('S')) kunci = 'S';
      }

      const finalOpsi =
        jenis === 'BS'
          ? [
              { key: 'B', text: 'Benar' },
              { key: 'S', text: 'Salah' },
            ]
          : jenis === 'ISIAN' || jenis === 'ESSAY'
            ? []
            : opsi;

      const poin = Number(getCol('poin', 'skor', 'bobot')) || 10;
      const gambarUrl = String(getCol('gambar_url', 'gambar', 'image')).trim();

      const rowErrs = [];
      if ((jenis === 'PG' || jenis === 'PGK') && finalOpsi.length < 2) {
        rowErrs.push('Opsi jawaban kurang dari 2');
      }
      if (jenis !== 'ESSAY' && !kunci) {
        rowErrs.push('Kunci jawaban kosong');
      }
      if (rowErrs.length > 0) errors.push({ no: idx + 1, message: rowErrs.join(', ') });

      parsed.push({
        no: parsed.length + 1,
        jenis,
        pertanyaan,
        gambarUrl,
        opsi: finalOpsi,
        kunci,
        poin,
        valid: rowErrs.length === 0,
        error: rowErrs.join(', '),
      });
    });

    res.json({ questions: parsed, errors });
  } catch (err) {
    res.status(400).json({ error: 'Gagal membaca file Excel: ' + err.message });
  }
});

// Parse Word (.docx) or raw pasted text (preview before commit)
router.post('/parse/word', requireRole('admin', 'guru'), memUpload.single('file'), async (req, res) => {
  try {
    let rawText = '';
    if (req.file) {
      const ext = path.extname(req.file.originalname || '').toLowerCase();
      if (ext === '.docx') {
        const result = await mammoth.extractRawText({ buffer: req.file.buffer });
        rawText = result.value || '';
      } else if (ext === '.txt') {
        rawText = req.file.buffer.toString('utf8');
      } else {
        return res.status(400).json({
          error: 'Format tidak didukung. Harap gunakan file Microsoft Word (.docx) atau .txt.',
        });
      }
    } else if (req.body && req.body.text) {
      rawText = String(req.body.text);
    } else {
      return res.status(400).json({ error: 'Pilih file Word (.docx) atau tempel teks soal.' });
    }

    const parsed = parseTextQuestions(rawText);
    res.json({ ...parsed, rawPreview: rawText.slice(0, 600) });
  } catch (err) {
    res.status(400).json({ error: 'Gagal memproses dokumen Word: ' + err.message });
  }
});

// Commit batch of parsed questions to bank
router.post('/:bankId/import-commit', requireRole('admin', 'guru'), (req, res) => {
  const db = loadDb();
  const bankId = Number(req.params.bankId);
  const bank = db.banks.find((b) => b.id === bankId);
  if (!bank) return res.status(404).json({ error: 'Bank soal tidak ditemukan.' });

  const { questions, replaceAll } = req.body || {};
  if (!Array.isArray(questions) || questions.length === 0) {
    return res.status(400).json({ error: 'Tidak ada soal yang dipilih untuk disimpan.' });
  }

  if (replaceAll) {
    db.questions = db.questions.filter((q) => q.bankId !== bankId);
  }

  let added = 0;
  for (const item of questions) {
    if (!item || !String(item.pertanyaan || '').trim()) continue;
    const jenis = ['PG', 'PGK', 'BS', 'ISIAN', 'ESSAY'].includes(item.jenis) ? item.jenis : 'PG';
    db.questions.push({
      id: nextId('questions'),
      bankId,
      jenis,
      pertanyaan: String(item.pertanyaan).trim(),
      gambarUrl: String(item.gambarUrl || '').trim(),
      opsi:
        jenis === 'BS'
          ? [
              { key: 'B', text: 'Benar' },
              { key: 'S', text: 'Salah' },
            ]
          : Array.isArray(item.opsi)
            ? item.opsi
            : [],
      kunci: String(item.kunci || '').trim(),
      poin: Number(item.poin) || 10,
    });
    added++;
  }

  bank.updatedAt = new Date().toISOString();
  saveDb();
  res.json({ ok: true, added });
});

export default router;
