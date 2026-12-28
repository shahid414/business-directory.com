// SEO helpers (Phase 4): per-country/region/city/category titles,
// meta descriptions, canonicals and breadcrumbs.
// SITE_URL comes from js/config.js so the production domain can be
// configured later without code changes.
(function () {
  function siteUrl() {
    var cfg = window.BD_CONFIG || {};
    return String(cfg.SITE_URL || window.location.origin).replace(/\/+$/, '');
  }

  function titleCase(slug) {
    return String(slug || '')
      .split('-')
      .map(function (w) { return w ? w[0].toUpperCase() + w.slice(1) : w; })
      .join(' ');
  }

  // Parse /usa/california/los-angeles/restaurants/ style paths.
  function parsePath() {
    var parts = window.location.pathname.split('/').filter(Boolean);
    var country = null;
    if (parts[0] === 'usa') country = { code: 'us', slug: 'usa', name: 'United States' };
    if (parts[0] === 'pakistan') country = { code: 'pk', slug: 'pakistan', name: 'Pakistan' };
    if (!country) return null;
    return {
      country: country,
      region: parts[1] || '',
      city: parts[2] || '',
      category: parts[3] || '',
    };
  }

  function setMeta(name, content) {
    var el = document.querySelector('meta[name="' + name + '"]');
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute('name', name);
      document.head.appendChild(el);
    }
    el.setAttribute('content', content);
  }

  function setCanonical(href) {
    var el = document.querySelector('link[rel="canonical"]');
    if (!el) {
      el = document.createElement('link');
      el.setAttribute('rel', 'canonical');
      document.head.appendChild(el);
    }
    el.setAttribute('href', href);
  }

  function apply() {
    var p = parsePath();
    if (!p) return;
    var region = titleCase(p.region);
    var city = titleCase(p.city);
    var category = titleCase(p.category);
    var place = city || region || p.country.name;
    var title, desc;
    if (category && city) {
      title = category + ' in ' + city + ', ' + region + ' | LocalPro Directory';
      desc = 'Find trusted ' + category.toLowerCase() + ' in ' + city + ', ' +
        region + ', ' + p.country.name + '. Browse local businesses, hours, phone numbers and services.';
    } else if (city) {
      title = 'Businesses in ' + city + ', ' + region + ' | LocalPro Directory';
      desc = 'Browse local businesses in ' + city + ', ' + region + ', ' +
        p.country.name + '. Find services, hours and contact details near you.';
    } else if (region) {
      title = 'Businesses in ' + region + ', ' + p.country.name + ' | LocalPro Directory';
      desc = 'Find local businesses across ' + region + ', ' + p.country.name +
        '. Browse by city and category to find trusted services near you.';
    } else {
      title = 'Business Directory ' + p.country.name + ' | LocalPro Directory';
      desc = 'Find trusted local businesses across ' + p.country.name +
        '. Browse by region, city and category, or add your business for free.';
    }
    document.title = title;
    setMeta('description', desc.slice(0, 160));
    setCanonical(siteUrl() + window.location.pathname.replace(/\/?$/, '/'));

    // Breadcrumbs: Home -> Country -> Region -> City -> Category
    var crumbs = [{ name: 'Home', url: siteUrl() + '/' },
      { name: p.country.name, url: siteUrl() + '/' + p.country.slug + '/' }];
    if (region) crumbs.push({ name: region, url: siteUrl() + '/' + p.country.slug + '/' + p.region + '/' });
    if (city) crumbs.push({ name: city, url: siteUrl() + '/' + p.country.slug + '/' + p.region + '/' + p.city + '/' });
    if (category) crumbs.push({ name: category, url: siteUrl() + window.location.pathname.replace(/\/?$/, '/') });

    var nav = document.createElement('nav');
    nav.className = 'breadcrumbs';
    nav.setAttribute('aria-label', 'Breadcrumb');
    nav.innerHTML = crumbs.map(function (c, i) {
      return i === crumbs.length - 1
        ? '<span aria-current="page">' + c.name + '</span>'
        : '<a href="' + c.url + '">' + c.name + '</a>';
    }).join(' <span aria-hidden="true">›</span> ');
    var main = document.querySelector('section.block .wrap') || document.body;
    main.insertBefore(nav, main.firstChild);

    var ld = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: crumbs.map(function (c, i) {
        return { '@type': 'ListItem', position: i + 1, name: c.name, item: c.url };
      }),
    };
    var script = document.createElement('script');
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(ld);
    document.head.appendChild(script);
  }

  window.BDSeo = { parsePath: parsePath, titleCase: titleCase, siteUrl: siteUrl };
  document.addEventListener('DOMContentLoaded', apply);
})();
