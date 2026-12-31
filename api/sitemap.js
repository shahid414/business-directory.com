// Sitemap generator (Phase 4).
//   /api/sitemap            sitemap index (usa + pakistan)
//   /api/sitemap?country=us USA sitemap
//   /api/sitemap?country=pk Pakistan sitemap
// Only approved listings and location pages WITH listings are
// included, so empty city/category pages never get indexed.
// SITE_URL env var sets the production domain when configured.

function sbHeaders() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return { apikey: key, Authorization: 'Bearer ' + key };
}

function sbUrl(path) {
  return process.env.SUPABASE_URL.replace(/\/+$/, '') + '/rest/v1/' + path;
}

function siteUrl(req) {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/+$/, '');
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  return 'https://' + host;
}

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

module.exports = async (req, res) => {
  const q = req.query || {};
  const base = siteUrl(req);
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');

  if (!q.country && !q.static) {
    return res.status(200).send(
      '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      '  <sitemap><loc>' + base + '/api/sitemap?country=us</loc></sitemap>\n' +
      '  <sitemap><loc>' + base + '/api/sitemap?country=pk</loc></sitemap>\n' +
      '  <sitemap><loc>' + base + '/api/sitemap?static=1</loc></sitemap>\n' +
      '</sitemapindex>'
    );
  }

  if (q.static) {
    const pages = ['/', '/category', '/blog', '/about', '/contact', '/postal-codes', '/add'];
    const body = '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      pages.map((u) => '  <url><loc>' + esc(base + u) + '</loc></url>').join('\n') +
      '\n</urlset>';
    return res.status(200).send(body);
  }

  const codes = { us: 'usa', pk: 'pakistan' };
  const slug = codes[String(q.country).toLowerCase()];
  if (!slug) return res.status(400).send('Unknown country');

  const r = await fetch(
    sbUrl('countries?code=eq.' + q.country.toLowerCase() + '&select=id'),
    { headers: sbHeaders() }
  );
  if (!r.ok) return res.status(502).send('Database error');
  const countries = await r.json();
  if (!countries.length) return res.status(502).send('Database error');

  const br = await fetch(
    sbUrl('businesses?country_id=eq.' + countries[0].id +
      '&status=eq.approved&select=slug,city,updated_at&order=updated_at.desc&limit=5000'),
    { headers: sbHeaders() }
  );
  if (!br.ok) return res.status(502).send('Database error');
  const businesses = await br.json();

  const urls = new Set();
  urls.add(base + '/' + slug + '/');
  urls.add(base + '/free-business-directory-' + slug);
  for (const b of businesses) {
    if (b.slug) urls.add(base + '/' + b.slug);
  }

  const body = '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    Array.from(urls).map((u) => '  <url><loc>' + esc(u) + '</loc></url>').join('\n') +
    '\n</urlset>';
  return res.status(200).send(body);
};
