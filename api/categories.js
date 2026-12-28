// Public categories endpoint (General Business Directory).
// GET /api/categories            all active categories, ordered
// Returns top-level categories with nested subcategories.

function sbHeaders() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return { apikey: key, Authorization: 'Bearer ' + key };
}

function sbUrl(path) {
  return process.env.SUPABASE_URL.replace(/\/+$/, '') + '/rest/v1/' + path;
}

module.exports = async (req, res) => {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const r = await fetch(
    sbUrl('categories?is_active=eq.true&select=id,name,slug,parent_id,sort_order,icon&order=sort_order.asc'),
    { headers: sbHeaders() }
  );
  if (!r.ok) return res.status(502).json({ error: 'Database error' });
  const rows = await r.json();
  const top = rows.filter((c) => !c.parent_id);
  const byParent = {};
  rows.filter((c) => c.parent_id).forEach((c) => {
    (byParent[c.parent_id] = byParent[c.parent_id] || []).push(c);
  });
  top.forEach((c) => { c.subcategories = byParent[c.id] || []; });
  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
  return res.status(200).json({ categories: top });
};
