const PBKDF2_ITERATIONS = 100000;
const SESSION_COOKIE_NAME = 'yurt_session';
const SESSION_TTL_SECONDS = 8 * 60 * 60;

export const BUILTIN_ACCOUNTS = [
  {
    id: 'stu-1',
    role: 'student',
    username: '250710087',
    name: 'Nisanur Gündüz',
    initials: 'NG',
    studentNo: '250710087',
    block: 'A Blok · Oda 204',
    salt: '9b2806c99cc535c8a1ecf64be7f3dc64',
    passwordHash: '7998d151785a329f8b48956488b756047dab37ebe9ba978ab06ab3f70f95a001'
  },
  {
    id: 'stu-2',
    role: 'student',
    username: '250710061',
    name: 'Sümeyye Kazan',
    initials: 'SK',
    studentNo: '250710061',
    block: 'A Blok · Oda 112',
    salt: '32554c79608e7d0cb4e6ae2b9e0778fd',
    passwordHash: '81f4382a8417099e6a8893c6ee57ef034d309e5aa99d0a8995dca74f184c767a'
  },
  {
    id: 'stu-3',
    role: 'student',
    username: '250710033',
    name: 'Furkan Samet Çayır',
    initials: 'FÇ',
    studentNo: '250710033',
    block: 'B Blok · Oda 308',
    salt: '5083629c168b4aec00a4a40604c5e3d1',
    passwordHash: '16235ebf22a5c46212c6509d2a10cd1273892c1ede4fe93cdf057579f4144dc2'
  },
  {
    id: 'stu-4',
    role: 'student',
    username: '240710073',
    name: 'Seyit Mehmet Şahin',
    initials: 'SŞ',
    studentNo: '240710073',
    block: 'B Blok · Oda 215',
    salt: 'd9ba5c8b982d1a1267074fe35f0c616e',
    passwordHash: '24c95e74c1a88fd6bf1d61dd980bfafcec7c6959f3cf9f9260aff6ca29917a89'
  },
  {
    id: 'stu-5',
    role: 'student',
    username: '250710070',
    name: 'Deniz Furkan Taş',
    initials: 'DT',
    studentNo: '250710070',
    block: 'C Blok · Oda 105',
    salt: 'cc5afa8be5a6587846714bd997a1d3ed',
    passwordHash: 'e7087e16a01b93b6b3eacc64fb73a90d23f61dcbede0cf3d738cb70c5a718e0e'
  },
  {
    id: 'admin-1',
    role: 'admin',
    username: 'gorevli',
    name: 'Yurt Görevlisi',
    initials: 'YG',
    staffNo: 'GÖREV-01',
    title: 'A-B-C Blok Salon Sorumlusu',
    salt: 'b7be7068823b2a8ab2733eedc66aa8f9',
    passwordHash: '9e409a215d140273fff2146af96d7db613ca40019fa532a977f9c7eab2f01e1f'
  }
];

function toHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function fromHex(hex) {
  const clean = String(hex || '');
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function toBase64Url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(str) {
  const padded = String(str || '').replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(String(str || '').length / 4) * 4, '=');
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

function constantTimeEqual(aBytes, bBytes) {
  if (aBytes.length !== bBytes.length) return false;
  let diff = 0;
  for (let i = 0; i < aBytes.length; i++) {
    diff |= aBytes[i] ^ bBytes[i];
  }
  return diff === 0;
}

export function sanitizeUser(record) {
  if (!record) return null;
  const { password: _p, passwordHash: _ph, salt: _s, ...safe } = record;
  return safe;
}

export async function hashPassword(password, existingSaltHex) {
  const saltBytes = existingSaltHex ? fromHex(existingSaltHex) : crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(String(password || '')),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return {
    salt: toHex(saltBytes),
    passwordHash: toHex(new Uint8Array(bits))
  };
}

export async function verifyPassword(password, saltHex, expectedHashHex) {
  if (!saltHex || !expectedHashHex) return false;
  const { passwordHash } = await hashPassword(password, saltHex);
  return constantTimeEqual(fromHex(passwordHash), fromHex(expectedHashHex));
}

async function getHmacKey(secret) {
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(String(secret)),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

export async function signSession(user, secret) {
  if (!secret) throw new Error('SESSION_SECRET is not configured');
  const safeUser = sanitizeUser(user);
  const payload = {
    ...safeUser,
    exp: Date.now() + SESSION_TTL_SECONDS * 1000
  };
  const payloadBytes = new TextEncoder().encode(JSON.stringify(payload));
  const payloadB64 = toBase64Url(payloadBytes);
  const key = await getHmacKey(secret);
  const sigBuffer = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payloadB64));
  const sigB64 = toBase64Url(new Uint8Array(sigBuffer));
  return `${payloadB64}.${sigB64}`;
}

export async function verifySession(token, secret) {
  if (!token || !secret) return null;
  const parts = String(token).split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  try {
    const key = await getHmacKey(secret);
    const sigBytes = fromBase64Url(sigB64);
    const valid = await crypto.subtle.verify('HMAC', key, sigBytes, new TextEncoder().encode(payloadB64));
    if (!valid) return null;
    const payloadJson = new TextDecoder().decode(fromBase64Url(payloadB64));
    const payload = JSON.parse(payloadJson);
    if (!payload || !payload.id || !payload.role || !payload.exp || payload.exp <= Date.now()) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function parseCookies(request) {
  const header = request.headers.get('Cookie') || '';
  const map = {};
  header.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      map[k] = decodeURIComponent(v);
    }
  });
  return map;
}

export function buildSessionCookie(token, requestUrl, maxAgeSec = SESSION_TTL_SECONDS) {
  const isHttps = new URL(requestUrl).protocol === 'https:';
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    `Max-Age=${maxAgeSec}`
  ];
  if (isHttps) parts.push('Secure');
  return parts.join('; ');
}

export function buildClearSessionCookie(requestUrl) {
  return buildSessionCookie('', requestUrl, 0);
}

export async function getSessionUser(request, env) {
  const secret = env?.SESSION_SECRET;
  if (!secret) return null;
  const cookies = parseCookies(request);
  const token = cookies[SESSION_COOKIE_NAME];
  return verifySession(token, secret);
}
