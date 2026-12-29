// Business detail page: /business.html?id=<id>
(function () {
  var wrap = document.getElementById('detailWrap');
  var params = new URLSearchParams(window.location.search);
  var id = params.get('id');
  var slug = params.get('slug');
  slug = slug || location.pathname.split('/')[1];

  function notFound() {
    wrap.innerHTML =
      '<div class="detail-head"><h1>Business Not Found</h1>' +
      '<p class="muted">This listing does not exist or is not live yet.</p>' +
      '<p><a class="btn" href="browse.html">Browse Businesses</a></p></div>';
  }

  if (!id && !slug) {
    notFound();
    return;
  }

  apiGet('/api/businesses' + queryString(id ? { id: id } : { slug: slug }))
    .then(function (data) {
      var b = data.business;
      if (!b) return notFound();
      document.title = b.name + ' — Business Listings';

      var fullAddress = [b.address, b.city, b.state, b.zip].filter(Boolean).join(', ');
      var mapsUrl =
        'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(fullAddress);
      var telHref = b.phone ? 'tel:' + String(b.phone).replace(/[^+\d]/g, '') : '';

      var servicesHtml = '';
      if (b.services) {
        var tags = String(b.services)
          .split(',')
          .map(function (s) { return s.trim(); })
          .filter(Boolean)
          .map(function (s) { return '<span class="badge">' + esc(s) + '</span>'; })
          .join('');
        if (tags) servicesHtml = '<h2>Services</h2><div class="service-tags">' + tags + '</div>';
      }

      var info = '';
      function row(k, vHtml) {
        if (vHtml) info += '<li><span class="k">' + k + '</span>' + vHtml + '</li>';
      }
      row('Phone', b.phone ? '<a href="' + esc(telHref) + '">' + esc(b.phone) + '</a>' : '');
      row('Email', b.email ? '<a href="mailto:' + esc(b.email) + '">' + esc(b.email) + '</a>' : '');
      row('Address', esc(fullAddress));
      row('Hours', esc(b.hours));
      row('Price Range', esc(b.price_tier));
      row('Website', b.website ? '<a href="' + esc(b.website) + '" target="_blank" rel="noopener">' + esc(b.website) + '</a>' : '');

      wrap.innerHTML =
        '<div class="detail-head">' +
        '<div><span class="badge">' + esc(b.category) + '</span>' +
        (b.featured ? ' <span class="badge featured">Featured</span>' : '') + '</div>' +
        '<h1>' + esc(b.name) + '</h1>' +
        '<p class="muted">' + esc(cityLine(b)) + '</p>' +
        '</div>' +
        '<div class="detail-grid">' +
        '<div class="panel">' +
        (b.description ? '<h2>About</h2><p>' + esc(b.description) + '</p>' : '') +
        servicesHtml +
        '<p class="mt"><a href="browse.html">← Back to all businesses</a></p>' +
        '</div>' +
        '<div class="panel">' +
        '<h2>Contact</h2>' +
        '<ul class="info-list">' + info + '</ul>' +
        '<p class="mt">' +
        (b.phone ? '<a class="btn" href="' + esc(telHref) + '">Call Now</a> ' : '') +
        '<a class="btn secondary" href="' + esc(mapsUrl) + '" target="_blank" rel="noopener">Get Directions</a>' +
        '</p></div></div>';
    })
    .catch(function () {
      notFound();
    });
})();
