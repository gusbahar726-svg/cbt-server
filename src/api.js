const TOKEN_KEY = 'cbt_auth_token';
const USER_KEY = 'cbt_auth_user';
const OFFLINE_QUEUE_PREFIX = 'cbt_offline_queue_';

export function getAuthToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setAuth(token, user) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
  if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
  else localStorage.removeItem(USER_KEY);
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function apiFetch(url, options = {}) {
  const token = getAuthToken();
  const headers = { ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (!(options.body instanceof FormData) && options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(url, { ...options, headers });
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    const err = new Error(data?.error || `Permintaan gagal (${res.status})`);
    err.status = res.status;
    err.code = data?.code;
    throw err;
  }
  return data;
}

export function downloadWithAuth(url, fallbackFilename) {
  const token = getAuthToken();
  const sep = url.includes('?') ? '&' : '?';
  const a = document.createElement('a');
  a.href = `${url}${sep}authToken=${encodeURIComponent(token)}`;
  if (fallbackFilename) a.download = fallbackFilename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

// Offline answer queue per exam
export function saveOfflineQueue(examId, item) {
  const key = `${OFFLINE_QUEUE_PREFIX}${examId}`;
  try {
    const current = JSON.parse(localStorage.getItem(key) || '{}');
    current[item.questionId] = {
      questionId: item.questionId,
      jawaban: item.jawaban,
      ragu: item.ragu,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(key, JSON.stringify(current));
  } catch {
    // ignore storage quota error
  }
}

export function getOfflineQueue(examId) {
  const key = `${OFFLINE_QUEUE_PREFIX}${examId}`;
  try {
    const current = JSON.parse(localStorage.getItem(key) || '{}');
    return Object.values(current);
  } catch {
    return [];
  }
}

export function clearOfflineQueue(examId) {
  localStorage.removeItem(`${OFFLINE_QUEUE_PREFIX}${examId}`);
}
