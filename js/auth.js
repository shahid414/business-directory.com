// Owner/Admin auth via Supabase Auth (Phase 3).
// Config is injected at deploy time in /js/config.js:
//   window.BD_CONFIG = { SUPABASE_URL: '...', SUPABASE_ANON_KEY: '...' }
// The anon key is public by design; RLS protects the data.
// Passwords go only to Supabase Auth, never to our API or storage.
(function () {
  function cfg() {
    return window.BD_CONFIG || {};
  }

  function authUrl(path) {
    return String(cfg().SUPABASE_URL || '').replace(/\/+$/, '') + '/auth/v1/' + path;
  }

  function headers(extra) {
    return Object.assign({
      apikey: cfg().SUPABASE_ANON_KEY || '',
      'Content-Type': 'application/json',
    }, extra || {});
  }

  function saveSession(session) {
    try {
      if (session) localStorage.setItem('bd_session', JSON.stringify(session));
      else localStorage.removeItem('bd_session');
    } catch (e) {}
  }

  function session() {
    try {
      var raw = localStorage.getItem('bd_session');
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  window.BDAuth = {
    session: session,
    user: function () {
      var s = session();
      return s && s.user ? s.user : null;
    },
    accessToken: function () {
      var s = session();
      return s && s.access_token ? s.access_token : null;
    },
    register: function (email, password, displayName, country, extra) {
      return fetch(authUrl('signup'), {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify({
          email: email,
          password: password,
          data: Object.assign({ display_name: displayName || '', country: country || 'us' }, extra || {}),
        }),
      }).then(function (r) {
        return r.json().then(function (data) {
          if (!r.ok) throw new Error(data.msg || data.message || 'Registration failed');
          if (data.access_token) saveSession(data);
          return data;
        });
      });
    },
    login: function (email, password) {
      return fetch(authUrl('token?grant_type=password'), {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify({ email: email, password: password }),
      }).then(function (r) {
        return r.json().then(function (data) {
          if (!r.ok) throw new Error(data.error_description || data.msg || 'Login failed');
          saveSession(data);
          return data;
        });
      });
    },
    logout: function () {
      var token = this.accessToken();
      saveSession(null);
      if (!token) return Promise.resolve();
      return fetch(authUrl('logout'), {
        method: 'POST',
        headers: headers({ Authorization: 'Bearer ' + token }),
      }).catch(function () {});
    },
    // Role from profiles table (admin/owner), via PostgREST + RLS.
    role: function () {
      var token = this.accessToken();
      var user = this.user();
      if (!token || !user) return Promise.resolve(null);
      var url = String(cfg().SUPABASE_URL || '').replace(/\/+$/, '') +
        '/rest/v1/profiles?id=eq.' + user.id + '&select=role,display_name,country_id';
      return fetch(url, {
        headers: headers({ Authorization: 'Bearer ' + token }),
      }).then(function (r) { return r.ok ? r.json() : []; })
        .then(function (rows) { return rows.length ? rows[0] : null; })
        .catch(function () { return null; });
    },
    requireLogin: function () {
      if (!this.user()) {
        window.location.href = '/login.html?next=' +
          encodeURIComponent(window.location.pathname);
        return false;
      }
      return true;
    },
  };
})();
