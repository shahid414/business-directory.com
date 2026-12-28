// Business Directory API — /api/locations (Phase 1 multi-country)
//   GET /api/locations                     countries list
//   GET /api/locations?country=pk          regions for a country
//   GET /api/locations?country=pk&parent=5 child regions (divisions/districts)
//   GET /api/locations?cities=1&country=us cities, optional &region_id=
// Public read-only. Writes go through admin endpoints with role checks.

function sbHeaders() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return {
    apikey: key,
    Authorization: 'Bearer ' + key,
    'Content-Type': 'application/json',
  };
}

function sbUrl(pathAndQuery) {
  return process.env.SUPABASE_URL.replace(/\/+$/, '') + '/rest/v1/' + pathAndQuery;
}

const COUNTRY_CODES = { us: 'us', usa: 'us', pk: 'pk', pakistan: 'pk' };

async function fetchRows(path) {
  const r = await fetch(sbUrl(path), { headers: sbHeaders() });
  if (!r.ok) return null;
  return r.json();
}

module.exports = async (req, res) => {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const q = req.query || {};

  if (!q.country) {
    const countries = await fetchRows(
      'countries?select=id,code,name,slug,currency,phone_code,postal_label,default_timezone&order=name.asc'
    );
    if (!countries) return res.status(502).json({ error: 'Database error' });
    return res.status(200).json({ countries });
  }

  const code = COUNTRY_CODES[String(q.country).toLowerCase()];
  if (!code) return res.status(400).json({ error: 'Unknown country. Use country=us or country=pk' });
  const found = await fetchRows('countries?code=eq.' + code + '&select=id,code,slug');
  if (!found || !found.length) return res.status(502).json({ error: 'Database error' });
  const country = found[0];

  if (q.cities) {
    let path = 'cities?country_id=eq.' + country.id +
      '&select=id,region_id,name,slug&order=name.asc';
    if (q.region_id && /^\d+$/.test(q.region_id)) {
      path += '&region_id=eq.' + q.region_id;
    }
    const cities = await fetchRows(path);
    if (!cities) return res.status(502).json({ error: 'Database error' });
    return res.status(200).json({ country, cities });
  }

  let path = 'regions?country_id=eq.' + country.id +
    '&select=id,parent_id,level,name,slug&order=level.asc,name.asc';
  if (q.parent && /^\d+$/.test(q.parent)) {
    path += '&parent_id=eq.' + q.parent;
  } else if (q.level) {
    const levels = ['state', 'county', 'province', 'division', 'district'];
    if (!levels.includes(q.level)) {
      return res.status(400).json({ error: 'Unknown level' });
    }
    path += '&level=eq.' + q.level;
  }
  const regions = await fetchRows(path);
  if (!regions) return res.status(502).json({ error: 'Database error' });
  return res.status(200).json({ country, regions });
};
