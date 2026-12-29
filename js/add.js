// Add Your Business form.
(function () {
  var form = document.getElementById('addForm');
  var notice = document.getElementById('formNotice');
  var btn = document.getElementById('submitBtn');
  fillCategorySelect(document.getElementById('category'), false);

  function val(id) {
    return document.getElementById(id).value.trim();
  }


  var countryEl = document.getElementById('country');
  function syncCountryLabels() {
    var pk = countryEl.value === 'pk';
    document.getElementById('stateLabel').textContent = pk ? 'Province / Division / District' : 'State';
    document.getElementById('zipLabel').textContent = pk ? 'Postal Code' : 'ZIP Code';
    document.getElementById('phone').placeholder = pk ? 'e.g. +92 300 1234567' : 'e.g. (772) 208-9844';
  }
  if (window.BDCountry) countryEl.value = window.BDCountry.current();
  countryEl.addEventListener('change', syncCountryLabels);
  syncCountryLabels();

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var payload = {
      country: val('country'),
      name: val('name'),
      category: val('category'),
      city: val('city'),
      state: val('state'),
      zip: val('zip'),
      address: val('address'),
      phone: val('phone'),
      email: val('email'),
      website: val('website'),
      hours: val('hours'),
      owner_name: val('owner_name'),
      services: val('services'),
      description: val('description'),
      price_tier: val('price_tier'),
    };

    if (!payload.name || !payload.category || !payload.city) {
      showNotice(notice, 'err', 'Please fill in the required fields: Business Name, Category and City.');
      notice.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    btn.disabled = true;
    btn.textContent = 'Submitting…';
    apiPost('/api/businesses', payload)
      .then(function () {
        // Notify owner by email (browser-side, best-effort).
        fetch('https://formsubmit.co/ajax/muhammadshahidbut101@gmail.com', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ _subject: 'New business added: ' + payload.name, message: 'Name: ' + payload.name + '\nCity: ' + payload.city + '\nPhone: ' + payload.phone + '\nCategory: ' + payload.category }),
        }).catch(function () {});
        form.reset();
        showNotice(
          notice,
          'ok',
          'Thank you! Your business has been submitted for review. It will appear in the directory once approved.'
        );
        notice.scrollIntoView({ behavior: 'smooth', block: 'center' });
      })
      .catch(function (err) {
        showNotice(notice, 'err', 'Could not submit: ' + err.message);
      })
      .finally(function () {
        btn.disabled = false;
        btn.textContent = 'Submit for Review';
      });
  });
})();
