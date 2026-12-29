// Shared helpers for the Business Directory frontend.

var CATEGORIES = [
  'Plumber',
  'Drain Cleaning',
  'Electrician',
  'Refrigerator Repair',
  'Appliance Repair',
  'HVAC',
  'Roofing',
  'House Cleaning',
  'Landscaping',
  'Pest Control',
  'Locksmith',
  'Moving Company',
  'Painting',
  'Handyman',
  'Garage Door Repair',
  'Water Heater Repair',
  'Carpet Cleaning',
  'Tree Service',
  'Concrete & Masonry',
  'Restaurant',
  'Other',
];

// Escape user data before putting it into HTML.
function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function adminPassword() {
  try {
    return sessionStorage.getItem('adminPassword') || '';
  } catch (e) {
    return '';
  }
}

function setAdminPassword(pw) {
  try {
    if (pw) sessionStorage.setItem('adminPassword', pw);
    else sessionStorage.removeItem('adminPassword');
  } catch (e) { /* sessionStorage unavailable */ }
}

async function apiRequest(method, path, body) {
  var headers = { 'Content-Type': 'application/json' };
  var pw = adminPassword();
  if (pw) headers['x-admin-password'] = pw;
  var opts = { method: method, headers: headers };
  if (body !== undefined) opts.body = JSON.stringify(body);
  var res = await fetch(path, opts);
  var data = null;
  try {
    data = await res.json();
  } catch (e) { /* non-JSON response */ }
  if (!res.ok) {
    var msg = (data && data.error) || 'Request failed (' + res.status + ')';
    var err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  return data;
}

function apiGet(path) { return apiRequest('GET', path); }
function apiPost(path, body) { return apiRequest('POST', path, body); }
function apiPut(path, body) { return apiRequest('PUT', path, body); }
function apiDelete(path) { return apiRequest('DELETE', path); }

function queryString(params) {
  var usp = new URLSearchParams();
  Object.keys(params).forEach(function (k) {
    if (params[k] !== undefined && params[k] !== null && params[k] !== '') usp.set(k, params[k]);
  });
  var s = usp.toString();
  return s ? '?' + s : '';
}

function cityLine(b) {
  var parts = [];
  if (b.city) parts.push(b.city);
  if (b.state) parts.push(b.state);
  return parts.join(', ');
}

function formatDate(iso) {
  if (!iso) return '';
  var d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

// One listing card (used on home + browse). All user data is escaped.
function bizCard(b) {
  var badges = '<span class="badge">' + esc(b.category) + '</span>';
  if (b.featured) badges += ' <span class="badge featured">Featured</span>';
  var phone = b.phone
    ? '<a class="btn small secondary" href="tel:' + esc(String(b.phone).replace(/[^+\d]/g, '')) + '">Call ' + esc(b.phone) + '</a>'
    : '';
  var initials = String(b.name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0].toUpperCase(); }).join('');
  var img = b.logo_url
    ? '<img class="card-img" src="' + esc(b.logo_url) + '" alt="' + esc(b.name) + '" loading="lazy">'
    : '<div class="card-img card-avatar" aria-hidden="true">' + esc(initials) + '</div>';
  return (
    '<article class="card">' + img +
    '<div>' + badges + '</div>' +
    '<h3><a href="business.html?id=' + encodeURIComponent(b.id) + '">' + esc(b.name) + '</a></h3>' +
    '<div class="meta">' + esc(cityLine(b)) + (b.price_tier ? ' &middot; ' + esc(b.price_tier) : '') + '</div>' +
    (b.description ? '<p class="desc">' + esc(b.description) + '</p>' : '') +
    '<div class="card-actions">' +
    '<a class="btn small" href="business.html?id=' + encodeURIComponent(b.id) + '">View Details</a>' +
    phone +
    '</div></article>'
  );
}

// Categories come from the database (general directory); the
// hardcoded list above is only a fallback if the API is down.
var CATEGORY_TREE = {};
function loadCategories(forceCountry) {
  // Country-scoped: Pakistan-only categories (e.g. NADRA Offices)
  // must not appear for USA visitors, and vice versa.
  var country = forceCountry || (window.BDCountry ? window.BDCountry.current() : 'us');
  if (CATEGORY_TREE[country]) return Promise.resolve(CATEGORY_TREE[country]);
  return apiGet('/api/categories?country=' + country).then(function (data) {
    CATEGORY_TREE[country] = data.categories || [];
    return CATEGORY_TREE[country];
  }).catch(function () { return []; });
}

function fillCategorySelect(select, includeAll) {
  function render(tree) {
    var html = '';
    if (includeAll) html += '<option value="">All Categories</option>';
    else html += '<option value="">Select a category</option>';
    if (tree && tree.length) {
      tree.forEach(function (c) {
        html += '<optgroup label="' + esc(c.name) + '">';
        html += '<option value="' + esc(c.name) + '">' + esc(c.name) + '</option>';
        (c.subcategories || []).forEach(function (s) {
          html += '<option value="' + esc(s.name) + '">' + esc(s.name) + '</option>';
        });
        html += '</optgroup>';
      });
    } else {
      CATEGORIES.forEach(function (c) {
        html += '<option value="' + esc(c) + '">' + esc(c) + '</option>';
      });
    }
    select.innerHTML = html;
  }
  render(null);
  loadCategories().then(render);
}

function showNotice(el, type, text) {
  el.className = 'notice ' + type;
  el.textContent = text;
  el.classList.remove('hidden');
}
