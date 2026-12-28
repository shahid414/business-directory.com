// Business Directory API — /api/stats (admin only)
// Returns counts by status, by category, by city, and the 5 most recent submissions.

function isAdmin(req) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return false;
  const given = req.headers['x-admin-password'];
  return typeof given === 'string' && given.length > 0 && given === expected;
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  if (!isAdmin(req)) return res.status(401).json({ error: 'Admin password required' });
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return res.status(500).json({ error: 'Server is not configured yet' });
  }

  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const url =
    process.env.SUPABASE_URL.replace(/\/+$/, '') +
    '/rest/v1/businesses?select=*&order=created_at.desc&limit=1000';

  try {
    const r = await fetch(url, {
      headers: {
        apikey: key,
        Authorization: 'Bearer ' + key,
        'Content-Type': 'application/json',
      },
    });
    if (!r.ok) return res.status(502).json({ error: 'Database error' });
    const rows = await r.json();

    const stats = {
      total: rows.length,
      approved: 0,
      pending: 0,
      rejected: 0,
      featured: 0,
      byCategory: {},
      byCity: {},
      recent: rows.slice(0, 5),
    };

    for (const b of rows) {
      if (b.status === 'approved') stats.approved += 1;
      else if (b.status === 'pending') stats.pending += 1;
      else if (b.status === 'rejected') stats.rejected += 1;
      if (b.featured) stats.featured += 1;

      if (!stats.byCategory[b.category]) {
        stats.byCategory[b.category] = { category: b.category, live: 0, pending: 0, total: 0 };
      }
      stats.byCategory[b.category].total += 1;
      if (b.status === 'approved') stats.byCategory[b.category].live += 1;
      if (b.status === 'pending') stats.byCategory[b.category].pending += 1;

      const cityKey = b.city + (b.state ? ', ' + b.state : '');
      stats.byCity[cityKey] = (stats.byCity[cityKey] || 0) + 1;
    }

    stats.byCategory = Object.values(stats.byCategory).sort((a, b) => b.total - a.total);
    stats.topCities = Object.entries(stats.byCity)
      .map(([city, count]) => ({ city, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
    delete stats.byCity;

    return res.status(200).json({ stats });
  } catch (err) {
    return res.status(500).json({ error: 'Server error' });
  }
};
