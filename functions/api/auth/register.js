import {
  BUILTIN_ACCOUNTS,
  buildSessionCookie,
  hashPassword,
  sanitizeUser,
  signSession
} from './_crypto.js';

export async function onRequestPost(context) {
  const { request, env } = context;

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ message: 'Geçersiz istek.' }, { status: 400 });
  }

  const name = String(body?.name ?? '').trim();
  const studentNo = String(body?.studentNo ?? '').trim();
  const block = String(body?.block ?? '').trim() || 'A Blok';
  const password = String(body?.password ?? '');

  if (name.length < 3) {
    return Response.json({ message: 'Ad soyad en az 3 karakter olmalıdır.' }, { status: 400 });
  }
  if (!/^\d{5,15}$/.test(studentNo)) {
    return Response.json({ message: 'Öğrenci numarası 5-15 haneli rakamlardan oluşmalıdır.' }, { status: 400 });
  }
  if (password.length < 6) {
    return Response.json({ message: 'Şifre en az 6 karakter olmalıdır.' }, { status: 400 });
  }

  const kv = env?.STATE_KV;
  if (!kv) {
    return Response.json({ message: 'Kayıt servisi şu anda kullanılamıyor (STATE_KV eksik).' }, { status: 500 });
  }

  const key = studentNo.toLowerCase();
  const builtinDup = BUILTIN_ACCOUNTS.some((u) => u.username.toLowerCase() === key);
  if (builtinDup) {
    return Response.json({ message: 'Bu öğrenci numarası ile zaten bir hesap kayıtlı.' }, { status: 409 });
  }

  const existing = await kv.get(`user:${key}`);
  if (existing) {
    return Response.json({ message: 'Bu öğrenci numarası ile zaten bir hesap kayıtlı.' }, { status: 409 });
  }

  if (!env?.SESSION_SECRET) {
    return Response.json({ message: 'Sunucu oturum anahtarı yapılandırılmamış.' }, { status: 500 });
  }

  const parts = name.split(/\s+/).filter(Boolean);
  const initials = parts.length >= 2
    ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
    : name.slice(0, 2).toUpperCase();

  const { salt, passwordHash } = await hashPassword(password);
  const record = {
    id: `stu-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    role: 'student',
    username: studentNo,
    name,
    initials,
    studentNo,
    block,
    salt,
    passwordHash,
    createdAt: Date.now()
  };

  await kv.put(`user:${key}`, JSON.stringify(record));

  const user = sanitizeUser(record);
  const token = await signSession(user, env.SESSION_SECRET);
  return Response.json(
    { user },
    {
      status: 201,
      headers: {
        'Set-Cookie': buildSessionCookie(token, request.url)
      }
    }
  );
}
