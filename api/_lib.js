// Shared helpers for the API handlers. They run on Vercel (api/*.js) and on
// Cloudflare Pages (functions/api/[[path]].js adapts them). Files starting with "_" are not routes.
//
// Storage: Upstash Redis over its REST API (free tier, no npm packages needed).
// Vercel's Upstash integration sets KV_REST_API_URL / KV_REST_API_TOKEN (or a custom prefix);
// on Cloudflare add UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN as environment variables.

const crypto = require('node:crypto');
const PALETTES = require('../assets/site-palettes').map(([id, name]) => ({ id, name }));
const isSiteTheme = (theme) => PALETTES.some(({ id }) => id === theme);

// Read env lazily: on Cloudflare the variables only exist once a request arrives.
const env = () => (typeof process !== 'undefined' && process.env) || {};
function findPrefixed(suffix) {
  const e = env();
  const key = Object.keys(e).find((k) => k.endsWith(suffix) && !k.includes('READ_ONLY'));
  return key ? e[key] : undefined;
}
// Values pasted from dashboards often carry quotes or spaces ("https://..."); strip them.
// Also drop invisible characters, add a missing https:// and cope with URL/token pasted into each other's box.
const unquote = (v) =>
  v == null ? '' : String(v).replace(/[\u200b-\u200f\u2028\u2029\ufeff\s]+/g, '').replace(/^(export)?[A-Z_]*(URL|TOKEN)[=:]/, '').replace(/^["'`]+|["'`]+$/g, '');
const looksLikeUrl = (v) => /^(https?:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)*\.upstash\.io\/?$/i.test(v) || /^https?:\/\//i.test(v);
function redisPair() {
  let url = unquote(env().KV_REST_API_URL || env().UPSTASH_REDIS_REST_URL || findPrefixed('_REST_API_URL'));
  let token = unquote(env().KV_REST_API_TOKEN || env().UPSTASH_REDIS_REST_TOKEN || findPrefixed('_REST_API_TOKEN'));
  if (!looksLikeUrl(url) && looksLikeUrl(token)) [url, token] = [token, url];
  const m = url.match(/https?:\/\/[^\s"'`]+/i);
  if (m) url = m[0];
  else if (url && looksLikeUrl(url)) url = `https://${url}`;
  return { url: url.replace(/\/+$/, ''), token };
}
const redisUrl = () => redisPair().url;
const redisToken = () => redisPair().token;
// Safe hint for the admin when Upstash rejects the token (never prints the secret itself).
function dbDiag() {
  const { url, token } = redisPair();
  const names = Object.keys(env()).filter((k) => /REST_API|REDIS|^KV_/.test(k)).join(', ') || 'none';
  let host = '';
  try { host = new URL(url).host; } catch { host = '(invalid)'; }
  return `Check: URL host = ${host}; token = ${token.length} characters, starts "${token.slice(0, 4)}…" ends "…${token.slice(-3)}"; variables found: ${names}. The token in Upstash (REST API → UPSTASH_REDIS_REST_TOKEN, not READ_ONLY) must start and end the same and be about 60–100 characters.`;
}
const redisUrlValid = () => {
  try {
    return /^https?:$/.test(new URL(redisUrl()).protocol);
  } catch {
    return false;
  }
};

function dbConfigured() {
  return Boolean(redisUrl() && redisToken());
}

async function redisRequest(command, path = '') {
  if (!dbConfigured()) throw new Error('Database is not configured');
  if (!redisUrlValid())
    throw new Error(
      'UPSTASH_REDIS_REST_URL is not a valid link. In Cloudflare → Settings → Variables, set it to the "https://….upstash.io" REST URL from console.upstash.com (and the TOKEN separately).'
    );
  const res = await fetch(redisUrl() + path, {
    method: 'POST',
    headers: { Authorization: `Bearer ${redisToken()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(command),
  });
  const data = await res.json();
  if (!res.ok || data.error) throw new Error(data.error || `Redis error ${res.status}`);
  return data;
}

async function redis(command) {
  return (await redisRequest(command)).result;
}

async function redisPipeline(commands) {
  const entries = await redisRequest(commands, '/pipeline');
  return entries.map((entry) => {
    if (entry.error) throw new Error(entry.error);
    return entry.result;
  });
}

// ---------- JSON records stored in Redis hashes ----------
async function getRec(hash, id) {
  if (!id) return null;
  const raw = await redis(['HGET', hash, String(id)]);
  return raw ? JSON.parse(raw) : null;
}
async function putRec(hash, rec) {
  await redis(['HSET', hash, rec.id, JSON.stringify(rec)]);
  return rec;
}
async function delRec(hash, id) {
  await redis(['HDEL', hash, String(id)]);
}
async function listRec(hash, filter) {
  return parseRecords(await redis(['HVALS', hash]), filter);
}
function parseRecords(vals, filter) {
  const all = (vals || []).map((v) => JSON.parse(v));
  return (filter ? all.filter(filter) : all).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

// ---------- defaults ----------
const DEFAULT_CONTENT = {
  theme: 'vibrant',
  apkUrl: '',
  offer: { enabled: false, text: '', cta: 'Claim offer' },
  hero: {
    eyebrow: 'Digital growth agency · India to the world',
    title: 'Crooked roads.',
    highlight: 'Straight results.',
    subtitle:
      'Branding, performance ads, websites, apps and WhatsApp automation — planned, built and run by one focused team, with every rupee and every result visible in your own client dashboard.',
  },
  stats: [
    { value: '30', suffix: '+', label: 'Services under one roof' },
    { value: '1', suffix: ':1', label: 'Direct founder access' },
    { value: '2', suffix: ' hrs', label: 'Typical reply time' },
    { value: '24', suffix: '/7', label: 'Client dashboard access' },
  ],
  contact: {
    phone: '+91 84629 42003',
    whatsapp: '918462942003',
    email: 'info@ashtavakramedia.agency',
    instagram: 'ashtavakramedia',
    linkedin: '',
  },
};

const DEFAULT_SETTINGS = {
  business: {
    name: 'Ashtavakra Media',
    email: 'info@ashtavakramedia.agency',
    phone: '+91 84629 42003',
    address: 'India',
    gstin: '',
    state: '',
    website: 'https://ashtavakramedia.agency',
  },
  payment: {
    upi: '',
    payee: 'Ashtavakra Media',
    bankName: '',
    accountName: '',
    accountNo: '',
    ifsc: '',
    note: 'After paying, click “I have paid” and enter the UPI reference / UTR number.',
  },
  invoice: {
    prefix: 'AM',
    taxLabel: 'GST',
    taxRate: 18,
    terms: 'Payment due within 7 days. Work starts / continues after payment is confirmed.',
    sac: '998361',
  },
  mail: { lead: true, quote: true, quoteResponse: true, paymentRequest: true, taxInvoice: true, claimToAdmin: true, claimRejected: true, progress: true, meeting: true, welcome: true, notifyEmail: '' },
  booking: {
    enabled: true,
    days: [1, 2, 3, 4, 5, 6], // 0 = Sunday
    start: '10:00',
    end: '19:00',
    slot: 30,
    leadHours: 3,
    maxDays: 30,
    blocked: [],
  },
};

function deepMerge(base, over) {
  if (!over || typeof over !== 'object' || Array.isArray(over)) return over === undefined ? base : over;
  const out = { ...base };
  for (const k of Object.keys(over)) {
    out[k] = base && typeof base[k] === 'object' && !Array.isArray(base[k]) ? deepMerge(base[k], over[k]) : over[k];
  }
  return out;
}

function mergeContent(saved) {
  const s = saved && typeof saved === 'object' ? saved : {};
  return {
    theme: isSiteTheme(s.theme) ? s.theme : DEFAULT_CONTENT.theme,
    apkUrl: cleanApkUrl(s.apkUrl),
    offer: { ...DEFAULT_CONTENT.offer, ...(s.offer || {}) },
    hero: { ...DEFAULT_CONTENT.hero, ...(s.hero || {}) },
    stats: Array.isArray(s.stats) && s.stats.length ? s.stats.slice(0, 4) : DEFAULT_CONTENT.stats,
    contact: { ...DEFAULT_CONTENT.contact, ...(s.contact || {}) },
  };
}

function cleanApkUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) return '';
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
  } catch { return ''; }
}

// Separate switch so enabling a mailbox never rewrites stored site or billing data.
const BUSINESS_MAILBOX = 'info@ashtavakramedia.agency';
const MAILBOX_KEY = 'site:business-mailbox';
async function getContent({ original = false } = {}) {
  if (!dbConfigured()) return DEFAULT_CONTENT;
  try {
    const [raw, theme, apkUrl, mailbox] = await redis(['MGET', 'site:content', 'site:theme', 'site:apk-url', MAILBOX_KEY]);
    const content = mergeContent(raw ? JSON.parse(raw) : null);
    if (mailbox === BUSINESS_MAILBOX) {
      if (original) content.activeMailbox = mailbox;
      else content.contact.email = mailbox;
    }
    if (isSiteTheme(theme)) content.theme = theme;
    if (apkUrl !== null && apkUrl !== undefined) content.apkUrl = cleanApkUrl(apkUrl);
    return content;
  } catch {
    return DEFAULT_CONTENT;
  }
}

async function getSettings({ original = false } = {}) {
  if (!dbConfigured()) return DEFAULT_SETTINGS;
  try {
    const [raw, mailbox] = await redis(['MGET', 'site:settings', MAILBOX_KEY]);
    const settings = deepMerge(DEFAULT_SETTINGS, raw ? JSON.parse(raw) : {});
    delete settings.activeMailbox;
    if (mailbox === BUSINESS_MAILBOX) {
      settings.activeMailbox = mailbox;
      if (!original) {
        settings.business = { ...settings.business, email: mailbox };
        settings.mail = { ...settings.mail, notifyEmail: mailbox };
      }
    }
    return settings;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

// ---------- admin auth: password from env, stateless HMAC token ----------
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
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
// The admin can change the password from Settings; the new one is stored hashed in Redis and
// replaces ADMIN_PASSWORD. Setting ADMIN_RESET=yes in the hosting settings ignores it (recovery).
async function adminPasswordOk(pw) {
  if (typeof pw !== 'string' || !pw) return false;
  const reset = /^(1|yes|true)$/i.test(String(env().ADMIN_RESET || ''));
  if (!reset && dbConfigured()) {
    let stored = null; try { stored = await redis(['GET', 'admin:pass']); } catch {}
    if (stored) return verifyPassword(pw, stored);
  }
  return checkPassword(pw);
}
async function setAdminPassword(pw) { await redis(['SET', 'admin:pass', hashPassword(pw)]); }
function isAdmin(req) {
  const h = req.headers.authorization || '';
  return verifyToken(h.startsWith('Bearer ') ? h.slice(7) : '');
}

// ---------- client accounts ----------
const SESSION_TTL = 30 * 24 * 60 * 60; // 30 days
const COOKIE = 'am_sess';

function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('base64url');
  const hash = crypto.scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 }).toString('base64url');
  return `scrypt$${salt}$${hash}`;
}
function verifyPassword(pw, stored) {
  if (typeof pw !== 'string' || typeof stored !== 'string') return false;
  const [algo, salt, hash] = stored.split('$');
  if (algo !== 'scrypt' || !salt || !hash) return false;
  const test = crypto.scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 }).toString('base64url');
  return safeEqual(test, hash);
}
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');

function parseCookies(req) {
  const out = {};
  String(req.headers.cookie || '').split(';').forEach((p) => {
    const i = p.indexOf('=');
    if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}
function isLocal(req) {
  return /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(String(req.headers.host || ''));
}
function sessionCookie(req, token, maxAge) {
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${isLocal(req) ? '' : '; Secure'}`;
}
function setCookie(req, res, name, value, maxAge) {
  const c = `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${isLocal(req) ? '' : '; Secure'}`;
  const prev = res.getHeader ? res.getHeader('Set-Cookie') : null;
  res.setHeader('Set-Cookie', prev ? [].concat(prev, c) : c);
}
async function createSession(req, res, userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  await redis(['SET', `sess:${sha(token)}`, userId, 'EX', String(SESSION_TTL)]);
  res.setHeader('Set-Cookie', sessionCookie(req, token, SESSION_TTL));
}
async function destroySession(req, res) {
  const token = parseCookies(req)[COOKIE];
  if (token) await redis(['DEL', `sess:${sha(token)}`]).catch(() => {});
  res.setHeader('Set-Cookie', sessionCookie(req, '', 0));
}
async function currentUser(req) {
  const token = parseCookies(req)[COOKIE];
  if (!token || token.length > 100 || !dbConfigured()) return null;
  const uid = await redis(['GET', `sess:${sha(token)}`]);
  if (!uid) return null;
  const user = await getRec('users', uid);
  if (!user || user.status === 'suspended') return null;
  return user;
}
function publicUser(u) {
  if (!u) return null;
  const { passHash, ...rest } = u;
  return rest;
}

// ---------- request helpers ----------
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
function num(v, min = 0, max = 1e12) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;
}
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/;
function id() {
  return `${Date.now().toString(36)}${crypto.randomBytes(5).toString('hex')}`;
}
function clientIp(req) {
  return String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
}
async function rateLimited(req, bucket, limit = 5, windowSec = 600, key) {
  const k = `rl:${bucket}:${key || clientIp(req)}`;
  const count = await redis(['INCR', k]);
  if (count === 1) await redis(['EXPIRE', k, String(windowSec)]);
  return count > limit;
}
// Blocks cross-site form posts (CSRF): POSTs must come from our own origin.
function sameOrigin(req) {
  if (req.method === 'GET') return true;
  const origin = req.headers.origin;
  if (!origin) return true; // non-browser clients; cookies are SameSite=Lax anyway
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
}
function send(res, status, data) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(status).json(data);
}

module.exports = {
  PALETTES, isSiteTheme, cleanApkUrl,
  redisPipeline,
  redis, dbConfigured, dbDiag, getRec, putRec, delRec, listRec, parseRecords,
  DEFAULT_CONTENT, DEFAULT_SETTINGS, deepMerge, mergeContent, getContent, getSettings, BUSINESS_MAILBOX, MAILBOX_KEY,
  createToken, checkPassword, adminPasswordOk, setAdminPassword, isAdmin,
  hashPassword, verifyPassword, createSession, destroySession, currentUser, publicUser,
  readBody, clean, cleanMultiline, num, EMAIL_RE, id, rateLimited, sameOrigin, send, parseCookies, setCookie, sha,
};
