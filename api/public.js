// /api/public — everything a visitor can do without logging in.
//   GET  ?action=content            site text + approved reviews
//   GET  ?action=days               bookable dates (IST)
//   GET  ?action=slots&date=Y-M-D   free meeting slots for a date (IST)
//   POST {action:'lead', ...}       contact / project form
//   POST {action:'feedback', ...}   star rating (shown after admin approval)
//   POST {action:'book', ...}       book a meeting
const {
  redis, dbConfigured, getContent, getSettings, listRec, putRec, getRec, currentUser,
  readBody, clean, cleanMultiline, EMAIL_RE, id, rateLimited, sameOrigin, send, parseCookies, setCookie, sha,
} = require('./_lib');
const crypto = require('node:crypto');
const { uploadChunk, attFor, readAtt } = require('./_att');
const { publicQuote, expired } = require('./_quote');
const { sendMail } = require('./_mail');

/* ---------- website live chat ----------
   Logged-in clients use their own support thread; visitors get a private guest thread
   identified by a random HttpOnly cookie (only its hash is stored). */
const GUEST = 'am_guest';
async function chatOwner(req) {
  const user = await currentUser(req).catch(() => null);
  if (user) return { id: user.id, name: user.name, email: user.email, guest: false };
  const tok = parseCookies(req)[GUEST];
  if (!tok || tok.length > 100) return null;
  const gid = await redis(['GET', `guest:${sha(tok)}`]);
  if (!gid) return null;
  const meta = await redis(['HGET', 'chatmeta', gid]);
  const m = meta ? JSON.parse(meta) : {};
  return { id: gid, name: m.name || 'Visitor', email: m.email || '', guest: true };
}
async function pushChat(owner, text, from, att) {
  const msg = { from, text, at: Date.now() }; if (att) msg.att = att;
  await redis(['RPUSH', `chat:${owner.id}`, JSON.stringify(msg)]);
  await redis(['LTRIM', `chat:${owner.id}`, '-1000', '-1']);
  const metaRaw = await redis(['HGET', 'chatmeta', owner.id]);
  const meta = metaRaw ? JSON.parse(metaRaw) : { unreadAdmin: 0, unreadClient: 0 };
  Object.assign(meta, { name: owner.name, email: owner.email, guest: owner.guest, lastText: (text || (att ? '📎 ' + att.name : '')).slice(0, 120), lastAt: msg.at, lastFrom: from, unreadAdmin: (meta.unreadAdmin || 0) + 1 });
  if (owner.page) meta.page = owner.page;
  await redis(['HSET', 'chatmeta', owner.id, JSON.stringify(meta)]);
  return msg;
}

const IST_OFFSET = 330 * 60000;
const pad = (n) => String(n).padStart(2, '0');
function istNow() { return new Date(Date.now() + IST_OFFSET); } // use getUTC* on this
function ymd(d) { return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; }
function toMin(hhmm) { const [h, m] = String(hhmm).split(':').map(Number); return h * 60 + m; }
function fromMin(m) { return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; }

function bookableDays(b) {
  const out = []; const now = istNow();
  for (let i = 0; i <= b.maxDays; i++) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + i));
    const key = ymd(d);
    if (b.days.includes(d.getUTCDay()) && !(b.blocked || []).includes(key)) out.push(key);
  }
  return out;
}

async function freeSlots(b, date) {
  if (!bookableDays(b).includes(date)) return [];
  const now = istNow();
  const [Y, M, D] = date.split('-').map(Number);
  const dayStartMs = Date.UTC(Y, M - 1, D);
  const earliest = now.getTime() + b.leadHours * 3600000;
  const taken = new Set(
    (await listRec('meetings', (m) => m.date === date && (m.status === 'pending' || m.status === 'confirmed'))).map((m) => m.time)
  );
  const slots = [];
  for (let m = toMin(b.start); m + b.slot <= toMin(b.end); m += b.slot) {
    if (dayStartMs + m * 60000 < earliest) continue;
    const t = fromMin(m);
    if (!taken.has(t)) slots.push(t);
  }
  return slots;
}

module.exports = async (req, res) => {
  try {
    if (req.method === 'GET') {
      const action = String((req.query && req.query.action) || 'content');
      if (action === 'theme') {
        const { theme, contact } = await getContent();
        res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=30, must-revalidate');
        return res.status(200).json({ theme, contact: { email: contact.email } });
      }
      if (action === 'content') {
        const [content, settings, approved] = await Promise.all([
          getContent(),
          getSettings(),
          dbConfigured() ? listRec('reviews', (r) => r.approved).catch(() => []) : [],
        ]);
        const reviews = approved.slice(0, 12)
          .map(({ name, rating, message, createdAt }) => ({ name, rating, message, createdAt }));
        // Older site content could contain a second, independently edited discount.
        const stats = content.stats.map((stat) => /^off your first project[.!]?$/i.test(String(stat?.label || '').trim())
          ? { value: '1', suffix: ':1', label: 'Direct founder access' } : stat);
        res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=30, must-revalidate');
        const { phone, whatsapp, ...publicContact } = content.contact || {};
        return res.status(200).json({ ...content, stats, contact: publicContact, reviews, booking: { enabled: settings.booking.enabled && dbConfigured() } });
      }
      if (action === 'quote') {
        const q = await getRec('quotes', clean(req.query.id, 40));
        const tok = String(req.query.t || '');
        if (!q || !tok || tok.length > 60 || tok !== q.token || q.status === 'draft') return send(res, 404, { error: 'Quotation not found' });
        if (q.status === 'sent') { q.status = 'viewed'; q.viewedAt = Date.now(); await putRec('quotes', q); }
        const S = await getSettings();
        return send(res, 200, { quote: { ...publicQuote(q), status: expired(q) ? 'expired' : q.status }, payment: S.payment });
      }
      if (action === 'att') {
        const owner = await chatOwner(req); if (!owner) return send(res, 403, { error: 'Not allowed' });
        try { return send(res, 200, await readAtt(String(req.query.id || ''), owner.id)); } catch (e) { return send(res, e.status || 500, { error: e.message }); }
      }
      if (action === 'chat') {
        if (!dbConfigured()) return send(res, 200, { messages: [], started: false });
        const owner = await chatOwner(req);
        if (!owner) return send(res, 200, { messages: [], started: false });
        const after = Math.max(0, Math.floor(Number(req.query.after) || 0));
        const raw = (await redis(['LRANGE', `chat:${owner.id}`, String(after), '-1'])) || [];
        const metaRaw = await redis(['HGET', 'chatmeta', owner.id]);
        if (metaRaw) { const m = JSON.parse(metaRaw); if (m.unreadClient) { m.unreadClient = 0; await redis(['HSET', 'chatmeta', owner.id, JSON.stringify(m)]); } }
        return send(res, 200, { started: true, name: owner.name, client: !owner.guest, messages: raw.map((x) => JSON.parse(x)), next: after + raw.length });
      }
      if (!dbConfigured()) return send(res, 503, { error: 'Booking is not available yet' });
      const b = (await getSettings()).booking;
      if (!b.enabled) return send(res, 200, { days: [], slots: [], disabled: true });
      if (action === 'days') return send(res, 200, { days: bookableDays(b), slot: b.slot, tz: 'Asia/Kolkata' });
      if (action === 'slots') {
        const date = clean(req.query.date, 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return send(res, 400, { error: 'Bad date' });
        return send(res, 200, { date, slots: await freeSlots(b, date), slot: b.slot, tz: 'Asia/Kolkata' });
      }
      return send(res, 400, { error: 'Unknown action' });
    }

    if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
    if (!sameOrigin(req)) return send(res, 403, { error: 'Forbidden' });
    if (!dbConfigured()) return send(res, 503, { error: 'Storage not configured' });
    const b = readBody(req);
    if (b.website) return send(res, 200, { ok: true }); // honeypot field: silently drop bots
    const action = String(b.action || '');

    if (action === 'att.upload') {
      const owner = await chatOwner(req); if (!owner) return send(res, 400, { error: 'Start the chat first, then attach files' });
      if (Number(b.index) === 0 && await rateLimited(req, 'att', 30, 3600, owner.id)) return send(res, 429, { error: 'Too many files — please wait a little' });
      try { return send(res, 200, await uploadChunk(owner.id, b)); } catch (e) { return send(res, e.status || 500, { error: e.message }); }
    }

    if (action === 'chat.start' || action === 'chat.send') {
      const text = cleanMultiline(b.text, 2000);
      if (!text && !(action === 'chat.send' && b.attId)) return send(res, 400, { error: 'Please type a message' });
      let owner = await chatOwner(req);
      if (!owner) {
        if (action !== 'chat.start') return send(res, 400, { error: 'Please start the chat first' });
        const name = clean(b.name, 80), email = clean(b.email, 160).toLowerCase();
        if (name.length < 2) return send(res, 400, { error: 'Please enter your name' });
        if (!EMAIL_RE.test(email)) return send(res, 400, { error: 'Please enter a valid email so we can reply' });
        if (await rateLimited(req, 'chat-start', 5, 3600)) return send(res, 429, { error: 'Too many chats from this network. Please email us instead.' });
        const tok = crypto.randomBytes(32).toString('base64url');
        const gid = 'g' + id();
        await redis(['SET', `guest:${sha(tok)}`, gid, 'EX', String(60 * 60 * 24 * 60)]);
        setCookie(req, res, GUEST, tok, 60 * 60 * 24 * 60);
        owner = { id: gid, name, email, guest: true, page: clean(b.page, 120) };
      }
      if (await rateLimited(req, 'chat', 20, 60, owner.id)) return send(res, 429, { error: 'You are sending messages too fast' });
      let att = null; if (b.attId) { try { att = await attFor(owner.id, b.attId); } catch (e) { return send(res, 400, { error: e.message }); } }
      const message = await pushChat(owner, text, 'client', att);
      return send(res, 200, { message, name: owner.name });
    }

    if (action === 'quote.respond') {
      const q = await getRec('quotes', clean(b.id, 40));
      if (!q || !b.t || String(b.t) !== q.token || q.status === 'draft') return send(res, 404, { error: 'Quotation not found' });
      if (expired(q)) return send(res, 400, { error: 'This quotation has expired — please ask us for an updated one' });
      if (!['accept', 'decline'].includes(b.decision)) return send(res, 400, { error: 'Choose accept or decline' });
      if (await rateLimited(req, 'quote-respond', 10, 3600)) return send(res, 429, { error: 'Too many requests' });
      q.status = b.decision === 'accept' ? 'accepted' : 'declined'; q.response = { comment: cleanMultiline(b.comment, 1000), at: Date.now(), by: q.clientName }; q.updatedAt = Date.now();
      await putRec('quotes', q);
      const S = await getSettings(); await sendMail('quoteResponse', (S.mail && S.mail.notifyEmail) || S.business.email, q);
      return send(res, 200, { quote: publicQuote(q) });
    }

    if (action === 'lead') {
      const lead = {
        id: id(), name: clean(b.name, 120), phone: clean(b.phone, 40), email: clean(b.email, 160),
        business: clean(b.business, 160), service: clean(b.service, 120), budget: clean(b.budget, 60),
        message: cleanMultiline(b.message, 2000), source: clean(b.source, 40) || 'website',
        status: 'new', notes: '', createdAt: Date.now(),
      };
      if (!lead.name || !EMAIL_RE.test(lead.email)) return send(res, 400, { error: 'Name and a valid email are required' });
      if (await rateLimited(req, 'lead', 6, 600)) return send(res, 429, { error: 'Too many requests, please try again later' });
      await putRec('leads', lead);
      // Pages can deliver the alert in the background once the lead is safe.
      const alert = getSettings().then(settings => {
        if (settings.activeMailbox) return sendMail('lead', settings.activeMailbox, lead, null, settings);
      }).catch(() => {});
      if (req.waitUntil) req.waitUntil(alert);
      else await alert;
      return send(res, 200, { ok: true });
    }

    if (action === 'feedback') {
      const rating = Math.round(Number(b.rating));
      if (!(rating >= 1 && rating <= 5)) return send(res, 400, { error: 'Please choose a rating from 1 to 5' });
      if (await rateLimited(req, 'feedback', 3, 600)) return send(res, 429, { error: 'Too many requests, please try again later' });
      await putRec('reviews', { id: id(), name: clean(b.name, 80) || 'Anonymous', rating, message: cleanMultiline(b.message, 1000), approved: false, createdAt: Date.now() });
      return send(res, 200, { ok: true });
    }

    if (action === 'book') {
      const settings = await getSettings();
      const bk = settings.booking;
      if (!bk.enabled) return send(res, 400, { error: 'Online booking is currently closed. Please use live chat or email us.' });
      const user = await currentUser(req);
      const m = {
        id: id(), userId: user ? user.id : null,
        name: clean(b.name, 120) || (user && user.name) || '', email: clean(b.email, 160).toLowerCase() || (user && user.email) || '',
        phone: clean(b.phone, 40) || (user && user.phone) || '', business: clean(b.business, 160),
        topic: clean(b.topic, 120), notes: cleanMultiline(b.notes, 1500),
        date: clean(b.date, 10), time: clean(b.time, 5), duration: bk.slot, tz: 'Asia/Kolkata',
        visitorTz: clean(b.visitorTz, 60), status: 'pending', meetLink: '', adminNote: '', createdAt: Date.now(),
      };
      if (m.name.length < 2) return send(res, 400, { error: 'Please enter your name' });
      if (!EMAIL_RE.test(m.email)) return send(res, 400, { error: 'Please enter a valid email' });
      if (m.phone.replace(/\D/g, '').length < 8) return send(res, 400, { error: 'Please enter a valid phone / WhatsApp number' });
      if (await rateLimited(req, 'book', 4, 3600)) return send(res, 429, { error: 'Too many bookings from this network. Please use live chat or email us.' });
      const free = await freeSlots(bk, m.date);
      if (!free.includes(m.time)) return send(res, 409, { error: 'Sorry, that slot was just taken. Please pick another time.' });
      const lock = await redis(['SET', `mlock:${m.date}:${m.time}`, m.id, 'NX', 'EX', String(60 * 60 * 24 * 40)]);
      if (lock !== 'OK') return send(res, 409, { error: 'Sorry, that slot was just taken. Please pick another time.' });
      await putRec('meetings', m);
      return send(res, 200, { ok: true, meeting: { id: m.id, date: m.date, time: m.time, duration: m.duration } });
    }

    return send(res, 400, { error: 'Unknown action' });
  } catch (e) {
    return send(res, 500, { error: 'Server error' });
  }
};
