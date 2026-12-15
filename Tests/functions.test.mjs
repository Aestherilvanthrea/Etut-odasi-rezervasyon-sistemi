import test from 'node:test';
import assert from 'node:assert/strict';

import { onRequestPost as loginPost } from '../functions/api/auth/login.js';
import { onRequestPost as registerPost } from '../functions/api/auth/register.js';
import { onRequestGet as meGet } from '../functions/api/auth/me.js';
import { onRequestPost as logoutPost } from '../functions/api/auth/logout.js';
import { onRequestGet as stateGet, onRequestPut as statePut } from '../functions/api/state.js';

function createMockKV() {
  const map = new Map();
  return {
    async get(key, type) {
      if (!map.has(key)) return null;
      const val = map.get(key);
      if (type === 'json') return JSON.parse(val);
      return val;
    },
    async put(key, value) {
      map.set(key, String(value));
    },
    async delete(key) {
      map.delete(key);
    },
    _map: map
  };
}

function makeEnv(kv) {
  return {
    STATE_KV: kv,
    SESSION_SECRET: 'test-session-secret-1234567890'
  };
}

function jsonReq(url, method, body, cookie = '') {
  const headers = { 'Content-Type': 'application/json' };
  if (cookie) headers.Cookie = cookie;
  return new Request(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });
}

function extractSessionCookie(res) {
  const raw = res.headers.get('Set-Cookie') || '';
  const match = raw.match(/yurt_session=([^;]+)/);
  return match ? `yurt_session=${match[1]}` : '';
}

test('Auth: valid login sets HttpOnly cookie and strips secrets; /me and /logout work', async () => {
  const kv = createMockKV();
  const env = makeEnv(kv);

  const res = await loginPost({
    request: jsonReq('https://example.com/api/auth/login', 'POST', { username: '250710087', password: '123456' }),
    env
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.user.studentNo, '250710087');
  assert.equal(data.user.password, undefined);
  assert.equal(data.user.passwordHash, undefined);
  assert.equal(data.user.salt, undefined);

  const cookie = extractSessionCookie(res);
  assert.ok(cookie.startsWith('yurt_session='));
  assert.ok((res.headers.get('Set-Cookie') || '').includes('HttpOnly'));

  const meRes = await meGet({ request: jsonReq('https://example.com/api/auth/me', 'GET', undefined, cookie), env });
  assert.equal(meRes.status, 200);
  const meData = await meRes.json();
  assert.equal(meData.user.role, 'student');

  const outRes = await logoutPost({ request: jsonReq('https://example.com/api/auth/logout', 'POST', undefined, cookie), env });
  assert.equal(outRes.status, 200);
  assert.ok((outRes.headers.get('Set-Cookie') || '').includes('Max-Age=0'));
});

test('Auth: 5 consecutive wrong passwords lock account with 429', async () => {
  const kv = createMockKV();
  const env = makeEnv(kv);

  for (let i = 1; i <= 4; i++) {
    const r = await loginPost({
      request: jsonReq('http://127.0.0.1:8788/api/auth/login', 'POST', { username: '250710087', password: 'wrong' }),
      env
    });
    assert.equal(r.status, 401);
    const d = await r.json();
    assert.equal(d.locked, false);
    assert.equal(d.remainingAttempts, 5 - i);
  }

  const r5 = await loginPost({
    request: jsonReq('http://127.0.0.1:8788/api/auth/login', 'POST', { username: '250710087', password: 'wrong' }),
    env
  });
  assert.equal(r5.status, 429);
  const d5 = await r5.json();
  assert.equal(d5.locked, true);

  // Even correct password is blocked while locked
  const r6 = await loginPost({
    request: jsonReq('http://127.0.0.1:8788/api/auth/login', 'POST', { username: '250710087', password: '123456' }),
    env
  });
  assert.equal(r6.status, 429);
});

test('Auth: register validates input (400), rejects duplicates (409), hashes password (201)', async () => {
  const kv = createMockKV();
  const env = makeEnv(kv);

  const badRes = await registerPost({
    request: jsonReq('http://127.0.0.1:8788/api/auth/register', 'POST', { name: 'Al', studentNo: '12', password: '123' }),
    env
  });
  assert.equal(badRes.status, 400);

  const dupBuiltin = await registerPost({
    request: jsonReq('http://127.0.0.1:8788/api/auth/register', 'POST', { name: 'Test User', studentNo: '250710087', password: 'password1' }),
    env
  });
  assert.equal(dupBuiltin.status, 409);

  const okRes = await registerPost({
    request: jsonReq('http://127.0.0.1:8788/api/auth/register', 'POST', { name: 'Zeynep Kaya', studentNo: '260710999', block: 'A Blok', password: 'secret123' }),
    env
  });
  assert.equal(okRes.status, 201);
  const okData = await okRes.json();
  assert.equal(okData.user.studentNo, '260710999');
  assert.equal(okData.user.password, undefined);
  assert.equal(okData.user.passwordHash, undefined);
  assert.equal(okData.user.salt, undefined);

  const dupKv = await registerPost({
    request: jsonReq('http://127.0.0.1:8788/api/auth/register', 'POST', { name: 'Zeynep Kaya', studentNo: '260710999', password: 'secret123' }),
    env
  });
  assert.equal(dupKv.status, 409);

  // Can log in with newly registered user
  const loginNew = await loginPost({
    request: jsonReq('http://127.0.0.1:8788/api/auth/login', 'POST', { username: '260710999', password: 'secret123' }),
    env
  });
  assert.equal(loginNew.status, 200);
});

test('State API: enforces auth (401), schema (400), size (413), revision (409), strips private fields, enforces admin (403)', async () => {
  const kv = createMockKV();
  const env = makeEnv(kv);

  const emptyGet = await stateGet({ env });
  assert.equal(emptyGet.status, 204);

  const unauthPut = await statePut({
    request: jsonReq('http://127.0.0.1:8788/api/state', 'PUT', { version: 1, halls: [] }),
    env
  });
  assert.equal(unauthPut.status, 401);

  // Log in as admin
  const adminLogin = await loginPost({
    request: jsonReq('http://127.0.0.1:8788/api/auth/login', 'POST', { username: 'gorevli', password: 'admin123' }),
    env
  });
  const adminCookie = extractSessionCookie(adminLogin);

  // Bad schema
  const badSchema = await statePut({
    request: jsonReq('http://127.0.0.1:8788/api/state', 'PUT', { version: 2 }, adminCookie),
    env
  });
  assert.equal(badSchema.status, 400);

  // Oversized body (> 512 KB)
  const bigStr = 'x'.repeat(520 * 1024);
  const bigPut = await statePut({
    request: jsonReq('http://127.0.0.1:8788/api/state', 'PUT', { version: 1, halls: [], pad: bigStr }, adminCookie),
    env
  });
  assert.equal(bigPut.status, 413);

  // Valid initial put (strips private fields)
  const initPut = await statePut({
    request: jsonReq('http://127.0.0.1:8788/api/state', 'PUT', {
      version: 1,
      halls: [{ id: 'hall-a1', maintenanceClosed: false }],
      closures: [],
      cleaningRule: { startHour: 1 },
      announcements: [],
      reservations: [],
      currentUser: { id: 'leak' },
      authSecurity: { leak: true },
      registeredUsers: [{ password: 'leak' }],
      ui: { step: 'confirm' },
      baseRevision: 0
    }, adminCookie),
    env
  });
  assert.equal(initPut.status, 200);
  const { revision } = await initPut.json();
  assert.equal(revision, 1);

  const stored = await kv.get('state', 'json');
  assert.equal(stored.currentUser, undefined);
  assert.equal(stored.authSecurity, undefined);
  assert.equal(stored.registeredUsers, undefined);
  assert.equal(stored.ui, undefined);

  // Stale baseRevision -> 409
  const stalePut = await statePut({
    request: jsonReq('http://127.0.0.1:8788/api/state', 'PUT', {
      version: 1,
      halls: [{ id: 'hall-a1', maintenanceClosed: false }],
      baseRevision: 0
    }, adminCookie),
    env
  });
  assert.equal(stalePut.status, 409);

  // Log in as student
  const stuLogin = await loginPost({
    request: jsonReq('http://127.0.0.1:8788/api/auth/login', 'POST', { username: '250710087', password: '123456' }),
    env
  });
  const stuCookie = extractSessionCookie(stuLogin);

  // Student trying to modify halls -> 403
  const stuForbidden = await statePut({
    request: jsonReq('http://127.0.0.1:8788/api/state', 'PUT', {
      version: 1,
      halls: [{ id: 'hall-a1', maintenanceClosed: true }],
      closures: [],
      cleaningRule: { startHour: 1 },
      announcements: [],
      reservations: [],
      baseRevision: 1
    }, stuCookie),
    env
  });
  assert.equal(stuForbidden.status, 403);

  // Student booking (only reservations changed) -> 200
  const stuOk = await statePut({
    request: jsonReq('http://127.0.0.1:8788/api/state', 'PUT', {
      version: 1,
      halls: [{ id: 'hall-a1', maintenanceClosed: false }],
      closures: [],
      cleaningRule: { startHour: 1 },
      announcements: [],
      reservations: [{ id: 'res-1' }],
      baseRevision: 1
    }, stuCookie),
    env
  });
  assert.equal(stuOk.status, 200);
});
