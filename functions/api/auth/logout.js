import { buildClearSessionCookie } from './_crypto.js';

export async function onRequestPost(context) {
  const { request } = context;
  return Response.json(
    { ok: true },
    {
      status: 200,
      headers: {
        'Set-Cookie': buildClearSessionCookie(request.url)
      }
    }
  );
}
