// /api/public — everything a visitor can do without logging in.
//   GET  ?action=content            site text + approved reviews
//   GET  ?action=days               bookable dates (IST)
//   GET  ?action=slots&date=Y-M-D   free meeting slots for a date (IST)
//   POST {action:'lead', ...}       contact / project form
//   POST {action:'feedback', ...}   star rating (shown after admin approval)
//   POST {action:'book', ...}       book a meeting
const {
  redis, dbConfigured, getContent, getSettings, listRec, putRec, currentUser,
  readBody, clean, cleanMultiline, EMAIL_RE, id, rateLimited, sameOrigin, send,
} = require('./_lib');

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
      if (action === 'content') {
        const content = await getContent();
        const settings = await getSettings();
        let reviews = [];
        if (dbConfigured()) {
          try {
            reviews = (await listRec('reviews', (r) => r.approved)).slice(0, 12)
              .map(({ name, rating, message, createdAt }) => ({ name, rating, message, createdAt }));
          } catch { reviews = []; }
        }
        res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=300');
        return res.status(200).json({ ...content, reviews, booking: { enabled: settings.booking.enabled && dbConfigured() } });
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

    if (action === 'lead') {
      const lead = {
        id: id(), name: clean(b.name, 120), phone: clean(b.phone, 40), email: clean(b.email, 160),
        business: clean(b.business, 160), service: clean(b.service, 120), budget: clean(b.budget, 60),
        message: cleanMultiline(b.message, 2000), source: clean(b.source, 40) || 'website',
        status: 'new', notes: '', createdAt: Date.now(),
      };
      if (!lead.name || !lead.phone) return send(res, 400, { error: 'Name and phone are required' });
      if (await rateLimited(req, 'lead', 6, 600)) return send(res, 429, { error: 'Too many requests, please try again later' });
      await putRec('leads', lead);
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
      if (!bk.enabled) return send(res, 400, { error: 'Online booking is currently closed. Please message us on WhatsApp.' });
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
      if (await rateLimited(req, 'book', 4, 3600)) return send(res, 429, { error: 'Too many bookings from this network. Please message us on WhatsApp.' });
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
