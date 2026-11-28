// POST /api/admin — every admin dashboard action goes through here.
// Body: { action: string, ...params }. All actions except "login" need a Bearer token.
const {
  redis, dbConfigured, getContent, mergeContent, createToken, checkPassword, isAdmin,
  readBody, clean, cleanMultiline, send,
} = require('./_lib');

const LEAD_STATUSES = ['new', 'contacted', 'in-progress', 'won', 'lost'];

async function list(hash) {
  const vals = (await redis(['HVALS', hash])) || [];
  return vals.map((v) => JSON.parse(v)).sort((a, b) => b.createdAt - a.createdAt);
}

async function update(hash, id, patch) {
  const raw = await redis(['HGET', hash, id]);
  if (!raw) return null;
  const item = { ...JSON.parse(raw), ...patch, updatedAt: Date.now() };
  await redis(['HSET', hash, id, JSON.stringify(item)]);
  return item;
}

function cleanContent(c) {
  const src = c && typeof c === 'object' ? c : {};
  const o = src.offer || {};
  const h = src.hero || {};
  const ct = src.contact || {};
  return mergeContent({
    offer: { enabled: Boolean(o.enabled), text: clean(o.text, 160), cta: clean(o.cta, 40) },
    hero: {
      eyebrow: clean(h.eyebrow, 100),
      title: clean(h.title, 120),
      highlight: clean(h.highlight, 120),
      subtitle: cleanMultiline(h.subtitle, 400),
    },
    stats: (Array.isArray(src.stats) ? src.stats : []).slice(0, 4).map((s) => ({
      value: clean(s && s.value, 10).replace(/[^0-9.]/g, '') || '0',
      suffix: clean(s && s.suffix, 10),
      label: clean(s && s.label, 60),
    })),
    contact: {
      phone: clean(ct.phone, 40),
      whatsapp: clean(ct.whatsapp, 20).replace(/\D/g, ''),
      email: clean(ct.email, 160),
      instagram: clean(ct.instagram, 60).replace(/^@/, ''),
      linkedin: clean(ct.linkedin, 200),
    },
  });
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
  const b = readBody(req);
  const action = String(b.action || '');

  if (action === 'login') {
    if (!process.env.ADMIN_PASSWORD) return send(res, 503, { error: 'ADMIN_PASSWORD is not set in Vercel' });
    if (!checkPassword(b.password)) {
      await new Promise((r) => setTimeout(r, 800)); // slow down guessing
      return send(res, 401, { error: 'Wrong password' });
    }
    return send(res, 200, { token: createToken(), dbConfigured: dbConfigured() });
  }

  if (!isAdmin(req)) return send(res, 401, { error: 'Not logged in' });
  if (action === 'status') return send(res, 200, { dbConfigured: dbConfigured() });
  if (!dbConfigured()) return send(res, 503, { error: 'Database not connected. Add Upstash Redis in Vercel → Storage.' });

  try {
    switch (action) {
      case 'leads.list':
        return send(res, 200, { leads: await list('leads') });
      case 'lead.update': {
        const patch = {};
        if (b.status !== undefined) {
          if (!LEAD_STATUSES.includes(b.status)) return send(res, 400, { error: 'Bad status' });
          patch.status = b.status;
        }
        if (b.notes !== undefined) patch.notes = cleanMultiline(b.notes, 2000);
        const lead = await update('leads', clean(b.id, 40), patch);
        return lead ? send(res, 200, { lead }) : send(res, 404, { error: 'Lead not found' });
      }
      case 'lead.delete':
        await redis(['HDEL', 'leads', clean(b.id, 40)]);
        return send(res, 200, { ok: true });

      case 'reviews.list':
        return send(res, 200, { reviews: await list('reviews') });
      case 'review.update': {
        const r = await update('reviews', clean(b.id, 40), { approved: Boolean(b.approved) });
        return r ? send(res, 200, { review: r }) : send(res, 404, { error: 'Review not found' });
      }
      case 'review.delete':
        await redis(['HDEL', 'reviews', clean(b.id, 40)]);
        return send(res, 200, { ok: true });

      case 'content.get':
        return send(res, 200, { content: await getContent() });
      case 'content.save': {
        const content = cleanContent(b.content);
        await redis(['SET', 'site:content', JSON.stringify(content)]);
        return send(res, 200, { content });
      }
      default:
        return send(res, 400, { error: 'Unknown action' });
    }
  } catch (e) {
    return send(res, 500, { error: 'Server error: ' + e.message });
  }
};
