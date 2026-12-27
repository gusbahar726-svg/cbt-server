-- Skema Database PostgreSQL Gratis untuk Supabase (Opsi B Cloud Skala Besar)
-- Salin dan jalankan di Supabase SQL Editor bila ingin migrasi dari penyimpanan lokal JSON ke Cloud Postgres.

CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  nama TEXT NOT NULL,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'guru', 'pengawas', 'siswa')),
  kelas TEXT DEFAULT '-',
  active_session_token TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS banks (
  id BIGSERIAL PRIMARY KEY,
  kode TEXT NOT NULL,
  judul TEXT NOT NULL,
  mapel TEXT NOT NULL,
  kelas TEXT DEFAULT 'Semua',
  guru_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS questions (
  id BIGSERIAL PRIMARY KEY,
  bank_id BIGINT REFERENCES banks(id) ON DELETE CASCADE,
  jenis TEXT NOT NULL CHECK (jenis IN ('PG', 'PGK', 'BS', 'ISIAN', 'ESSAY')),
  pertanyaan TEXT NOT NULL,
  gambar_url TEXT DEFAULT '',
  opsi JSONB DEFAULT '[]'::jsonb,
  kunci TEXT DEFAULT '',
  poin INTEGER DEFAULT 10
);

CREATE TABLE IF NOT EXISTS exams (
  id BIGSERIAL PRIMARY KEY,
  bank_id BIGINT REFERENCES banks(id) ON DELETE CASCADE,
  judul TEXT NOT NULL,
  kelas_target TEXT DEFAULT 'Semua Kelas',
  durasi_menit INTEGER DEFAULT 45,
  token TEXT NOT NULL,
  aktif BOOLEAN DEFAULT FALSE,
  acak_soal BOOLEAN DEFAULT TRUE,
  acak_opsi BOOLEAN DEFAULT TRUE,
  batas_pelanggaran INTEGER DEFAULT 3,
  wajib_exambro BOOLEAN DEFAULT FALSE,
  tampilkan_nilai BOOLEAN DEFAULT TRUE,
  waktu_mulai TIMESTAMPTZ DEFAULT NOW(),
  waktu_selesai TIMESTAMPTZ DEFAULT NOW() + INTERVAL '7 days',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sessions (
  id BIGSERIAL PRIMARY KEY,
  exam_id BIGINT REFERENCES exams(id) ON DELETE CASCADE,
  user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
  status TEXT DEFAULT 'mengerjakan' CHECK (status IN ('mengerjakan', 'terkunci', 'selesai')),
  mulai_pada TIMESTAMPTZ DEFAULT NOW(),
  berakhir_pada TIMESTAMPTZ NOT NULL,
  selesai_pada TIMESTAMPTZ,
  jumlah_pelanggaran INTEGER DEFAULT 0,
  extra_menit INTEGER DEFAULT 0,
  answers JSONB DEFAULT '{}'::jsonb,
  nilai_akhir NUMERIC(5,2) DEFAULT 0,
  last_seen_at TIMESTAMPTZ DEFAULT NOW(),
  user_agent TEXT DEFAULT '',
  UNIQUE (exam_id, user_id)
);

CREATE TABLE IF NOT EXISTS violations (
  id BIGSERIAL PRIMARY KEY,
  exam_id BIGINT REFERENCES exams(id) ON DELETE CASCADE,
  session_id BIGINT REFERENCES sessions(id) ON DELETE CASCADE,
  user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
  user_name TEXT,
  kelas TEXT,
  jenis TEXT,
  detail TEXT,
  timestamp TIMESTAMPTZ DEFAULT NOW()
);
