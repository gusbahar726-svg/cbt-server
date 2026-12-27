import crypto from 'node:crypto';
import { loadDb } from './db.js';

const SECRET = process.env.CBT_SECRET || 'cbt-exambro-secret-key-change-in-production-2026';

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, key] = stored.split(':');
  const derived = crypto.scryptSync(String(password), salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function signToken(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifyToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    return JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : req.query.authToken;
  if (!token) return res.status(401).json({ error: 'Sesi login tidak ditemukan. Silakan login kembali.' });

  const payload = verifyToken(token);
  if (!payload || !payload.uid) {
    return res.status(401).json({ error: 'Token sesi tidak valid atau sudah kedaluwarsa.' });
  }

  const db = loadDb();
  const user = db.users.find((u) => u.id === payload.uid);
  if (!user) return res.status(401).json({ error: 'Akun tidak ditemukan.' });

  // Single-session enforcement for siswa
  if (user.role === 'siswa' && user.activeSessionToken && payload.sid !== user.activeSessionToken) {
    return res.status(401).json({
      error: 'Akun Anda sedang login di perangkat lain atau telah di-reset oleh pengawas.',
      code: 'SESSION_REPLACED',
    });
  }

  req.user = user;
  req.sessionId = payload.sid;
  next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Anda tidak memiliki izin untuk mengakses fitur ini.' });
    }
    next();
  };
}
