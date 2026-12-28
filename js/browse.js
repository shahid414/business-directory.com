// Browse page: filters + results grid.
(function () {
  var params = new URLSearchParams(window.location.search);
  var keywordEl = document.getElementById('fKeyword');
  var categoryEl = document.getElementById('fCategory');
  var cityEl = document.getElementById('fCity');
  var sortEl = document.getElementById('fSort');
  var countEl = document.getElementById('resultCount');
  var wrapEl = document.getElementById('resultsWrap');

  fillCategorySelect(categoryEl, true);
  keywordEl.value = params.get('q') || '';
  cityEl.value = params.get('city') || '';
  if (params.get('category')) categoryEl.value = params.get('category');

  function load() {
    var country = params.get('country') ||
      (window.BDCountry ? window.BDCountry.current() : 'us');
    var qs = queryString({
      country: country,
      search: keywordEl.value.trim(),
      category: categoryEl.value,
      city: cityEl.value.trim(),
      sort: sortEl.value === 'name' ? 'name' : '',
    });
    countEl.textContent = 'Loading…';
    apiGet('/api/businesses' + qs)
      .then(function (data) {
        var list = data.businesses || [];
        countEl.textContent =
          list.length + (list.length === 1 ? ' business found' : ' businesses found');
        if (list.length) {
          wrapEl.innerHTML = '<div class="grid">' + list.map(bizCard).join('') + '</div>';
        } else {
          wrapEl.innerHTML =
            '<div class="empty">No businesses match your search. Try a different keyword or city — or <a href="add.html">add your business</a>.</div>';
        }
      })
      .catch(function () {
        countEl.textContent = '';
        wrapEl.innerHTML = '<div class="empty">Listings could not be loaded right now. Please try again later.</div>';
      });
  }

  document.getElementById('fSearch').addEventListener('click', load);
  categoryEl.addEventListener('change', load);
  sortEl.addEventListener('change', load);
  [keywordEl, cityEl].forEach(function (el) {
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') load();
    });
  });

  load();
})();
