import { getSessionUser } from './_crypto.js';

export async function onRequestGet(context) {
  const { request, env } = context;
  const session = await getSessionUser(request, env);
  if (!session) {
    return Response.json({ message: 'Oturum geçersiz veya süresi dolmuş.' }, { status: 401 });
  }
  const { exp: _exp, ...user } = session;
  return Response.json({ user }, { status: 200 });
}
