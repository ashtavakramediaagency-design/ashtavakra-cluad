// /api/client — everything a logged-in client can do from their dashboard.
// Body: { action, ...params }. Requires the am_sess cookie.
const {
  redis, redisPipeline, getRec, putRec, parseRecords, getSettings, currentUser, publicUser, destroySession,
  hashPassword, verifyPassword, readBody, clean, cleanMultiline, num, id, rateLimited, sameOrigin, send, getContent,
} = require('./_lib');
const { profileFrom, validateProfile, passwordProblem } = require('./auth');
const { attFor } = require('./_att');
const { sendMail } = require('./_mail');
const { publicQuote, expired } = require('./_quote');

const SERVICES = ['Brand Identity', 'Social Media Management', 'Reels & Video Production', 'Meta & Google Ads', 'Website Development', 'SEO & Local SEO', 'Lead Generation', 'Content & Graphic Design', 'WhatsApp Business API', 'App / Software Development', 'Something else'];

function clientProject(p) {
  const { adminNotes, ...rest } = p;
  if (!p.showAds) rest.campaigns = [];
  return rest;
}
function clientInvoice(inv) {
  const { internalNote, ...rest } = inv;
  return rest;
}

module.exports = async (req, res) => {
  try {
    if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
    if (!sameOrigin(req)) return send(res, 403, { error: 'Forbidden' });
    const user = await currentUser(req);
    if (!user) return send(res, 401, { error: 'Please log in' });
    const b = readBody(req);
    const action = String(b.action || '');
    const mine = (x) => x.userId === user.id;

    switch (action) {
      case 'overview': {
        const [[projects, invoices, meetings, requests, quotes, meta], settings, content] = await Promise.all([
          redisPipeline([
            ['HVALS', 'projects'], ['HVALS', 'invoices'], ['HVALS', 'meetings'],
            ['HVALS', 'requests'], ['HVALS', 'quotes'], ['HGET', 'chatmeta', user.id],
          ]),
          getSettings(),
          user.contactApproved ? getContent() : null,
        ]);
        const ct = content?.contact || {};
        return send(res, 200, {
          user: publicUser(user),
          projects: parseRecords(projects, (p) => mine(p) && p.visible !== false).map(clientProject),
          invoices: parseRecords(invoices, (i) => mine(i) && i.status !== 'draft').map(clientInvoice),
          meetings: parseRecords(meetings, (m) => mine(m) || (m.email && m.email === user.email)),
          requests: parseRecords(requests, mine),
          services: SERVICES,
          payment: settings.payment,
          business: settings.business,
          chat: meta ? JSON.parse(meta) : null,
          quotes: parseRecords(quotes, (q) => mine(q) && q.status !== 'draft').map((q) => ({ ...publicQuote(q), status: expired(q) ? 'expired' : q.status })),
          contact: user.contactApproved ? { phone: ct.phone || '', whatsapp: ct.whatsapp || '', email: ct.email || '' } : null,
        });
      }

      case 'profile.update': {
        const p = profileFrom({ ...user, ...b });
        const err = validateProfile(p); if (err) return send(res, 400, { error: err });
        const updated = { ...user, ...p, updatedAt: Date.now() };
        await putRec('users', updated);
        return send(res, 200, { user: publicUser(updated) });
      }

      case 'password.change': {
        if (await rateLimited(req, 'pwchange', 6, 900, user.id)) return send(res, 429, { error: 'Too many attempts. Wait 15 minutes.' });
        if (!verifyPassword(String(b.current || ''), user.passHash)) return send(res, 400, { error: 'Current password is wrong' });
        const err = passwordProblem(b.next); if (err) return send(res, 400, { error: err });
        await putRec('users', { ...user, passHash: hashPassword(b.next), updatedAt: Date.now() });
        return send(res, 200, { ok: true });
      }

      case 'request.create': {
        const r = {
          id: id(), userId: user.id, clientName: user.name, service: SERVICES.includes(b.service) ? b.service : 'Something else',
          details: cleanMultiline(b.details, 3000), budget: clean(b.budget, 60), timeline: clean(b.timeline, 60),
          status: 'new', adminNote: '', createdAt: Date.now(),
        };
        if (r.details.length < 10) return send(res, 400, { error: 'Please describe what you need (at least a sentence)' });
        if (await rateLimited(req, 'request', 10, 3600, user.id)) return send(res, 429, { error: 'Too many requests. Try again later.' });
        await putRec('requests', r);
        return send(res, 200, { request: r });
      }

      case 'invoice.claim': {
        const inv = await getRec('invoices', clean(b.id, 40));
        if (!inv || !mine(inv) || inv.status === 'draft') return send(res, 404, { error: 'Invoice not found' });
        if (inv.status === 'paid') return send(res, 400, { error: 'This invoice is already paid' });
        inv.claim = { ref: clean(b.ref, 80), method: clean(b.method, 30) || 'UPI', at: Date.now() };
        if (!inv.claim.ref) return send(res, 400, { error: 'Please enter the UPI reference / UTR / transaction ID' });
        inv.status = 'verifying';
        await putRec('invoices', inv);
        { const S = await getSettings(); const to = (S.mail && S.mail.notifyEmail) || S.business.email; await sendMail('claimToAdmin', to, inv); }
        return send(res, 200, { invoice: clientInvoice(inv) });
      }

      case 'quote.respond': {
        const q = await getRec('quotes', clean(b.id, 40));
        if (!q || q.userId !== user.id || q.status === 'draft') return send(res, 404, { error: 'Quotation not found' });
        if (expired(q)) return send(res, 400, { error: 'This quotation has expired — please ask us for an updated one' });
        if (!['accept', 'decline'].includes(b.decision)) return send(res, 400, { error: 'Choose accept or decline' });
        q.status = b.decision === 'accept' ? 'accepted' : 'declined'; q.response = { comment: cleanMultiline(b.comment, 1000), at: Date.now(), by: user.name }; q.updatedAt = Date.now();
        await putRec('quotes', q);
        { const S = await getSettings(); await sendMail('quoteResponse', (S.mail && S.mail.notifyEmail) || S.business.email, q); }
        return send(res, 200, { quote: publicQuote(q) });
      }
      case 'quote.view': {
        const q = await getRec('quotes', clean(b.id, 40));
        if (!q || q.userId !== user.id || q.status === 'draft') return send(res, 404, { error: 'Quotation not found' });
        if (q.status === 'sent') { q.status = 'viewed'; q.viewedAt = Date.now(); await putRec('quotes', q); }
        const S = await getSettings();
        return send(res, 200, { quote: { ...publicQuote(q), status: expired(q) ? 'expired' : q.status }, payment: S.payment });
      }
      case 'meeting.cancel': {
        const m = await getRec('meetings', clean(b.id, 40));
        if (!m || !(mine(m) || m.email === user.email)) return send(res, 404, { error: 'Meeting not found' });
        if (m.status === 'cancelled' || m.status === 'done') return send(res, 400, { error: 'This meeting can no longer be cancelled' });
        m.status = 'cancelled'; m.cancelledBy = 'client'; m.updatedAt = Date.now();
        await putRec('meetings', m);
        await redis(['DEL', `mlock:${m.date}:${m.time}`]);
        return send(res, 200, { meeting: m });
      }

      case 'chat.list': {
        const after = Math.max(0, Math.floor(num(b.after, 0, 1e9)));
        const raw = (await redis(['LRANGE', `chat:${user.id}`, String(after), '-1'])) || [];
        const meta = await redis(['HGET', 'chatmeta', user.id]);
        if (meta) { const m = JSON.parse(meta); if (m.unreadClient) { m.unreadClient = 0; await redis(['HSET', 'chatmeta', user.id, JSON.stringify(m)]); } }
        return send(res, 200, { messages: raw.map((x) => JSON.parse(x)), next: after + raw.length });
      }

      case 'chat.send': {
        const text = cleanMultiline(b.text, 2000);
        let att = null; if (b.attId) { try { att = await attFor(user.id, b.attId); } catch (e) { return send(res, 400, { error: e.message }); } }
        if (!text && !att) return send(res, 400, { error: 'Message is empty' });
        if (await rateLimited(req, 'chat', 30, 60, user.id)) return send(res, 429, { error: 'You are sending messages too fast' });
        const msg = { from: 'client', text, at: Date.now() }; if (att) msg.att = att;
        await redis(['RPUSH', `chat:${user.id}`, JSON.stringify(msg)]);
        await redis(['LTRIM', `chat:${user.id}`, '-1000', '-1']);
        const metaRaw = await redis(['HGET', 'chatmeta', user.id]);
        const meta = metaRaw ? JSON.parse(metaRaw) : { unreadAdmin: 0, unreadClient: 0 };
        Object.assign(meta, { name: user.name, email: user.email, lastText: (text || '📎 ' + att.name).slice(0, 120), lastAt: msg.at, lastFrom: 'client', unreadAdmin: (meta.unreadAdmin || 0) + 1 });
        await redis(['HSET', 'chatmeta', user.id, JSON.stringify(meta)]);
        return send(res, 200, { message: msg });
      }

      case 'account.delete': {
        if (!verifyPassword(String(b.password || ''), user.passHash)) return send(res, 400, { error: 'Password is wrong' });
        await redis(['HDEL', 'useremail', user.email]);
        await redis(['HDEL', 'users', user.id]);
        await redis(['DEL', `chat:${user.id}`]);
        await redis(['HDEL', 'chatmeta', user.id]);
        await destroySession(req, res);
        return send(res, 200, { ok: true });
      }

      default:
        return send(res, 400, { error: 'Unknown action' });
    }
  } catch (e) {
    return send(res, 500, { error: 'Server error' });
  }
};
