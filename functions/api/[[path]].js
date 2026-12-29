// Cloudflare Pages Functions adapter: runs the same API handlers as Vercel (api/*.js)
// for every request to /api/*. Requires the "nodejs_compat" compatibility flag (Cloudflare dashboard → Settings → Runtime).
import publicHandler from '../../api/public.js';
import authHandler from '../../api/auth.js';
import clientHandler from '../../api/client.js';
import adminHandler from '../../api/admin.js';
import social from '../../api/_social.js';

import { WorkerMailer } from '../../vendor/worker-mailer/index.mjs';
import titan from '../../api/_titan.js';

titan.install(WorkerMailer);

const HANDLERS = { public: publicHandler, auth: authHandler, client: clientHandler, admin: adminHandler };
const MAX_BODY = 1024 * 1024;

export async function onRequest({ request, env, params, waitUntil }) {
  // expose Cloudflare environment variables to the shared code (it reads process.env)
  globalThis.process = globalThis.process || { env: {} };
  process.env = process.env || {};
  for (const [k, v] of Object.entries(env || {})) if (typeof v === 'string') process.env[k] = v;

  const name = [].concat(params.path || [])[0] || '';
  if (name === 'social') return social.handleSocial(request, env);
  const handler = HANDLERS[name];
  if (!handler) return json(404, { error: 'Not found' });

  const url = new URL(request.url);
  const headers = {};
  request.headers.forEach((v, k) => { headers[k.toLowerCase()] = v; });
  headers.host = url.host;
  headers['x-forwarded-for'] = request.headers.get('cf-connecting-ip') || headers['x-forwarded-for'] || '';

  let body = '';
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    body = await request.text();
    if (body.length > MAX_BODY) return json(413, { error: 'Request too large' });
  }
  const req = { method: request.method, url: url.pathname + url.search, headers, query: Object.fromEntries(url.searchParams), body, waitUntil };

  let status = 200; let payload = ''; const out = new Headers();
  const res = {
    setHeader(k, v) { if (k.toLowerCase() === 'set-cookie') [].concat(v).forEach((c) => out.append('Set-Cookie', c)); else out.set(k, String(v)); return res; },
    status(code) { status = code; return res; },
    json(data) { out.set('Content-Type', 'application/json; charset=utf-8'); payload = JSON.stringify(data); return res; },
    end(data) { if (data != null) payload = String(data); return res; },
  };
  try { await handler(req, res); }
  catch (e) { return json(500, { error: 'Server error' }); }
  return new Response(payload, { status, headers: out });
}

function json(status, data) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
}
