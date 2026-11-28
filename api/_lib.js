// Shared helpers for the Vercel serverless functions.
// Files starting with "_" inside /api are not exposed as routes by Vercel.
//
// Storage: Upstash Redis over its REST API (free tier, no npm packages needed).
// Vercel's Upstash integration sets KV_REST_API_URL / KV_REST_API_TOKEN;
// a manual Upstash setup uses UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN.

const crypto = require('crypto');

// Vercel lets you pick a custom prefix when connecting the database (e.g. STORAGE_REST_API_URL),
// so fall back to any *_REST_API_URL / *_REST_API_TOKEN pair if the default names are missing.
function findPrefixed(suffix) {
  const key = Object.keys(process.env).find((k) => k.endsWith(suffix) && !k.includes('READ_ONLY'));
  return key ? process.env[key] : undefined;
}

const REDIS_URL =
  process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || findPrefixed('_REST_API_URL');
const REDIS_TOKEN =
  process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || findPrefixed('_REST_API_TOKEN');

function dbConfigured() {
  return Boolean(REDIS_URL && REDIS_TOKEN);
}

// Run a single Redis command, e.g. redis(['GET', 'key']).
async function redis(command) {
  if (!dbConfigured()) throw new Error('Database is not configured');
  const res = await fetch(REDIS_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${REDIS_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(command),
  });
  const data = await res.json();
  if (!res.ok || data.error) throw new Error(data.error || `Redis error ${res.status}`);
  return data.result;
}

// Default editable site content. The admin dashboard overrides these.
const DEFAULT_CONTENT = {
  offer: {
    enabled: true,
    text: 'New clients get 20% OFF their first project.',
    cta: 'Claim offer',
  },
  hero: {
    eyebrow: 'Digital-first marketing agency from India',
    title: 'The road may be crooked.',
    highlight: 'The results are always straight.',
    subtitle:
      'Ashtavakra Media is a full-service marketing agency. From branding and websites to Google Ads, SEO and WhatsApp automation, we grow your business online the right way.',
  },
  stats: [
    { value: '30', suffix: '+', label: 'Services under one roof' },
    { value: '20', suffix: '%', label: 'Off your first project' },
    { value: '2', suffix: ' hrs', label: 'Typical reply time' },
    { value: '1', suffix: ':1', label: 'Direct founder access' },
  ],
  contact: {
    phone: '+91 84629 42003',
    whatsapp: '918462942003',
    email: 'ashtavakramedia.agency@gmail.com',
    instagram: 'ashtavakramedia',
    linkedin: '',
  },
};

function mergeContent(saved) {
  const s = saved && typeof saved === 'object' ? saved : {};
  return {
    offer: { ...DEFAULT_CONTENT.offer, ...(s.offer || {}) },
    hero: { ...DEFAULT_CONTENT.hero, ...(s.hero || {}) },
    stats: Array.isArray(s.stats) && s.stats.length ? s.stats.slice(0, 4) : DEFAULT_CONTENT.stats,
    contact: { ...DEFAULT_CONTENT.contact, ...(s.contact || {}) },
  };
}

async function getContent() {
  if (!dbConfigured()) return DEFAULT_CONTENT;
  try {
    const raw = await redis(['GET', 'site:content']);
    return mergeContent(raw ? JSON.parse(raw) : null);
  } catch {
    return DEFAULT_CONTENT;
  }
}

// ---- Admin auth: password from env, stateless HMAC-signed token ----
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function secret() {
  return process.env.ADMIN_SECRET || process.env.ADMIN_PASSWORD || '';
}

function sign(payload) {
  return crypto.createHmac('sha256', secret()).update(payload).digest('base64url');
}

function createToken() {
  const payload = Buffer.from(JSON.stringify({ exp: Date.now() + TOKEN_TTL_MS })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

function safeEqual(a, b) {
  const ab = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}

function verifyToken(token) {
  if (!secret() || !token || typeof token !== 'string') return false;
  const [payload, sig] = token.split('.');
  if (!payload || !sig || !safeEqual(sig, sign(payload))) return false;
  try {
    const { exp } = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return typeof exp === 'number' && exp > Date.now();
  } catch {
    return false;
  }
}

function checkPassword(pw) {
  const real = process.env.ADMIN_PASSWORD;
  return Boolean(real) && typeof pw === 'string' && safeEqual(pw, real);
}

function isAdmin(req) {
  const h = req.headers.authorization || '';
  return verifyToken(h.startsWith('Bearer ') ? h.slice(7) : '');
}

// ---- Request helpers ----
function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  try {
    return JSON.parse(req.body || '{}');
  } catch {
    return {};
  }
}

function clean(v, max = 500) {
  return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
}

function cleanMultiline(v, max = 2000) {
  return String(v == null ? '' : v).replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim().slice(0, max);
}

function id() {
  return `${Date.now().toString(36)}${crypto.randomBytes(4).toString('hex')}`;
}

// Basic per-IP rate limit for public forms: `limit` submissions per `windowSec`.
async function rateLimited(req, bucket, limit = 5, windowSec = 600) {
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  const key = `rl:${bucket}:${ip}`;
  const count = await redis(['INCR', key]);
  if (count === 1) await redis(['EXPIRE', key, String(windowSec)]);
  return count > limit;
}

function send(res, status, data) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(status).json(data);
}

module.exports = {
  redis,
  dbConfigured,
  DEFAULT_CONTENT,
  mergeContent,
  getContent,
  createToken,
  checkPassword,
  isAdmin,
  readBody,
  clean,
  cleanMultiline,
  id,
  rateLimited,
  send,
};
