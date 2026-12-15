import {
  BUILTIN_ACCOUNTS,
  buildSessionCookie,
  sanitizeUser,
  signSession,
  verifyPassword
} from './_crypto.js';

const MAX_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;

export async function onRequestPost(context) {
  const { request, env } = context;

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ message: 'Geçersiz istek.' }, { status: 400 });
  }

  const key = String(body?.username ?? '').trim().toLowerCase();
  const password = String(body?.password ?? '');
  if (!key || !password) {
    return Response.json({ message: 'Kullanıcı adı ve şifre zorunludur.' }, { status: 400 });
  }

  const kv = env?.STATE_KV;
  const lockKey = `lock:${key}`;
  const now = Date.now();

  let lockRecord = { failedAttempts: 0, lockedUntil: null };
  if (kv) {
    try {
      const rawLock = await kv.get(lockKey, 'json');
      if (rawLock && typeof rawLock === 'object') {
        lockRecord = {
          failedAttempts: Number(rawLock.failedAttempts) || 0,
          lockedUntil: rawLock.lockedUntil ?? null
        };
      }
    } catch {
      // Ignore malformed lock record
    }
  }

  if (lockRecord.lockedUntil && lockRecord.lockedUntil > now) {
    return Response.json(
      {
        locked: true,
        lockedUntil: lockRecord.lockedUntil,
        message: 'Hesabınız 15 dakika süreyle kilitlendi.'
      },
      { status: 429 }
    );
  }

  if (lockRecord.lockedUntil && lockRecord.lockedUntil <= now) {
    lockRecord = { failedAttempts: 0, lockedUntil: null };
  }

  let matchedAccount = null;
  if (kv) {
    try {
      const kvUser = await kv.get(`user:${key}`, 'json');
      if (kvUser && kvUser.passwordHash && kvUser.salt) {
        matchedAccount = kvUser;
      }
    } catch {
      // Ignore KV read error
    }
  }
  if (!matchedAccount) {
    matchedAccount = BUILTIN_ACCOUNTS.find((u) => u.username.toLowerCase() === key) || null;
  }

  const passwordValid = matchedAccount
    ? await verifyPassword(password, matchedAccount.salt, matchedAccount.passwordHash)
    : false;

  if (!passwordValid) {
    lockRecord.failedAttempts += 1;
    if (lockRecord.failedAttempts >= MAX_ATTEMPTS) {
      lockRecord.lockedUntil = now + LOCK_DURATION_MS;
      if (kv) {
        await kv.put(lockKey, JSON.stringify(lockRecord), { expirationTtl: 900 });
      }
      return Response.json(
        {
          locked: true,
          lockedUntil: lockRecord.lockedUntil,
          message: 'Hesabınız 15 dakika süreyle kilitlendi.'
        },
        { status: 429 }
      );
    }

    if (kv) {
      await kv.put(lockKey, JSON.stringify(lockRecord), { expirationTtl: 900 });
    }
    const remainingAttempts = MAX_ATTEMPTS - lockRecord.failedAttempts;
    return Response.json(
      {
        locked: false,
        remainingAttempts,
        message: `Hatalı şifre. Kalan deneme hakkı: ${remainingAttempts}`
      },
      { status: 401 }
    );
  }

  if (kv) {
    await kv.delete(lockKey);
  }

  if (!env?.SESSION_SECRET) {
    return Response.json({ message: 'Sunucu oturum anahtarı yapılandırılmamış.' }, { status: 500 });
  }

  const user = sanitizeUser(matchedAccount);
  const token = await signSession(user, env.SESSION_SECRET);
  return Response.json(
    { user },
    {
      status: 200,
      headers: {
        'Set-Cookie': buildSessionCookie(token, request.url)
      }
    }
  );
}
