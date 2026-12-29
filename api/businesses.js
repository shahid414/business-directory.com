// Business Directory API — /api/businesses
// Vercel serverless function (Node, no dependencies). Talks to Supabase PostgREST
// using the service role key, which only ever lives in server-side env vars.
//
//   GET    /api/businesses                 list (public: approved only; admin: any status)
//   GET    /api/businesses?id=5            single business
//   POST   /api/businesses                 create listing (status forced to "pending")
//   PUT    /api/businesses?id=5            admin only: update fields / status / featured
//   DELETE /api/businesses?id=5            admin only: delete listing
//
// Admin auth: header "x-admin-password" must equal process.env.ADMIN_PASSWORD.

const LIMITS = {
  name: 120,
  category: 60,
  city: 80,
  state: 40,
  zip: 20,
  address: 200,
  phone: 30,
  email: 120,
  website: 200,
  hours: 200,
  description: 1200,
  services: 600,
  owner_name: 80,
  price_tier: 10,
};

const STATUSES = ['pending', 'approved', 'rejected'];

function isAdmin(req) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return false;
  const given = req.headers['x-admin-password'];
  return typeof given === 'string' && given.length > 0 && given === expected;
}

function sbHeaders(extra) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return Object.assign(
    {
      apikey: key,
      Authorization: 'Bearer ' + key,
      'Content-Type': 'application/json',
    },
    extra || {}
  );
}

function sbUrl(pathAndQuery) {
  return process.env.SUPABASE_URL.replace(/\/+$/, '') + '/rest/v1/' + pathAndQuery;
}

function send(res, status, body) {
  res.status(status).json(body);
}

// Strip characters that would break PostgREST filter syntax.
function cleanTerm(s) {
  return String(s).replace(/[,()*%\\"]/g, ' ').replace(/\s+/g, ' ').trim();
}

// Phase 1 multi-country: resolve ?country=us|pk (or usa|pakistan) to id.
const COUNTRY_CODES = { us: 'us', usa: 'us', pk: 'pk', pakistan: 'pk' };
async function countryIdFromCode(raw) {
  const code = COUNTRY_CODES[String(raw || '').toLowerCase()];
  if (!code) return null;
  const r = await fetch(sbUrl('countries?code=eq.' + code + '&select=id,code,slug,currency,phone_code,postal_label'), {
    headers: sbHeaders(),
  });
  if (!r.ok) return null;
  const rows = await r.json();
  return rows.length ? rows[0] : null;
}

// Listings store category_id; older/form listings may only have the
// category name in the legacy text column. Resolve both ways so
// category cards, badges and search agree with the database.
async function categoryRows() {
  const r = await fetch(sbUrl('categories?select=id,name'), { headers: sbHeaders() });
  if (!r.ok) return [];
  return r.json();
}

async function enrichCategoryNames(rows) {
  const list = Array.isArray(rows) ? rows : [rows];
  if (!list.some((b) => b && !b.category && b.category_id)) return rows;
  const cats = await categoryRows();
  const byId = {};
  cats.forEach((c) => { byId[c.id] = c.name; });
  list.forEach((b) => {
    if (b && !b.category && b.category_id && byId[b.category_id]) b.category = byId[b.category_id];
  });
  return rows;
}

function validateFields(body, requireCore) {
  const errors = [];
  const out = {};
  for (const field of Object.keys(LIMITS)) {
    if (body[field] === undefined || body[field] === null) continue;
    const val = String(body[field]).trim();
    if (val.length > LIMITS[field]) {
      errors.push(field + ' is too long (max ' + LIMITS[field] + ' characters)');
    } else {
      out[field] = val;
    }
  }
  if (requireCore) {
    if (!out.name) errors.push('name is required');
    if (!out.category) errors.push('category is required');
    if (!out.city) errors.push('city is required');
  }
  return { errors, out };
}

async function handleGet(req, res) {
  const q = req.query || {};
  const admin = isAdmin(req);

  if (q.slug) {
    const r = await fetch(sbUrl('businesses?slug=eq.' + encodeURIComponent(cleanTerm(q.slug)) + '&select=*'), { headers: sbHeaders() });
    if (!r.ok) return send(res, 502, { error: 'Database error' });
    const rows = await r.json();
    if (!rows.length || (!admin && rows[0].status !== 'approved')) return send(res, 404, { error: 'Business not found' });
    return send(res, 200, { business: rows[0] });
  }

  if (q.id !== undefined) {
    const id = parseInt(q.id, 10);
    if (!Number.isInteger(id) || id <= 0) return send(res, 400, { error: 'Invalid id' });
    const r = await fetch(sbUrl('businesses?id=eq.' + id + '&select=*'), {
      headers: sbHeaders(),
    });
    if (!r.ok) return send(res, 502, { error: 'Database error' });
    const rows = await r.json();
    if (!rows.length) return send(res, 404, { error: 'Business not found' });
    const biz = rows[0];
    if (!admin && biz.status !== 'approved') {
      return send(res, 404, { error: 'Business not found' });
    }
    await enrichCategoryNames(biz);
    return send(res, 200, { business: biz });
  }

  const params = new URLSearchParams();
  params.set('select', '*');

  // Public requests can only ever see approved listings.
  if (admin) {
    if (q.status && STATUSES.includes(q.status)) params.set('status', 'eq.' + q.status);
  } else {
    params.set('status', 'eq.approved');
  }

  // Country scope: when supplied, results never mix countries.
  if (q.country) {
    const country = await countryIdFromCode(q.country);
    if (!country) return send(res, 400, { error: 'Unknown country. Use country=us or country=pk' });
    params.set('country_id', 'eq.' + country.id);
  }
  if (q.region_id && /^\d+$/.test(q.region_id)) params.set('region_id', 'eq.' + q.region_id);
  if (q.city_id && /^\d+$/.test(q.city_id)) params.set('city_id', 'eq.' + q.city_id);
  if (q.city) params.set('city', 'ilike.*' + cleanTerm(q.city) + '*');
  if (q.postal) params.set('postal_code', 'eq.' + cleanTerm(q.postal));
  if (q.zip) params.set('zip', 'eq.' + cleanTerm(q.zip));
  if (q.featured === 'true') params.set('featured', 'eq.true');

  // Category filter must match category_id (seeded/approved listings)
  // OR the legacy category text (form submissions), not text alone.
  let categoryOr = '';
  if (q.category) {
    const name = cleanTerm(q.category);
    const cats = await categoryRows();
    const match = cats.find((c) => c.name.toLowerCase() === name.toLowerCase());
    categoryOr = match
      ? '(category_id.eq.' + match.id + ',category.eq."' + name + '")'
      : '(category.eq."' + name + '")';
  }
  let searchOr = '';
  if (q.search) {
    const term = cleanTerm(q.search);
    if (term) {
      searchOr =
        '(name.ilike.*' + term + '*,description.ilike.*' + term + '*,services.ilike.*' + term + '*)';
    }
  }
  if (categoryOr && searchOr) params.set('and', '(or' + categoryOr + ',or' + searchOr + ')');
  else if (categoryOr) params.set('or', categoryOr);
  else if (searchOr) params.set('or', searchOr);
  params.set('order', q.sort === 'name' ? 'name.asc' : 'created_at.desc');

  const r = await fetch(sbUrl('businesses?' + params.toString()), { headers: sbHeaders() });
  if (!r.ok) return send(res, 502, { error: 'Database error' });
  const rows = await r.json();
  await enrichCategoryNames(rows);
  return send(res, 200, { businesses: rows });
}

async function handlePost(req, res) {
  const body = req.body || {};
  const { errors, out } = validateFields(body, true);
  if (errors.length) return send(res, 400, { error: errors.join('; ') });

  const country = await countryIdFromCode(body.country);
  if (!country) return send(res, 400, { error: 'Country is required. Send country=us or country=pk' });
  const row = Object.assign({}, out, {
    status: 'pending', featured: false, verified_owner: false,
    country_id: country.id, currency: country.currency,
  });
  if (row.category) {
    const cats = await categoryRows();
    const match = cats.find((c) => c.name.toLowerCase() === row.category.toLowerCase());
    if (match) row.category_id = match.id;
  }
  if (Number.isInteger(body.region_id)) row.region_id = body.region_id;
  if (Number.isInteger(body.city_id)) row.city_id = body.city_id;
  if (Number.isInteger(body.neighborhood_id)) row.neighborhood_id = body.neighborhood_id;
  if (!row.price_tier) row.price_tier = '$$';
  // Map form fields to real columns; drop fields with no column.
  if (row.zip) row.postal_code = row.zip;
  delete row.zip; delete row.state;
  if (typeof row.hours === 'string') row.hours = row.hours ? { note: row.hours } : {};
  if (!row.slug) row.slug = String(row.name || 'business').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') + '-' + String(row.city || '').toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + Date.now().toString(36);

  const r = await fetch(sbUrl('businesses'), {
    method: 'POST',
    headers: sbHeaders({ Prefer: 'return=representation' }),
    body: JSON.stringify(row),
  });
  if (!r.ok) return send(res, 502, { error: 'Could not save the listing. Please try again.' });
  const rows = await r.json();
  // Email the owner when a new business is submitted (best-effort).
  try {
    await fetch('https://formsubmit.co/ajax/muhammadshahidbut101@gmail.com', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        _subject: 'New business added on Business Listings: ' + row.name,
        message: 'New business submitted for review.\nName: ' + row.name + '\nCity: ' + (row.city || '') + '\nPhone: ' + (row.phone || '') + '\nCategory: ' + (row.category || '') + '\nAdmin: https://business-directory-theta-nine.vercel.app/admin',
      }),
    });
  } catch (e) { /* notification failure must not block submission */ }
  return send(res, 201, { business: rows[0] || null, message: 'Submitted for review' });
}

async function handlePut(req, res) {
  if (!isAdmin(req)) return send(res, 401, { error: 'Admin password required' });
  const id = parseInt((req.query || {}).id, 10);
  if (!Number.isInteger(id) || id <= 0) return send(res, 400, { error: 'Invalid id' });

  const body = req.body || {};
  const { errors, out } = validateFields(body, false);
  if (errors.length) return send(res, 400, { error: errors.join('; ') });

  if (body.status !== undefined) {
    if (!STATUSES.includes(body.status)) return send(res, 400, { error: 'Invalid status' });
    out.status = body.status;
  }
  if (body.featured !== undefined) out.featured = body.featured === true;

  if (!Object.keys(out).length) return send(res, 400, { error: 'Nothing to update' });

  const r = await fetch(sbUrl('businesses?id=eq.' + id), {
    method: 'PATCH',
    headers: sbHeaders({ Prefer: 'return=representation' }),
    body: JSON.stringify(out),
  });
  if (!r.ok) return send(res, 502, { error: 'Database error' });
  const rows = await r.json();
  if (!rows.length) return send(res, 404, { error: 'Business not found' });
  return send(res, 200, { business: rows[0] });
}

async function handleDelete(req, res) {
  if (!isAdmin(req)) return send(res, 401, { error: 'Admin password required' });
  const id = parseInt((req.query || {}).id, 10);
  if (!Number.isInteger(id) || id <= 0) return send(res, 400, { error: 'Invalid id' });

  const r = await fetch(sbUrl('businesses?id=eq.' + id), {
    method: 'DELETE',
    headers: sbHeaders({ Prefer: 'return=representation' }),
  });
  if (!r.ok) return send(res, 502, { error: 'Database error' });
  const rows = await r.json();
  if (!rows.length) return send(res, 404, { error: 'Business not found' });
  return send(res, 200, { ok: true });
}

module.exports = async function handler(req, res) {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return send(res, 500, { error: 'Server is not configured yet' });
  }
  try {
    if (req.method === 'GET') return await handleGet(req, res);
    if (req.method === 'POST') return await handlePost(req, res);
    if (req.method === 'PUT') return await handlePut(req, res);
    if (req.method === 'DELETE') return await handleDelete(req, res);
    res.setHeader('Allow', 'GET, POST, PUT, DELETE');
    return send(res, 405, { error: 'Method not allowed' });
  } catch (err) {
    return send(res, 500, { error: 'Server error' });
  }
};
