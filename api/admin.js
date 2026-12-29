// POST /api/admin — every admin dashboard action goes through here.
// Body: { action, ...params }. All actions except "login" need the admin Bearer token.
const crypto = require('node:crypto');
const {
  redis, redisPipeline, dbConfigured, getRec, putRec, delRec, listRec, getContent, mergeContent, getSettings, deepMerge,
  DEFAULT_SETTINGS, BUSINESS_MAILBOX, MAILBOX_KEY, dbDiag, createToken, checkPassword, adminPasswordOk, setAdminPassword, isAdmin, hashPassword, publicUser,
  readBody, clean, cleanMultiline, num, EMAIL_RE, id, rateLimited, sameOrigin, send,
  PALETTES, isSiteTheme, cleanApkUrl,
} = require('./_lib');
const { uploadChunk, attFor, readAtt } = require('./_att');
const titan = require('./_titan');
const { sendMail, mailReady, mailFrom } = require('./_mail');
const { QUOTE_STATUSES, calcQuote, cleanQuoteText, newToken, expired } = require('./_quote');

const LEAD_STATUSES = ['new', 'contacted', 'in-progress', 'won', 'lost'];
const MEETING_STATUSES = ['pending', 'confirmed', 'done', 'cancelled', 'no-show'];
const REQUEST_STATUSES = ['new', 'reviewing', 'quoted', 'accepted', 'in-progress', 'completed', 'declined'];
const INVOICE_STATUSES = ['draft', 'due', 'verifying', 'paid', 'cancelled'];
const PROJECT_STATUSES = ['planning', 'in-progress', 'live', 'paused', 'completed'];
const PAY_MODES = ['UPI', 'Bank transfer', 'Cash', 'Card', 'Razorpay', 'Cheque', 'Other'];

async function updateRec(hash, rid, patch) {
  const rec = await getRec(hash, rid);
  if (!rec) return null;
  return putRec(hash, { ...rec, ...patch, updatedAt: Date.now() });
}

function cleanContent(c) {
  const src = c && typeof c === 'object' ? c : {};
  const o = src.offer || {}, h = src.hero || {}, ct = src.contact || {};
  return mergeContent({
    theme: src.theme,
    offer: { enabled: Boolean(o.enabled), text: clean(o.text, 160), cta: clean(o.cta, 40) },
    hero: { eyebrow: clean(h.eyebrow, 100), title: clean(h.title, 120), highlight: clean(h.highlight, 120), subtitle: cleanMultiline(h.subtitle, 400) },
    stats: (Array.isArray(src.stats) ? src.stats : []).slice(0, 4).map((s) => ({
      value: clean(s && s.value, 10).replace(/[^0-9.]/g, '') || '0', suffix: clean(s && s.suffix, 10), label: clean(s && s.label, 60),
    })),
    contact: {
      phone: clean(ct.phone, 40), whatsapp: clean(ct.whatsapp, 20).replace(/\D/g, ''), email: clean(ct.email, 160),
      instagram: clean(ct.instagram, 60).replace(/^@/, ''), linkedin: clean(ct.linkedin, 200),
    },
  });
}

function cleanSettings(s) {
  const src = s && typeof s === 'object' ? s : {};
  const bz = src.business || {}, p = src.payment || {}, iv = src.invoice || {}, bk = src.booking || {};
  const time = (v, d) => (/^\d{2}:\d{2}$/.test(v) ? v : d);
  return deepMerge(DEFAULT_SETTINGS, {
    business: { name: clean(bz.name, 120) || DEFAULT_SETTINGS.business.name, email: clean(bz.email, 160), phone: clean(bz.phone, 40), address: cleanMultiline(bz.address, 400), gstin: clean(bz.gstin, 20).toUpperCase(), state: clean(bz.state, 60), website: clean(bz.website, 200) },
    payment: {
      upi: clean(p.upi, 80).replace(/\s/g, ''), payee: clean(p.payee, 120), bankName: clean(p.bankName, 120), accountName: clean(p.accountName, 120),
      accountNo: clean(p.accountNo, 34).replace(/\s/g, ''), ifsc: clean(p.ifsc, 15).toUpperCase(), note: cleanMultiline(p.note, 300),
    },
    invoice: { prefix: clean(iv.prefix, 8).replace(/[^A-Za-z0-9]/g, '') || 'AM', taxLabel: clean(iv.taxLabel, 20) || 'GST', taxRate: iv.taxRate == null || iv.taxRate === '' ? 18 : num(iv.taxRate, 0, 50), terms: iv.terms == null ? DEFAULT_SETTINGS.invoice.terms : cleanMultiline(iv.terms, 600), sac: clean(iv.sac, 10).replace(/\D/g, '') || '998361' },
    mail: Object.fromEntries([...Object.keys(DEFAULT_SETTINGS.mail).filter((k) => k !== 'notifyEmail').map((k) => [k, (src.mail || {})[k] !== false]), ['notifyEmail', clean((src.mail || {}).notifyEmail, 160)]]),
    booking: {
      enabled: Boolean(bk.enabled),
      days: (Array.isArray(bk.days) ? bk.days : []).map(Number).filter((d) => d >= 0 && d <= 6),
      start: time(bk.start, '10:00'), end: time(bk.end, '19:00'),
      slot: [15, 20, 30, 45, 60].includes(Number(bk.slot)) ? Number(bk.slot) : 30,
      leadHours: bk.leadHours == null || bk.leadHours === '' ? 3 : Math.round(num(bk.leadHours, 0, 168)),
      maxDays: bk.maxDays == null || bk.maxDays === '' ? 30 : Math.round(num(bk.maxDays, 1, 90)),
      blocked: (Array.isArray(bk.blocked) ? bk.blocked : []).map((d) => clean(d, 10)).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(0, 200),
    },
  });
}

function calcInvoice(inv) {
  const items = (Array.isArray(inv.items) ? inv.items : []).slice(0, 50).map((it) => ({
    desc: cleanMultiline(it && it.desc, 300), qty: num(it && it.qty, 0, 1e6), rate: Math.round(num(it && it.rate, 0, 1e10) * 100) / 100, sac: clean(it && it.sac, 10).replace(/\D/g, ''),
  })).filter((it) => it.desc);
  const subtotal = items.reduce((s, it) => s + it.qty * it.rate, 0);
  const discount = Math.min(subtotal, num(inv.discount, 0, 1e10));
  const taxRate = num(inv.taxRate, 0, 50);
  const tax = Math.round((subtotal - discount) * taxRate) / 100;
  const total = Math.round((subtotal - discount + tax) * 100) / 100;
  return { items, subtotal: Math.round(subtotal * 100) / 100, discount, taxRate, tax, total };
}
// Indian GST: same state as the seller → CGST + SGST (half each); other state or abroad → IGST
function gstSplit(inv, sellerState, client) {
  const norm = (s) => String(s || '').trim().toLowerCase();
  const india = !client.countryCode || client.countryCode === 'IN' || /india/i.test(client.country || '');
  const pos = india ? (client.state || '') : `${client.country || 'Outside India'} (export)`;
  const intra = india && sellerState && client.state && norm(sellerState) === norm(client.state);
  const half = Math.round((inv.tax / 2) * 100) / 100;
  return { placeOfSupply: pos, gst: intra ? { cgst: half, sgst: Math.round((inv.tax - half) * 100) / 100, igst: 0 } : { cgst: 0, sgst: 0, igst: inv.tax } };
}
function finYear(d = new Date()) { const y = d.getFullYear(), m = d.getMonth(); const s = m >= 3 ? y : y - 1; return `${s}-${String((s + 1) % 100).padStart(2, '0')}`; }
async function assignTaxNo(inv, settings) {
  if (inv.taxNo) return;
  const fy = finYear(); const seq = await redis(['INCR', `taxinv:seq:${fy}`]);
  inv.taxNo = `${settings.invoice.prefix}/${fy}/${String(seq).padStart(4, '0')}`; inv.taxDate = new Date().toISOString().slice(0, 10);
}

function cleanProject(p, old) {
  const src = p && typeof p === 'object' ? p : {};
  return {
    ...(old || {}),
    title: clean(src.title, 140), service: clean(src.service, 100),
    status: PROJECT_STATUSES.includes(src.status) ? src.status : 'planning',
    progress: Math.round(num(src.progress, 0, 100)),
    startDate: clean(src.startDate, 10), endDate: clean(src.endDate, 10),
    description: cleanMultiline(src.description, 3000),
    liveUrl: /^https?:\/\//.test(src.liveUrl || '') ? clean(src.liveUrl, 300) : '',
    deliverables: (Array.isArray(src.deliverables) ? src.deliverables : []).slice(0, 50).map((d) => ({ text: clean(d && d.text, 200), done: Boolean(d && d.done) })).filter((d) => d.text),
    updates: (Array.isArray(src.updates) ? src.updates : []).slice(0, 100).map((u) => ({ text: cleanMultiline(u && u.text, 1000), at: num(u && u.at, 0, 1e14) || Date.now() })).filter((u) => u.text),
    campaigns: (Array.isArray(src.campaigns) ? src.campaigns : []).slice(0, 50).map((c) => ({
      id: clean(c && c.id, 30) || id(), name: clean(c && c.name, 120), platform: clean(c && c.platform, 40),
      status: ['active', 'paused', 'ended', 'learning'].includes(c && c.status) ? c.status : 'active',
      budget: num(c && c.budget), spend: num(c && c.spend), impressions: Math.round(num(c && c.impressions)), clicks: Math.round(num(c && c.clicks)),
      leads: Math.round(num(c && c.leads)), conversions: Math.round(num(c && c.conversions)), revenue: num(c && c.revenue),
      updatedAt: num(c && c.updatedAt, 0, 1e14) || Date.now(),
    })).filter((c) => c.name),
    showAds: Boolean(src.showAds), visible: src.visible !== false,
    adminNotes: cleanMultiline(src.adminNotes, 2000),
  };
}

const INCOME_CATS = ['Client payment', 'Advance', 'Retainer', 'Ad budget received', 'Other income'];
const EXPENSE_CATS = ['Ad spend', 'Salaries', 'Freelancers', 'Software & tools', 'Rent', 'Internet & phone', 'Equipment', 'Travel', 'Marketing', 'Taxes & GST', 'Bank charges', 'Office', 'Other expense'];
function cleanLedger(e) {
  const src = e && typeof e === 'object' ? e : {};
  const type = src.type === 'expense' ? 'expense' : 'income';
  let category = clean(src.category, 60);
  // an expense can never sit in an income category (and the other way round)
  if (type === 'expense' && INCOME_CATS.includes(category)) category = 'Other expense';
  if (type === 'income' && EXPENSE_CATS.includes(category)) category = 'Other income';
  return {
    date: /^\d{4}-\d{2}-\d{2}$/.test(src.date) ? src.date : new Date().toISOString().slice(0, 10),
    type,
    category: category || (type === 'expense' ? 'Other expense' : 'Other income'), amount: Math.round(num(src.amount, 0, 1e11) * 100) / 100,
    mode: PAY_MODES.includes(src.mode) ? src.mode : 'UPI', party: clean(src.party, 120), note: cleanMultiline(src.note, 500),
    ref: clean(src.ref, 80), gst: Math.round(num(src.gst, 0, 1e10) * 100) / 100,
  };
}

async function ledgerFromInvoice(inv) {
  const exists = await listRec('ledger', (e) => e.invoiceId === inv.id);
  if (exists.length) return;
  await putRec('ledger', {
    id: id(), date: new Date(inv.paidAt || Date.now()).toISOString().slice(0, 10), type: 'income', category: 'Client payment',
    amount: inv.total, mode: PAY_MODES.includes(inv.paidVia) ? inv.paidVia : 'UPI', party: inv.clientName, note: `Invoice ${inv.number}`,
    ref: inv.paidRef || '', gst: inv.tax || 0, invoiceId: inv.id, createdAt: Date.now(),
  });
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
  if (!sameOrigin(req)) return send(res, 403, { error: 'Forbidden' });
  const b = readBody(req);
  const action = String(b.action || '');

  if (action === 'login') {
    if (!process.env.ADMIN_PASSWORD) return send(res, 503, { error: 'ADMIN_PASSWORD is not set in your hosting settings (Vercel or Cloudflare)' });
    if (dbConfigured() && (await rateLimited(req, 'admin-login', 10, 900).catch(() => false))) return send(res, 429, { error: 'Too many attempts. Wait 15 minutes.' });
    if (!(await adminPasswordOk(b.password))) {
      await new Promise((r) => setTimeout(r, 800));
      return send(res, 401, { error: 'Wrong password' });
    }
    return send(res, 200, { token: createToken(), dbConfigured: dbConfigured() });
  }

  if (!isAdmin(req)) return send(res, 401, { error: 'Not logged in' });
  if (action === 'status') return send(res, 200, { dbConfigured: dbConfigured() });
  if (!dbConfigured()) return send(res, 503, { error: 'Database not connected. Add Upstash Redis in Vercel → Storage.' });

  try {
    const rid = clean(b.id, 40);
    switch (action) {
      case 'admin.password': {
        if (await rateLimited(req, 'admin-pw', 5, 900)) return send(res, 429, { error: 'Too many attempts. Wait 15 minutes.' });
        if (!(await adminPasswordOk(b.current))) return send(res, 400, { error: 'Current password is wrong' });
        const nx = typeof b.next === 'string' ? b.next : '';
        if (nx.length < 12 || nx.length > 128) return send(res, 400, { error: 'New password needs at least 12 characters' });
        if (!/[A-Za-z]/.test(nx) || !/\d/.test(nx)) return send(res, 400, { error: 'Use letters and numbers in the new password' });
        if (nx === b.current) return send(res, 400, { error: 'New password must be different' });
        await setAdminPassword(nx);
        return send(res, 200, { ok: true });
      }
      // ---------- badges ----------
      case 'badges': {
        const hashes = ['leads', 'meetings', 'requests', 'invoices', 'reviews', 'chatmeta', 'quotes'];
        const [leads, meetings, requests, invoices, reviews, chats, quotes] =
          (await redisPipeline(hashes.map((hash) => ['HVALS', hash]))).map((rows) => (rows || []).map(JSON.parse));
        return send(res, 200, {
          leads: leads.filter((l) => l.status === 'new').length,
          meetings: meetings.filter((m) => m.status === 'pending').length,
          requests: requests.filter((r) => r.status === 'new').length,
          invoices: invoices.filter((i) => i.status === 'verifying').length,
          reviews: reviews.filter((r) => !r.approved).length,
          chats: chats.reduce((sum, chat) => sum + (chat.unreadAdmin || 0), 0),
          quotes: quotes.filter((q) => q.status === 'accepted' && !q.invoiceId).length,
        });
      }
      case 'overview': {
        const [meetings, invoices, ledger, clientCount] = await redisPipeline([
          ['HVALS', 'meetings'], ['HVALS', 'invoices'], ['HVALS', 'ledger'], ['HLEN', 'users'],
        ]);
        const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
        const month = today.slice(0, 7);
        const totals = (ledger || []).map(JSON.parse).reduce((sum, entry) => {
          if (String(entry.date || '').startsWith(month) && (entry.type === 'income' || entry.type === 'expense')) {
            sum[entry.type] += Number(entry.amount) || 0;
          }
          return sum;
        }, { income: 0, expense: 0 });
        const due = (invoices || []).map(JSON.parse)
          .filter((invoice) => ['due', 'verifying'].includes(invoice.status))
          .reduce((sum, invoice) => sum + (Number(invoice.total) || 0), 0);
        const upcoming = (meetings || []).map(JSON.parse)
          .filter((meeting) => ['pending', 'confirmed'].includes(meeting.status) && meeting.date >= today)
          .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).slice(0, 6);
        return send(res, 200, { ...totals, due, clientCount, upcoming });
      }

      // ---------- leads ----------
      case 'leads.list': return send(res, 200, { leads: await listRec('leads') });
      case 'lead.update': {
        const patch = {};
        if (b.status !== undefined) { if (!LEAD_STATUSES.includes(b.status)) return send(res, 400, { error: 'Bad status' }); patch.status = b.status; }
        if (b.notes !== undefined) patch.notes = cleanMultiline(b.notes, 2000);
        const lead = await updateRec('leads', rid, patch);
        return lead ? send(res, 200, { lead }) : send(res, 404, { error: 'Lead not found' });
      }
      case 'lead.delete': await delRec('leads', rid); return send(res, 200, { ok: true });

      // ---------- reviews ----------
      case 'reviews.list': return send(res, 200, { reviews: await listRec('reviews') });
      case 'review.update': {
        const r = await updateRec('reviews', rid, { approved: Boolean(b.approved) });
        return r ? send(res, 200, { review: r }) : send(res, 404, { error: 'Review not found' });
      }
      case 'review.delete': await delRec('reviews', rid); return send(res, 200, { ok: true });

      // ---------- site content & settings ----------
      case 'content.get': return send(res, 200, { content: await getContent({ original: true }), palettes: PALETTES });
      case 'theme.save': {
        if (!isSiteTheme(b.theme)) return send(res, 400, { error: 'Choose a valid website theme' });
        await redis(['SET', 'site:theme', b.theme]);
        return send(res, 200, { theme: b.theme });
      }
      case 'apk.save': {
        if (typeof b.url !== 'string') return send(res, 400, { error: 'Enter a direct HTTPS download link.' });
        const url = cleanApkUrl(b.url);
        if (b.url.trim() && !url) return send(res, 400, { error: 'Enter a direct HTTPS download link.' });
        await redis(['SET', 'site:apk-url', url]);
        return send(res, 200, { url });
      }
      case 'content.save': {
        const submitted = b.content && typeof b.content === 'object' ? b.content : {};
        if (submitted.theme !== undefined && !isSiteTheme(submitted.theme)) {
          return send(res, 400, { error: 'Choose a valid website theme' });
        }
        const theme = submitted.theme ?? (await getContent()).theme;
        const content = cleanContent({ ...submitted, theme });
        await redis(['SET', 'site:content', JSON.stringify(content)]);
        return send(res, 200, { content });
      }
      case 'settings.get': return send(res, 200, { settings: await getSettings({ original: true }) });
      case 'mail.titan.connect': {
        if (b.email !== BUSINESS_MAILBOX || typeof b.password !== 'string' || !b.password.trim() ||
            b.password.length > 512 || /[\r\n\0]/.test(b.password)) {
          return send(res, 400, { error: 'Enter the Titan mailbox address and its email password.' });
        }
        if (await rateLimited(req, 'titan-setup', 5, 900, BUSINESS_MAILBOX)) {
          return send(res, 429, { error: 'Please wait 15 minutes before another connection test.' });
        }
        try {
          await titan.connect(b.password);
          return send(res, 200, { connected: true });
        } catch {
          return send(res, 502, { error: 'Could not complete Titan setup. Check your mailbox password, app password and SMTP access, then retry. The previous configuration was kept.' });
        }
      }
      case 'mail.titan.disconnect': {
        if (await redis(['GET',MAILBOX_KEY]) === BUSINESS_MAILBOX) {
          return send(res, 409, { error: 'Restore previous addresses before disconnecting Titan.' });
        }
        await titan.disconnect();
        return send(res, 200, { connected: false });
      }
      case 'mail.business': {
        if (typeof b.enabled !== 'boolean' || (b.enabled && b.confirmed !== true)) {
          return send(res, 400, { error: 'Confirm that you received mail at the business address first.' });
        }
        if (b.enabled && !(await titan.read()) && !process.env.RESEND_API_KEY) {
          return send(res, 400, {error: 'Connect Titan and check the test email first.'});
        }
        await redis(['SET', MAILBOX_KEY, b.enabled ? BUSINESS_MAILBOX : '']);
        return send(res, 200, { activeMailbox: b.enabled ? BUSINESS_MAILBOX : '' });
      }
      case 'settings.save': {
        const settings = cleanSettings(b.settings);
        await redis(['SET', 'site:settings', JSON.stringify(settings)]);
        return send(res, 200, { settings });
      }

      // ---------- clients ----------
      case 'clients.list': {
        const [users, projects, invoices] = await Promise.all([listRec('users'), listRec('projects'), listRec('invoices')]);
        return send(res, 200, {
          clients: users.map((u) => ({
            ...publicUser(u),
            projects: projects.filter((p) => p.userId === u.id).length,
            due: invoices.filter((i) => i.userId === u.id && (i.status === 'due' || i.status === 'verifying')).reduce((s, i) => s + i.total, 0),
            paid: invoices.filter((i) => i.userId === u.id && i.status === 'paid').reduce((s, i) => s + i.total, 0),
          })),
        });
      }
      case 'client.get': {
        const u = await getRec('users', rid); if (!u) return send(res, 404, { error: 'Client not found' });
        const own = (x) => x.userId === u.id;
        const [projects, invoices, meetings, requests] = await Promise.all([listRec('projects', own), listRec('invoices', own), listRec('meetings', (m) => own(m) || m.email === u.email), listRec('requests', own)]);
        return send(res, 200, { client: publicUser(u), projects, invoices, meetings, requests });
      }
      case 'client.create': {
        const email = clean(b.email, 160).toLowerCase();
        if (!EMAIL_RE.test(email)) return send(res, 400, { error: 'Valid email required' });
        const temp = crypto.randomBytes(6).toString('base64url');
        const uid = id();
        if (!(await redis(['HSETNX', 'useremail', email, uid]))) return send(res, 409, { error: 'A client with this email already exists' });
        const u = { id: uid, email, passHash: hashPassword(temp), name: clean(b.name, 100) || email, phone: clean(b.phone, 30), age: null, gender: '', city: clean(b.city, 80), country: clean(b.country, 80) || 'India', occupation: '', business: clean(b.business, 160), industry: '', turnover: '', website: '', status: 'active', notes: '', createdAt: Date.now(), createdBy: 'admin' };
        await putRec('users', u);
        return send(res, 200, { client: publicUser(u), tempPassword: temp });
      }
      case 'client.update': {
        const patch = {};
        if (b.status !== undefined) patch.status = b.status === 'suspended' ? 'suspended' : 'active';
        if (b.notes !== undefined) patch.notes = cleanMultiline(b.notes, 3000);
        const u = await updateRec('users', rid, patch);
        return u ? send(res, 200, { client: publicUser(u) }) : send(res, 404, { error: 'Client not found' });
      }
      case 'client.resetPassword': {
        const temp = crypto.randomBytes(6).toString('base64url');
        const u = await updateRec('users', rid, { passHash: hashPassword(temp) });
        return u ? send(res, 200, { tempPassword: temp }) : send(res, 404, { error: 'Client not found' });
      }
      case 'client.delete': {
        const u = await getRec('users', rid); if (!u) return send(res, 404, { error: 'Client not found' });
        await redis(['HDEL', 'useremail', u.email]); await delRec('users', u.id);
        await redis(['DEL', `chat:${u.id}`]); await redis(['HDEL', 'chatmeta', u.id]);
        return send(res, 200, { ok: true });
      }

      // ---------- meetings ----------
      case 'meetings.list': return send(res, 200, { meetings: await listRec('meetings') });
      case 'meeting.update': {
        const m = await getRec('meetings', rid); if (!m) return send(res, 404, { error: 'Meeting not found' });
        if (b.status !== undefined) { if (!MEETING_STATUSES.includes(b.status)) return send(res, 400, { error: 'Bad status' }); m.status = b.status; }
        if (b.meetLink !== undefined) {
          const link = clean(b.meetLink, 300);
          if (link && !/^https:\/\//.test(link)) return send(res, 400, { error: 'Meeting link must start with https://' });
          m.meetLink = link;
        }
        if (b.adminNote !== undefined) m.adminNote = cleanMultiline(b.adminNote, 1000);
        if (b.date && b.time && /^\d{4}-\d{2}-\d{2}$/.test(b.date) && /^\d{2}:\d{2}$/.test(b.time) && (b.date !== m.date || b.time !== m.time)) {
          await redis(['DEL', `mlock:${m.date}:${m.time}`]);
          m.date = b.date; m.time = b.time;
          await redis(['SET', `mlock:${m.date}:${m.time}`, m.id, 'EX', String(60 * 60 * 24 * 90)]);
        }
        if (m.status === 'cancelled') await redis(['DEL', `mlock:${m.date}:${m.time}`]);
        m.updatedAt = Date.now();
        const confirmedNow = m.status === 'confirmed' && m.meetLink && (m.mailedLink !== m.meetLink || m.mailedAt !== m.date + m.time);
        if (confirmedNow) { m.mailedLink = m.meetLink; m.mailedAt = m.date + m.time; }
        await putRec('meetings', m);
        if (confirmedNow) await sendMail('meeting', m.email, m);
        return send(res, 200, { meeting: m });
      }
      case 'meeting.delete': {
        const m = await getRec('meetings', rid);
        if (m) { await redis(['DEL', `mlock:${m.date}:${m.time}`]); await delRec('meetings', rid); }
        return send(res, 200, { ok: true });
      }

      // ---------- service requests ----------
      case 'requests.list': return send(res, 200, { requests: await listRec('requests') });
      case 'request.update': {
        const patch = {};
        if (b.status !== undefined) { if (!REQUEST_STATUSES.includes(b.status)) return send(res, 400, { error: 'Bad status' }); patch.status = b.status; }
        if (b.adminNote !== undefined) patch.adminNote = cleanMultiline(b.adminNote, 2000);
        const r = await updateRec('requests', rid, patch);
        return r ? send(res, 200, { request: r }) : send(res, 404, { error: 'Request not found' });
      }
      case 'request.delete': await delRec('requests', rid); return send(res, 200, { ok: true });

      // ---------- invoices / payment requests ----------
      case 'invoices.list': return send(res, 200, { invoices: await listRec('invoices') });
      case 'invoice.save': {
        const src = b.invoice || {};
        const u = await getRec('users', clean(src.userId, 40));
        if (!u) return send(res, 400, { error: 'Choose a client' });
        const settings = await getSettings();
        const old = src.id ? await getRec('invoices', clean(src.id, 40)) : null;
        const totals = calcInvoice({ ...src, taxRate: src.taxRate ?? settings.invoice.taxRate });
        if (!totals.items.length) return send(res, 400, { error: 'Add at least one item' });
        let number = old && old.number;
        if (!number) {
          const seq = await redis(['INCR', 'invoice:seq']);
          number = `${settings.invoice.prefix}-${new Date().getFullYear()}-${String(seq).padStart(4, '0')}`;
        }
        const status = INVOICE_STATUSES.includes(src.status) ? src.status : 'due';
        const inv = {
          ...(old || {}), id: old ? old.id : id(), number, userId: u.id,
          clientName: u.name, clientEmail: u.email, clientPhone: u.phone, clientBusiness: u.business, clientGstin: clean(src.clientGstin, 20).toUpperCase() || (old && old.clientGstin) || '',
          clientAddress: [u.address1, u.address2, u.city, [u.state, u.postal].filter(Boolean).join(' '), u.country].filter(Boolean).join(', '),
          title: clean(src.title, 140) || 'Services', ...totals, taxLabel: settings.invoice.taxLabel, currency: 'INR',
          issueDate: /^\d{4}-\d{2}-\d{2}$/.test(src.issueDate) ? src.issueDate : new Date().toISOString().slice(0, 10),
          dueDate: /^\d{4}-\d{2}-\d{2}$/.test(src.dueDate) ? src.dueDate : '',
          notes: cleanMultiline(src.notes, 1000), terms: cleanMultiline(src.terms ?? settings.invoice.terms, 800),
          internalNote: cleanMultiline(src.internalNote, 1000), status,
          seller: settings.business, createdAt: old ? old.createdAt : Date.now(), updatedAt: Date.now(),
        };
        inv.items = inv.items.map((it) => ({ ...it, sac: it.sac || settings.invoice.sac || '' }));
        Object.assign(inv, gstSplit(inv, settings.business.state, u));
        if (status === 'paid' && !inv.paidAt) { inv.paidAt = Date.now(); inv.paidVia = inv.paidVia || 'UPI'; }
        const becameDue = status === 'due' && (!old || old.status === 'draft');
        const becamePaid = status === 'paid' && (!old || old.status !== 'paid');
        if (becamePaid) await assignTaxNo(inv, settings);
        await putRec('invoices', inv);
        if (src.fromQuote) { const fq = await getRec('quotes', clean(src.fromQuote, 40)); if (fq) { fq.invoiceId = inv.id; fq.updatedAt = Date.now(); await putRec('quotes', fq); } }
        if (inv.status === 'paid') await ledgerFromInvoice(inv);
        const mail = becamePaid ? await sendMail('taxInvoice', inv.clientEmail, inv) : becameDue || b.resend ? await sendMail('paymentRequest', inv.clientEmail, inv) : null;
        return send(res, 200, { invoice: inv, mail });
      }
      case 'invoice.status': {
        const inv = await getRec('invoices', rid); if (!inv) return send(res, 404, { error: 'Invoice not found' });
        if (!INVOICE_STATUSES.includes(b.status)) return send(res, 400, { error: 'Bad status' });
        inv.status = b.status; inv.updatedAt = Date.now();
        if (b.status === 'paid') {
          inv.paidAt = Date.now(); inv.paidVia = PAY_MODES.includes(b.paidVia) ? b.paidVia : (inv.claim && inv.claim.method) || 'UPI';
          inv.paidRef = clean(b.paidRef, 80) || (inv.claim && inv.claim.ref) || '';
        }
        const rejected = b.status === 'due' && inv.claim;
        if (rejected) inv.claimRejected = { ...inv.claim, at: Date.now() };
        const settings = await getSettings();
        if (b.status === 'paid') await assignTaxNo(inv, settings);
        await putRec('invoices', inv);
        if (inv.status === 'paid') await ledgerFromInvoice(inv);
        const mail = b.status === 'paid' ? await sendMail('taxInvoice', inv.clientEmail, inv) : rejected ? await sendMail('claimRejected', inv.clientEmail, inv) : null;
        return send(res, 200, { invoice: inv, mail });
      }
      // ---------- quotations ----------
      case 'quotes.list': { const list = await listRec('quotes'); list.forEach((q) => { if (expired(q)) q.status = 'expired'; }); return send(res, 200, { quotes: list }); }
      case 'quote.save': {
        const src = b.quote || {};
        const settings = await getSettings();
        const old = src.id ? await getRec('quotes', clean(src.id, 40)) : null;
        const u = src.userId ? await getRec('users', clean(src.userId, 40)) : null;
        const to = u ? { userId: u.id, clientName: u.name, clientEmail: u.email, clientPhone: u.phone, clientBusiness: u.business, clientAddress: [u.address1, u.city, u.state, u.country].filter(Boolean).join(', ') }
          : { userId: null, clientName: clean(src.clientName, 120), clientEmail: clean(src.clientEmail, 160).toLowerCase(), clientPhone: clean(src.clientPhone, 40), clientBusiness: clean(src.clientBusiness, 160), clientAddress: clean(src.clientAddress, 300), leadId: clean(src.leadId, 40) };
        if (!to.clientName) return send(res, 400, { error: 'Choose a client or enter the prospect’s name' });
        if (!u && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(to.clientEmail)) return send(res, 400, { error: 'Enter the prospect’s email so the quotation can be sent' });
        const totals = calcQuote(src, { sac: settings.invoice.sac, taxRate: settings.invoice.taxRate });
        if (!totals.fees.length) return send(res, 400, { error: 'Add at least one fee line' });
        let number = old && old.number;
        if (!number) { const seq = await redis(['INCR', 'quote:seq']); number = `Q-${new Date().getFullYear()}-${String(seq).padStart(4, '0')}`; }
        const q = { ...(old || {}), ...to, ...totals, ...cleanQuoteText(src), id: old ? old.id : id(), number, token: (old && old.token) || newToken(),
          internalNote: cleanMultiline(src.internalNote, 1000), seller: settings.business, status: old ? old.status : 'draft', createdAt: old ? old.createdAt : Date.now(), updatedAt: Date.now() };
        if (old && ['accepted', 'declined'].includes(old.status) && b.send) { q.status = 'sent'; q.response = null; }
        let mail = null;
        if (b.send) { if (q.status === 'draft' || q.status === 'expired') q.status = 'sent'; q.sentAt = Date.now(); }
        await putRec('quotes', q);
        if (b.send) mail = await sendMail('quote', q.clientEmail, { ...q, link: q.userId ? `https://ashtavakramedia.agency/quote?id=${q.id}` : `https://ashtavakramedia.agency/quote?id=${q.id}&t=${q.token}` });
        return send(res, 200, { quote: q, mail });
      }
      case 'quote.delete': await delRec('quotes', rid); return send(res, 200, { ok: true });
      case 'quote.status': { const q = await getRec('quotes', rid); if (!q) return send(res, 404, { error: 'Quotation not found' }); if (!QUOTE_STATUSES.includes(b.status)) return send(res, 400, { error: 'Bad status' }); q.status = b.status; q.updatedAt = Date.now(); await putRec('quotes', q); return send(res, 200, { quote: q }); }
      case 'invoice.email': {
        const inv = await getRec('invoices', rid); if (!inv) return send(res, 404, { error: 'Invoice not found' });
        const r = await sendMail(inv.status === 'paid' ? 'taxInvoice' : 'paymentRequest', inv.clientEmail, inv);
        return send(res, 200, { mail: r });
      }
      case 'project.report': {
        const p = await getRec('projects', rid); if (!p) return send(res, 404, { error: 'Project not found' });
        const u = await getRec('users', p.userId); if (!u) return send(res, 404, { error: 'Client not found' });
        return send(res, 200, { mail: await sendMail('progress', u.email, p, { name: u.name }) });
      }
      case 'mail.status': {
        const log = ((await redis(['LRANGE', 'mail:log', '0', '49'])) || []).map((x) => JSON.parse(x));
        const settings = await getSettings();
        const titanSaved = Boolean(await titan.read());
        const titanActive = Boolean(settings.activeMailbox && titanSaved);
        return send(res, 200, { titanSaved, titanActive, ready: titanActive || mailReady(settings), from: mailFrom(settings) || '', log });
      }
      case 'mail.test': {
        const to = clean(b.to, 160); return send(res, 200, { mail: await sendMail('custom', to, { subject: 'Test email from your Ashtavakra admin', text: 'If you can read this, invoice and report emails are working. 🎉' }) });
      }
      case 'mail.custom': {
        const u = await getRec('users', rid); if (!u) return send(res, 404, { error: 'Client not found' });
        const subject = clean(b.subject, 160), text = cleanMultiline(b.text, 5000); if (!subject || !text) return send(res, 400, { error: 'Subject and message are required' });
        return send(res, 200, { mail: await sendMail('custom', u.email, { subject, text, cta: 'Open your dashboard', ctaUrl: 'https://ashtavakramedia.agency/dashboard' }) });
      }
      case 'invoice.delete': await delRec('invoices', rid); return send(res, 200, { ok: true });

      // ---------- projects & ads ----------
      case 'projects.list': return send(res, 200, { projects: await listRec('projects') });
      case 'project.save': {
        const src = b.project || {};
        const u = await getRec('users', clean(src.userId, 40)); if (!u) return send(res, 400, { error: 'Choose a client' });
        const old = src.id ? await getRec('projects', clean(src.id, 40)) : null;
        const p = cleanProject(src, old);
        if (!p.title) return send(res, 400, { error: 'Project title is required' });
        Object.assign(p, { id: old ? old.id : id(), userId: u.id, clientName: u.name, createdAt: old ? old.createdAt : Date.now(), updatedAt: Date.now() });
        await putRec('projects', p);
        const newUpdate = p.visible && (p.updates || []).length > ((old && old.updates) || []).length;
        const mail = newUpdate && b.notify !== false ? await sendMail('progress', u.email, p, { name: u.name }) : null;
        return send(res, 200, { project: p, mail });
      }
      case 'project.delete': await delRec('projects', rid); return send(res, 200, { ok: true });

      // ---------- live support ----------
      case 'att.upload': { const uid = clean(b.userId, 40); if (!uid) return send(res, 400, { error: 'Pick a conversation' }); try { return send(res, 200, await uploadChunk(uid, b)); } catch (e) { return send(res, e.status || 500, { error: e.message }); } }
      case 'att.get': { try { return send(res, 200, await readAtt(String(b.attId || ''), null)); } catch (e) { return send(res, e.status || 500, { error: e.message }); } }
      case 'chat.delete': { const uid = clean(b.userId, 40); await redis(['DEL', `chat:${uid}`]); await redis(['HDEL', 'chatmeta', uid]); return send(res, 200, { ok: true }); }
      case 'client.contact': {
        const u = await getRec('users', rid); if (!u) return send(res, 404, { error: 'Client not found' });
        u.contactApproved = !!b.approved; u.contactApprovedAt = u.contactApproved ? Date.now() : null; await putRec('users', u);
        return send(res, 200, { ok: true, contactApproved: u.contactApproved });
      }
      case 'chats.list': {
        const all = (await redis(['HGETALL', 'chatmeta'])) || [];
        const threads = [];
        for (let i = 0; i < all.length; i += 2) threads.push({ userId: all[i], ...JSON.parse(all[i + 1]) });
        threads.sort((a, b2) => (b2.lastAt || 0) - (a.lastAt || 0));
        return send(res, 200, { threads });
      }
      case 'chat.get': {
        const uid = clean(b.userId, 40);
        const after = Math.max(0, Math.floor(num(b.after, 0, 1e9)));
        const raw = (await redis(['LRANGE', `chat:${uid}`, String(after), '-1'])) || [];
        const metaRaw = await redis(['HGET', 'chatmeta', uid]);
        if (metaRaw) { const m = JSON.parse(metaRaw); if (m.unreadAdmin) { m.unreadAdmin = 0; await redis(['HSET', 'chatmeta', uid, JSON.stringify(m)]); } }
        return send(res, 200, { messages: raw.map((x) => JSON.parse(x)), next: after + raw.length });
      }
      case 'chat.send': {
        const uid = clean(b.userId, 40);
        let u = await getRec('users', uid);
        if (!u) { const gm = await redis(['HGET', 'chatmeta', uid]); if (!gm) return send(res, 404, { error: 'Chat not found' }); const g = JSON.parse(gm); u = { name: g.name, email: g.email, guest: true }; }
        const text = cleanMultiline(b.text, 2000);
        let att = null; if (b.attId) { try { att = await attFor(uid, b.attId); } catch (e) { return send(res, 400, { error: e.message }); } }
        if (!text && !att) return send(res, 400, { error: 'Message is empty' });
        const msg = { from: 'admin', text, at: Date.now() }; if (att) msg.att = att;
        await redis(['RPUSH', `chat:${uid}`, JSON.stringify(msg)]);
        await redis(['LTRIM', `chat:${uid}`, '-1000', '-1']);
        const metaRaw = await redis(['HGET', 'chatmeta', uid]);
        const meta = metaRaw ? JSON.parse(metaRaw) : { unreadAdmin: 0, unreadClient: 0 };
        Object.assign(meta, { name: u.name, email: u.email, guest: !!u.guest, lastText: (text || '📎 ' + att.name).slice(0, 120), lastAt: msg.at, lastFrom: 'admin', unreadClient: (meta.unreadClient || 0) + 1 });
        await redis(['HSET', 'chatmeta', uid, JSON.stringify(meta)]);
        return send(res, 200, { message: msg });
      }

      // ---------- accounts (hisab book) ----------
      case 'ledger.list': return send(res, 200, { entries: await listRec('ledger') });
      case 'ledger.save': {
        const src = b.entry || {};
        const old = src.id ? await getRec('ledger', clean(src.id, 40)) : null;
        const e = { ...(old || {}), ...cleanLedger(src), id: old ? old.id : id(), createdAt: old ? old.createdAt : Date.now(), updatedAt: Date.now() };
        if (!e.amount) return send(res, 400, { error: 'Enter an amount' });
        await putRec('ledger', e);
        return send(res, 200, { entry: e });
      }
      case 'ledger.delete': await delRec('ledger', rid); return send(res, 200, { ok: true });

      default:
        return send(res, 400, { error: 'Unknown action' });
    }
  } catch (e) {
    const hint = /WRONGPASS|NOAUTH|unauthorized/i.test(e.message) && isAdmin(req) ? ' — ' + dbDiag() : '';
    return send(res, 500, { error: 'Server error: ' + e.message + hint });
  }
};
