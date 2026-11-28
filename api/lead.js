// POST /api/lead — saves a contact / project inquiry for the admin dashboard.
const { redis, dbConfigured, readBody, clean, cleanMultiline, id, rateLimited, send } = require('./_lib');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
  if (!dbConfigured()) return send(res, 503, { error: 'Storage not configured' });

  const b = readBody(req);
  if (b.website) return send(res, 200, { ok: true }); // honeypot: silently drop bots

  const lead = {
    id: id(),
    name: clean(b.name, 120),
    phone: clean(b.phone, 40),
    email: clean(b.email, 160),
    business: clean(b.business, 160),
    service: clean(b.service, 120),
    budget: clean(b.budget, 60),
    message: cleanMultiline(b.message, 2000),
    source: clean(b.source, 40) || 'website',
    status: 'new',
    notes: '',
    createdAt: Date.now(),
  };
  if (!lead.name || !lead.phone) return send(res, 400, { error: 'Name and phone are required' });

  try {
    if (await rateLimited(req, 'lead', 6, 600)) return send(res, 429, { error: 'Too many requests, please try again later' });
    await redis(['HSET', 'leads', lead.id, JSON.stringify(lead)]);
    return send(res, 200, { ok: true });
  } catch (e) {
    return send(res, 500, { error: 'Could not save inquiry' });
  }
};
