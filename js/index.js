// Homepage: hero search, category chips, stats, featured + latest listings.
(function () {
  var form = document.getElementById('searchForm');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var q = document.getElementById('q').value.trim();
    var city = document.getElementById('city').value.trim();
    var country = window.BDCountry ? window.BDCountry.current() : 'us';
    window.location.href = 'browse.html' + queryString({ country: country, q: q, city: city });
  });

  var chipsEl = document.getElementById('categoryChips');
  function renderChips(names) {
    var country = window.BDCountry ? window.BDCountry.current() : 'us';
    chipsEl.innerHTML = names.map(function (c) {
      return '<a class="cat-card" href="browse.html' + queryString({ country: country, category: c }) + '"><h3>' + esc(c) + '</h3><p>Browse businesses</p></a>';
    }).join('');
  }
  // Real categories from the database only; the old hardcoded service
  // list is a fallback if the API fails, never shown first.
  loadCategories().then(function (tree) {
    if (tree && tree.length) {
      renderChips(tree.map(function (c) { return c.name; }));
      var statCats = document.getElementById('statCats');
      if (statCats) statCats.textContent = tree.length;
    } else {
      renderChips(CATEGORIES);
    }
  });

  apiGet('/api/businesses?country=' + (window.BDCountry ? window.BDCountry.current() : 'us'))
    .then(function (data) {
      var list = data.businesses || [];

      document.getElementById('statTotal').textContent = list.length;
      // statCats is set from the categories API above; do not overwrite
      // it here with only the categories that have listings so far.
      var cities = {};
      list.forEach(function (b) {
        if (b.city) cities[b.city.toLowerCase()] = true;
      });
      document.getElementById('statCities').textContent = Object.keys(cities).length;

      var featured = list.filter(function (b) { return b.featured; });
      if (featured.length) {
        document.getElementById('featuredSection').classList.remove('hidden');
        document.getElementById('featuredGrid').innerHTML = featured.slice(0, 6).map(bizCard).join('');
      }

      var latestGrid = document.getElementById('latestGrid');
      if (list.length) {
        latestGrid.innerHTML = list.slice(0, 6).map(bizCard).join('');
      } else {
        document.getElementById('latestWrap').innerHTML =
          '<div class="empty">No businesses listed yet. Be the first to <a href="add.html">add your business</a>.</div>';
      }
    })
    .catch(function () {
      document.getElementById('latestWrap').innerHTML =
        '<div class="empty">Listings could not be loaded right now. Please try again later.</div>';
    });

  // Top cities per country (real city names, links only)
  var cityChips = document.getElementById('cityChips');
  if (cityChips) {
    var pk = window.BDCountry && window.BDCountry.current() === 'pk';
    var cities = pk
      ? ['Karachi', 'Lahore', 'Islamabad', 'Rawalpindi', 'Faisalabad', 'Multan', 'Peshawar', 'Quetta']
      : ['New York', 'Los Angeles', 'Chicago', 'Houston', 'Phoenix', 'Miami', 'Dallas', 'Seattle'];
    cityChips.innerHTML = cities.map(function (c) {
      return '<a class="chip" href="browse.html' + queryString({ city: c }) + '">' + esc(c) + '</a>';
    }).join('');
  }
})();
