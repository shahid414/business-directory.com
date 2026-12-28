// Admin panel: login, dashboard, listings CRUD + bulk actions, review queue, categories.
(function () {
  var loginView = document.getElementById('loginView');
  var panelView = document.getElementById('panelView');
  var loginNotice = document.getElementById('loginNotice');
  var panelNotice = document.getElementById('panelNotice');
  var currentListings = [];
  var currentPending = [];

  fillCategorySelect(document.getElementById('aCategory'), true);
  fillCategorySelect(document.getElementById('e_category'), false);

  function fail(err) {
    if (err && err.status === 401) {
      setAdminPassword('');
      showPanel(false);
      showNotice(loginNotice, 'err', 'Session expired or wrong password. Please login again.');
      return;
    }
    showNotice(panelNotice, 'err', 'Error: ' + (err && err.message ? err.message : 'Something went wrong'));
  }

  function showPanel(loggedIn) {
    loginView.classList.toggle('hidden', loggedIn);
    panelView.classList.toggle('hidden', !loggedIn);
  }

  // ---------- Login ----------
  document.getElementById('loginForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var pw = document.getElementById('adminPw').value;
    var btn = document.getElementById('loginBtn');
    btn.disabled = true;
    setAdminPassword(pw);
    apiGet('/api/stats')
      .then(function () {
        showPanel(true);
        loadDashboard();
      })
      .catch(function (err) {
        setAdminPassword('');
        showNotice(loginNotice, 'err', err.status === 401 ? 'Wrong password.' : 'Login failed: ' + err.message);
      })
      .finally(function () {
        btn.disabled = false;
      });
  });

  document.getElementById('logoutBtn').addEventListener('click', function () {
    setAdminPassword('');
    showPanel(false);
  });

  // ---------- Tabs ----------
  var tabButtons = document.querySelectorAll('#adminTabs button[data-tab]');
  tabButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      tabButtons.forEach(function (b) { b.classList.remove('active'); });
      btn.classList.add('active');
      ['dashboard', 'listings', 'review', 'categories'].forEach(function (t) {
        document.getElementById('tab-' + t).classList.toggle('hidden', t !== btn.dataset.tab);
      });
      if (btn.dataset.tab === 'dashboard') loadDashboard();
      if (btn.dataset.tab === 'listings') loadListings();
      if (btn.dataset.tab === 'review') loadReview();
      if (btn.dataset.tab === 'categories') loadCategories();
    });
  });

  // ---------- Dashboard ----------
  function loadDashboard() {
    apiGet('/api/stats')
      .then(function (data) {
        var s = data.stats;
        document.getElementById('pendingCount').textContent = s.pending ? '(' + s.pending + ')' : '';
        document.getElementById('kpiRow').innerHTML =
          kpi(s.total, 'Total Listings') +
          kpi(s.approved, 'Live') +
          kpi(s.pending, 'Pending Review') +
          kpi(s.featured, 'Featured');

        var max = 1;
        s.byCategory.forEach(function (c) { if (c.total > max) max = c.total; });
        document.getElementById('catBars').innerHTML = s.byCategory.length
          ? s.byCategory.map(function (c) {
              var pct = Math.round((c.total / max) * 100);
              return '<div class="bar-row"><span class="bar-label">' + esc(c.category) +
                '</span><span class="bar-track"><span class="bar-fill" style="width:' + pct + '%"></span></span>' +
                '<span class="bar-count">' + c.total + '</span></div>';
            }).join('')
          : '<p class="muted">No listings yet.</p>';

        document.getElementById('topCities').innerHTML = s.topCities.length
          ? '<table class="simple"><tr><th>City</th><th>Listings</th></tr>' +
            s.topCities.map(function (c) {
              return '<tr><td>' + esc(c.city) + '</td><td>' + c.count + '</td></tr>';
            }).join('') + '</table>'
          : '<p class="muted">No listings yet.</p>';

        document.getElementById('recentList').innerHTML = s.recent.length
          ? s.recent.map(function (b) { return adminCard(b, false); }).join('')
          : '<p class="muted">No submissions yet.</p>';
        bindCardActions(document.getElementById('recentList'), loadDashboard);
      })
      .catch(fail);
  }

  function kpi(num, label) {
    return '<div class="kpi"><div class="num">' + num + '</div><div class="lbl">' + label + '</div></div>';
  }

  // ---------- Listing card (admin) ----------
  function statusBadge(b) {
    return '<span class="badge ' + esc(b.status) + '">' + esc(b.status) + '</span>';
  }

  function adminCard(b, withCheckbox) {
    var lines = '';
    function line(k, v) {
      if (v) lines += '<div class="meta"><strong>' + k + ':</strong> ' + esc(v) + '</div>';
    }
    line('Phone', b.phone);
    line('Email', b.email);
    line('Address', [b.address, b.city, b.state, b.zip].filter(Boolean).join(', '));
    line('Hours', b.hours);
    line('Website', b.website);
    line('Services', b.services);
    line('Owner', b.owner_name);
    line('Submitted', formatDate(b.created_at));

    var actions =
      (b.status !== 'approved' ? '<button class="btn small" data-act="approve" data-id="' + b.id + '">Approve</button>' : '') +
      (b.status !== 'rejected' ? '<button class="btn small secondary" data-act="reject" data-id="' + b.id + '">Reject</button>' : '') +
      '<button class="btn small secondary" data-act="feature" data-id="' + b.id + '">' + (b.featured ? 'Unfeature' : 'Feature') + '</button>' +
      '<button class="btn small secondary" data-act="edit" data-id="' + b.id + '">Edit</button>' +
      '<button class="btn small danger" data-act="delete" data-id="' + b.id + '">Delete</button>';

    return (
      '<article class="card admin-card">' +
      '<div class="checkline">' +
      (withCheckbox ? '<input type="checkbox" class="row-check" data-id="' + b.id + '">' : '') +
      '<div style="flex:1;min-width:0;">' +
      '<div><span class="badge">' + esc(b.category) + '</span> ' + statusBadge(b) +
      (b.featured ? ' <span class="badge featured">Featured</span>' : '') + '</div>' +
      '<h3><a href="business.html?id=' + encodeURIComponent(b.id) + '" target="_blank" rel="noopener">' + esc(b.name) + '</a></h3>' +
      '<div class="meta">' + esc(cityLine(b)) + (b.price_tier ? ' &middot; ' + esc(b.price_tier) : '') + '</div>' +
      (b.description ? '<p class="desc" style="-webkit-line-clamp:unset;">' + esc(b.description) + '</p>' : '') +
      lines +
      '<div class="admin-actions">' + actions + '</div>' +
      '</div></div></article>'
    );
  }

  function findBiz(id) {
    return currentListings.concat(currentPending).filter(function (b) { return String(b.id) === String(id); })[0];
  }

  function bindCardActions(container, reload) {
    container.querySelectorAll('button[data-act]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.dataset.id;
        var act = btn.dataset.act;
        if (act === 'approve') updateBiz(id, { status: 'approved' }, reload);
        else if (act === 'reject') updateBiz(id, { status: 'rejected' }, reload);
        else if (act === 'feature') {
          var b = findBiz(id);
          updateBiz(id, { featured: !(b && b.featured) }, reload);
        } else if (act === 'delete') {
          if (window.confirm('Delete this listing permanently?')) deleteBiz(id, reload);
        } else if (act === 'edit') {
          openEdit(id);
        }
      });
    });
  }

  function updateBiz(id, patch, reload) {
    apiPut('/api/businesses' + queryString({ id: id }), patch)
      .then(function () {
        showNotice(panelNotice, 'ok', 'Listing updated.');
        if (reload) reload();
      })
      .catch(fail);
  }

  function deleteBiz(id, reload) {
    apiDelete('/api/businesses' + queryString({ id: id }))
      .then(function () {
        showNotice(panelNotice, 'ok', 'Listing deleted.');
        if (reload) reload();
      })
      .catch(fail);
  }

  // ---------- All Listings ----------
  function loadListings() {
    var qs = queryString({
      search: document.getElementById('aSearch').value.trim(),
      status: document.getElementById('aStatus').value,
      category: document.getElementById('aCategory').value,
      sort: document.getElementById('aSort').value === 'name' ? 'name' : '',
    });
    apiGet('/api/businesses' + qs)
      .then(function (data) {
        currentListings = data.businesses || [];
        var wrap = document.getElementById('listingsWrap');
        wrap.innerHTML = currentListings.length
          ? currentListings.map(function (b) { return adminCard(b, true); }).join('')
          : '<div class="empty">No listings match these filters.</div>';
        bindCardActions(wrap, loadListings);
        wrap.querySelectorAll('.row-check').forEach(function (cb) {
          cb.addEventListener('change', updateBulkBar);
        });
        updateBulkBar();
      })
      .catch(fail);
  }

  function selectedIds() {
    return Array.prototype.map.call(
      document.querySelectorAll('#listingsWrap .row-check:checked'),
      function (cb) { return cb.dataset.id; }
    );
  }

  function updateBulkBar() {
    var ids = selectedIds();
    var bar = document.getElementById('bulkBar');
    bar.classList.toggle('hidden', ids.length === 0);
    document.getElementById('bulkCount').textContent = ids.length + ' selected';
  }

  document.getElementById('selectAll').addEventListener('change', function (e) {
    document.querySelectorAll('#listingsWrap .row-check').forEach(function (cb) {
      cb.checked = e.target.checked;
    });
    updateBulkBar();
  });

  function bulk(action) {
    var ids = selectedIds();
    if (!ids.length) return;
    if (action === 'delete' && !window.confirm('Delete ' + ids.length + ' listing(s) permanently?')) return;
    var jobs = ids.map(function (id) {
      if (action === 'delete') return apiDelete('/api/businesses' + queryString({ id: id }));
      return apiPut('/api/businesses' + queryString({ id: id }), { status: action === 'approve' ? 'approved' : 'rejected' });
    });
    Promise.allSettled(jobs).then(function (results) {
      var okCount = results.filter(function (r) { return r.status === 'fulfilled'; }).length;
      showNotice(panelNotice, okCount === ids.length ? 'ok' : 'err',
        okCount + ' of ' + ids.length + ' listing(s) updated.');
      loadListings();
      loadDashboard();
    });
  }

  document.getElementById('bulkApprove').addEventListener('click', function () { bulk('approve'); });
  document.getElementById('bulkReject').addEventListener('click', function () { bulk('reject'); });
  document.getElementById('bulkDelete').addEventListener('click', function () { bulk('delete'); });
  document.getElementById('aSearchBtn').addEventListener('click', loadListings);
  ['aStatus', 'aCategory', 'aSort'].forEach(function (id) {
    document.getElementById(id).addEventListener('change', loadListings);
  });

  // ---------- Review Queue ----------
  function loadReview() {
    apiGet('/api/businesses' + queryString({ status: 'pending' }))
      .then(function (data) {
        currentPending = data.businesses || [];
        document.getElementById('pendingCount').textContent =
          currentPending.length ? '(' + currentPending.length + ')' : '';
        var wrap = document.getElementById('reviewWrap');
        wrap.innerHTML = currentPending.length
          ? currentPending.map(function (b) { return adminCard(b, false); }).join('')
          : '<div class="empty">All clear — no pending listings to review.</div>';
        bindCardActions(wrap, loadReview);
      })
      .catch(fail);
  }

  document.getElementById('approveAllBtn').addEventListener('click', function () {
    if (!currentPending.length) return;
    var jobs = currentPending.map(function (b) {
      return apiPut('/api/businesses' + queryString({ id: b.id }), { status: 'approved' });
    });
    Promise.allSettled(jobs).then(function (results) {
      var okCount = results.filter(function (r) { return r.status === 'fulfilled'; }).length;
      showNotice(panelNotice, 'ok', okCount + ' listing(s) approved.');
      loadReview();
    });
  });

  // ---------- Categories ----------
  function loadCategories() {
    apiGet('/api/stats')
      .then(function (data) {
        var rows = data.stats.byCategory;
        document.getElementById('categoriesWrap').innerHTML = rows.length
          ? '<table class="simple"><tr><th>Category</th><th>Live</th><th>Pending</th><th>Total</th></tr>' +
            rows.map(function (c) {
              return '<tr><td>' + esc(c.category) + '</td><td>' + c.live + '</td><td>' + c.pending + '</td><td>' + c.total + '</td></tr>';
            }).join('') + '</table>'
          : '<p class="muted">No listings yet.</p>';
      })
      .catch(fail);
  }

  // ---------- Edit modal ----------
  var modal = document.getElementById('editModal');
  var EDIT_FIELDS = ['name', 'category', 'city', 'state', 'zip', 'address', 'phone', 'email', 'website', 'hours', 'owner_name', 'services', 'description', 'price_tier'];

  function openEdit(id) {
    var b = findBiz(id);
    if (!b) return;
    document.getElementById('e_id').value = b.id;
    EDIT_FIELDS.forEach(function (f) {
      document.getElementById('e_' + f).value = b[f] || '';
    });
    document.getElementById('e_status').value = b.status || 'pending';
    document.getElementById('e_featured').checked = !!b.featured;
    modal.classList.add('open');
  }

  document.getElementById('editCancel').addEventListener('click', function () {
    modal.classList.remove('open');
  });
  modal.addEventListener('click', function (e) {
    if (e.target === modal) modal.classList.remove('open');
  });

  document.getElementById('editForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var id = document.getElementById('e_id').value;
    var patch = {};
    EDIT_FIELDS.forEach(function (f) {
      patch[f] = document.getElementById('e_' + f).value.trim();
    });
    patch.status = document.getElementById('e_status').value;
    patch.featured = document.getElementById('e_featured').checked;
    apiPut('/api/businesses' + queryString({ id: id }), patch)
      .then(function () {
        modal.classList.remove('open');
        showNotice(panelNotice, 'ok', 'Listing saved.');
        loadListings();
        loadReview();
      })
      .catch(fail);
  });

  // ---------- Auto-login if a password is already stored ----------
  if (adminPassword()) {
    apiGet('/api/stats')
      .then(function () {
        showPanel(true);
        loadDashboard();
      })
      .catch(function () {
        setAdminPassword('');
        showPanel(false);
      });
  }
})();
