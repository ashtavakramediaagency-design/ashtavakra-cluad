// GET /api/content — public site content + approved reviews (used by the homepage).
const { getContent, redis, dbConfigured, send } = require('./_lib');

module.exports = async (req, res) => {
  if (req.method !== 'GET') return send(res, 405, { error: 'Method not allowed' });
  const content = await getContent();
  let reviews = [];
  if (dbConfigured()) {
    try {
      const all = (await redis(['HVALS', 'reviews'])) || [];
      reviews = all
        .map((r) => JSON.parse(r))
        .filter((r) => r.approved)
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 12)
        .map(({ name, rating, message, createdAt }) => ({ name, rating, message, createdAt }));
    } catch {
      reviews = [];
    }
  }
  res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=300');
  res.status(200).json({ ...content, reviews });
};
