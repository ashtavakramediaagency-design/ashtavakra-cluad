// POST /api/feedback — saves a star rating + review. Admin approves before it shows publicly.
const { redis, dbConfigured, readBody, clean, cleanMultiline, id, rateLimited, send } = require('./_lib');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
  if (!dbConfigured()) return send(res, 503, { error: 'Storage not configured' });

  const b = readBody(req);
  if (b.website) return send(res, 200, { ok: true }); // honeypot

  const rating = Math.round(Number(b.rating));
  const review = {
    id: id(),
    name: clean(b.name, 80) || 'Anonymous',
    rating,
    message: cleanMultiline(b.message, 1000),
    approved: false,
    createdAt: Date.now(),
  };
  if (!(rating >= 1 && rating <= 5)) return send(res, 400, { error: 'Please choose a rating from 1 to 5' });

  try {
    if (await rateLimited(req, 'feedback', 3, 600)) return send(res, 429, { error: 'Too many requests, please try again later' });
    await redis(['HSET', 'reviews', review.id, JSON.stringify(review)]);
    return send(res, 200, { ok: true });
  } catch {
    return send(res, 500, { error: 'Could not save feedback' });
  }
};
