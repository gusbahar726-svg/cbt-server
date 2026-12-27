import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashPassword } from './auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = path.join(__dirname, '..', 'data');
export const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');
const DB_FILE = path.join(DATA_DIR, 'cbt-db.json');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

function createSeedData() {
  const now = new Date().toISOString();
  return {
    meta: {
      version: 1,
      schoolName: 'SDN 251 Pinrang',
      appTitle: 'CBT Exambro',
      nextIds: {
        users: 6,
        banks: 2,
        questions: 9,
        exams: 2,
        sessions: 1,
        violations: 1,
      },
    },
    users: [
      {
        id: 1,
        nama: 'Administrator Sekolah',
        username: 'admin',
        passwordHash: hashPassword('admin123'),
        role: 'admin',
        kelas: '-',
        activeSessionToken: null,
        createdAt: now,
      },
      {
        id: 2,
        nama: 'Ibu Rahmawati (Pengawas)',
        username: 'pengawas',
        passwordHash: hashPassword('pengawas123'),
        role: 'pengawas',
        kelas: 'Semua Kelas',
        activeSessionToken: null,
        createdAt: now,
      },
      {
        id: 3,
        nama: 'Budi Santoso',
        username: 'siswa1',
        passwordHash: hashPassword('123456'),
        role: 'siswa',
        kelas: '6A',
        activeSessionToken: null,
        createdAt: now,
      },
      {
        id: 4,
        nama: 'Siti Aminah',
        username: 'siswa2',
        passwordHash: hashPassword('123456'),
        role: 'siswa',
        kelas: '6A',
        activeSessionToken: null,
        createdAt: now,
      },
      {
        id: 5,
        nama: 'Ahmad Fauzi',
        username: 'siswa3',
        passwordHash: hashPassword('123456'),
        role: 'siswa',
        kelas: '6B',
        activeSessionToken: null,
        createdAt: now,
      },
    ],
    banks: [
      {
        id: 1,
        kode: 'MTK-IPA-6',
        judul: 'Penilaian Harian Matematika & IPA Kelas 6',
        mapel: 'Matematika & IPA',
        kelas: '6',
        guruId: 1,
        createdAt: now,
        updatedAt: now,
      },
    ],
    questions: [
      {
        id: 1,
        bankId: 1,
        jenis: 'PG',
        pertanyaan: 'Hasil dari 125 + 75 × 2 adalah ...',
        gambarUrl: '',
        opsi: [
          { key: 'A', text: '400' },
          { key: 'B', text: '275' },
          { key: 'C', text: '250' },
          { key: 'D', text: '325' },
        ],
        kunci: 'B',
        poin: 10,
      },
      {
        id: 2,
        bankId: 1,
        jenis: 'PG',
        pertanyaan: 'Planet yang paling dekat dengan Matahari dalam tata surya kita adalah ...',
        gambarUrl: '',
        opsi: [
          { key: 'A', text: 'Venus' },
          { key: 'B', text: 'Bumi' },
          { key: 'C', text: 'Merkurius' },
          { key: 'D', text: 'Mars' },
        ],
        kunci: 'C',
        poin: 10,
      },
      {
        id: 3,
        bankId: 1,
        jenis: 'PG',
        pertanyaan: 'Bagian tumbuhan yang berfungsi menyerap air dan zat hara dari dalam tanah adalah ...',
        gambarUrl: '',
        opsi: [
          { key: 'A', text: 'Daun' },
          { key: 'B', text: 'Batang' },
          { key: 'C', text: 'Akar' },
          { key: 'D', text: 'Bunga' },
        ],
        kunci: 'C',
        poin: 10,
      },
      {
        id: 4,
        bankId: 1,
        jenis: 'PGK',
        pertanyaan: 'Pilih SEMUA bilangan prima dari daftar berikut! (Pilihan Ganda Kompleks)',
        gambarUrl: '',
        opsi: [
          { key: 'A', text: '2' },
          { key: 'B', text: '4' },
          { key: 'C', text: '7' },
          { key: 'D', text: '9' },
        ],
        kunci: 'A,C',
        poin: 15,
      },
      {
        id: 5,
        bankId: 1,
        jenis: 'PGK',
        pertanyaan: 'Manakah yang termasuk sumber energi terbarukan?',
        gambarUrl: '',
        opsi: [
          { key: 'A', text: 'Sinar Matahari' },
          { key: 'B', text: 'Batu Bara' },
          { key: 'C', text: 'Angin' },
          { key: 'D', text: 'Minyak Bumi' },
        ],
        kunci: 'A,C',
        poin: 15,
      },
      {
        id: 6,
        bankId: 1,
        jenis: 'BS',
        pertanyaan: 'Air mendidih pada suhu 100°C pada tekanan udara normal (1 atm).',
        gambarUrl: '',
        opsi: [
          { key: 'B', text: 'Benar' },
          { key: 'S', text: 'Salah' },
        ],
        kunci: 'B',
        poin: 10,
      },
      {
        id: 7,
        bankId: 1,
        jenis: 'ISIAN',
        pertanyaan: 'Keliling sebuah persegi yang memiliki panjang sisi 12 cm adalah ... cm (tulis angkanya saja)',
        gambarUrl: '',
        opsi: [],
        kunci: '48',
        poin: 10,
      },
      {
        id: 8,
        bankId: 1,
        jenis: 'ESSAY',
        pertanyaan: 'Jelaskan secara singkat 2 cara menjaga kebersihan lingkungan sekolah!',
        gambarUrl: '',
        opsi: [],
        kunci: 'Membuang sampah pada tempatnya, melakukan piket kelas, menanam/merawat tanaman.',
        poin: 20,
      },
    ],
    exams: [
      {
        id: 1,
        bankId: 1,
        judul: 'Ulangan Harian Tema 1 — Matematika & IPA',
        kelasTarget: 'Semua Kelas',
        durasiMenit: 45,
        token: 'CBT26A',
        aktif: true,
        acakSoal: true,
        acakOpsi: true,
        batasPelanggaran: 3,
        wajibExambro: false,
        tampilkanNilai: true,
        waktuMulai: now,
        waktuSelesai: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        createdAt: now,
      },
    ],
    sessions: [],
    violations: [],
  };
}

let dbCache = null;

export function loadDb() {
  if (dbCache) return dbCache;
  if (!fs.existsSync(DB_FILE)) {
    dbCache = createSeedData();
    saveDb();
    return dbCache;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    dbCache = JSON.parse(raw);
  } catch {
    dbCache = createSeedData();
    saveDb();
  }
  return dbCache;
}

export function saveDb() {
  if (!dbCache) return;
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(dbCache, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

export function nextId(collection) {
  const db = loadDb();
  const id = db.meta.nextIds[collection] || 1;
  db.meta.nextIds[collection] = id + 1;
  return id;
}
