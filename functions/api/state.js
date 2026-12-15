import { getSessionUser } from './auth/_crypto.js';

const MAX_BODY_BYTES = 512 * 1024;

function stripPrivateFields(payload) {
  const {
    currentUser: _cu,
    authSecurity: _as,
    registeredUsers: _ru,
    ui: _ui,
    baseRevision: _br,
    ...clean
  } = payload;
  return clean;
}

function adminFieldsModified(incoming, stored) {
  if (!stored) return false;
  const fields = ['halls', 'closures', 'cleaningRule', 'announcements'];
  for (const field of fields) {
    if (stored[field] === undefined && incoming[field] === undefined) continue;
    const prevVal = stored[field] === undefined ? [] : stored[field];
    const nextVal = incoming[field] === undefined ? [] : incoming[field];
    if (JSON.stringify(prevVal) !== JSON.stringify(nextVal)) {
      return true;
    }
  }
  return false;
}

export async function onRequestGet(context) {
  const { env } = context;
  const kv = env?.STATE_KV;
  if (!kv) {
    return new Response(null, { status: 204 });
  }

  const stored = await kv.get('state', 'json');
  if (!stored) {
    return new Response(null, { status: 204 });
  }

  return new Response(JSON.stringify(stored), {
    status: 200,
    headers: { 'Content-Type': 'application/json; charset=utf-8' }
  });
}

export async function onRequestPut(context) {
  const { request, env } = context;
  const session = await getSessionUser(request, env);
  if (!session) {
    return Response.json({ message: 'Oturum açmanız gerekiyor.' }, { status: 401 });
  }

  const kv = env?.STATE_KV;
  if (!kv) {
    return Response.json({ message: 'STATE_KV yapılandırılmamış.' }, { status: 500 });
  }

  const rawText = await request.text();
  if (new TextEncoder().encode(rawText).byteLength > MAX_BODY_BYTES) {
    return Response.json({ message: 'İstek boyutu 512 KB sınırını aşıyor.' }, { status: 413 });
  }

  let payload;
  try {
    payload = JSON.parse(rawText);
  } catch {
    return Response.json({ message: 'Geçersiz JSON verisi.' }, { status: 400 });
  }

  if (!payload || payload.version !== 1 || !Array.isArray(payload.halls)) {
    return Response.json({ message: 'Geçersiz durum şeması.' }, { status: 400 });
  }

  const stored = await kv.get('state', 'json');
  const currentRevision = Number(stored?.revision) || 0;

  if (stored) {
    const hasBase = payload.baseRevision !== undefined && payload.baseRevision !== null;
    const incomingBase = hasBase ? Number(payload.baseRevision) : NaN;
    if (!Number.isFinite(incomingBase) || incomingBase !== currentRevision) {
      return Response.json(
        {
          message: 'Veriler başka bir oturum tarafından güncellendi, lütfen tekrar deneyin.',
          revision: currentRevision,
          state: stored
        },
        { status: 409 }
      );
    }
  }

  const cleanState = stripPrivateFields(payload);

  if (session.role !== 'admin' && adminFieldsModified(cleanState, stored)) {
    return Response.json(
      { message: 'Salon, kapatma veya duyuru ayarlarını yalnızca yurt görevlisi değiştirebilir.' },
      { status: 403 }
    );
  }

  const nextRevision = currentRevision + 1;
  cleanState.revision = nextRevision;

  await kv.put('state', JSON.stringify(cleanState));

  return Response.json({ revision: nextRevision }, { status: 200 });
}
