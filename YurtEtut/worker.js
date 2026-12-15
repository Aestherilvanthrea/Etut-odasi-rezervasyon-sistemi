import { onRequestPost as handleLogin } from '../functions/api/auth/login.js';
import { onRequestPost as handleRegister } from '../functions/api/auth/register.js';
import { onRequestGet as handleMe } from '../functions/api/auth/me.js';
import { onRequestPost as handleLogout } from '../functions/api/auth/logout.js';
import { onRequestGet as handleStateGet, onRequestPut as handleStatePut } from '../functions/api/state.js';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const context = { request, env, ctx };

    if (url.pathname === '/api/auth/login' && request.method === 'POST') {
      return handleLogin(context);
    }
    if (url.pathname === '/api/auth/register' && request.method === 'POST') {
      return handleRegister(context);
    }
    if (url.pathname === '/api/auth/me' && request.method === 'GET') {
      return handleMe(context);
    }
    if (url.pathname === '/api/auth/logout' && request.method === 'POST') {
      return handleLogout(context);
    }
    if (url.pathname === '/api/state') {
      if (request.method === 'GET') return handleStateGet(context);
      if (request.method === 'PUT') return handleStatePut(context);
    }

    return env.ASSETS.fetch(request);
  }
};
