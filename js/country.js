// Country selection (Phase 2): first-visit picker + header selector.
// Choice is stored locally and can be changed anytime; visitors are
// never permanently restricted to their first country.
(function () {
  var KEY = 'bd_country';
  var COUNTRIES = [
    { code: 'us', slug: 'usa', name: 'United States', label: 'USA' },
    { code: 'pk', slug: 'pakistan', name: 'Pakistan', label: 'Pakistan' },
  ];

  function getCountry() {
    try {
      var saved = localStorage.getItem(KEY);
      if (saved === 'us' || saved === 'pk') return saved;
    } catch (e) {}
    return null;
  }

  function setCountry(code) {
    try { localStorage.setItem(KEY, code); } catch (e) {}
    document.documentElement.setAttribute('data-country', code);
    var sel = document.getElementById('countrySelector');
    if (sel) sel.value = code;
    document.dispatchEvent(new CustomEvent('bd:country', { detail: { country: code } }));
  }

  window.BDCountry = {
    get: getCountry,
    set: setCountry,
    list: COUNTRIES,
    // Country from URL path (/usa/... or /pakistan/...) wins over saved.
    fromPath: function () {
      var p = window.location.pathname.toLowerCase();
      if (p.indexOf('/pakistan') === 0) return 'pk';
      if (p.indexOf('/usa') === 0) return 'us';
      return null;
    },
    current: function () {
      return this.fromPath() || getCountry() || 'us';
    },
  };

  function buildSelector() {
    var nav = document.querySelector('.main-nav');
    if (!nav || document.getElementById('countrySelector')) return;
    var wrap = document.createElement('label');
    wrap.className = 'country-selector';
    wrap.innerHTML = '<span class="sr-only">Country</span>' +
      '<select id="countrySelector" aria-label="Select country">' +
      COUNTRIES.map(function (c) {
        return '<option value="' + c.code + '">' + c.label + '</option>';
      }).join('') + '</select>';
    // Header selector hidden by owner request; first-visit picker stays.
    if (false) nav.appendChild(wrap);
    var sel = wrap.querySelector('select');
    sel.value = window.BDCountry.current();
    sel.addEventListener('change', function () {
      setCountry(sel.value);
      // Move to the chosen country's home so scope is obvious.
      var target = sel.value === 'pk' ? '/pakistan/' : '/usa/';
      if (window.location.pathname.indexOf(target) !== 0) {
        window.location.href = target;
      }
    });
  }

  function buildPicker() {
    if (getCountry() || window.BDCountry.fromPath()) return;
    var overlay = document.createElement('div');
    overlay.className = 'country-picker';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-label', 'Select your country');
    overlay.innerHTML =
      '<div class="country-picker-card">' +
      '<h2>Select your country</h2>' +
      '<p>Browse businesses in the United States or Pakistan. ' +
      'You can change this anytime from the header.</p>' +
      '<div class="country-picker-actions">' +
      COUNTRIES.map(function (c) {
        return '<button type="button" data-country="' + c.code + '">' +
          c.name + '</button>';
      }).join('') +
      '</div></div>';
    document.body.appendChild(overlay);
    overlay.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-country]');
      if (!btn) return;
      setCountry(btn.getAttribute('data-country'));
      overlay.remove();
      window.location.href =
        btn.getAttribute('data-country') === 'pk' ? '/pakistan/' : '/usa/';
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    document.documentElement.setAttribute('data-country', window.BDCountry.current());
    buildSelector();
    buildPicker();
  });
})();
