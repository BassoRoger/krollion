// Login med Google via Supabase. Virker, når config.js er udfyldt og Google er slået til i Supabase.
window.KrollionAuth = (function () {
  "use strict";
  var cfg = window.KROLLION_CONFIG || {};
  var ready = !!(cfg.SUPABASE_URL && cfg.SUPABASE_KEY);
  var client = null, user = null, listeners = [];

  function load() {
    if (!ready) return Promise.resolve(null);
    if (client) return Promise.resolve(client);
    return new Promise(function (res, rej) {
      var sc = document.createElement("script");
      sc.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
      sc.onload = function () {
        client = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_KEY);
        client.auth.getSession().then(function (r) { user = r.data.session ? r.data.session.user : null; notify(); });
        client.auth.onAuthStateChange(function (_e, session) { user = session ? session.user : null; notify(); });
        res(client);
      };
      sc.onerror = rej;
      document.head.appendChild(sc);
    });
  }
  function notify() { listeners.forEach(function (f) { f(user); }); }
  if (ready) load();

  return {
    ready: ready,
    user: function () { return user; },
    client: load,
    token: function () { return load().then(function (c) { return c ? c.auth.getSession().then(function (r) { return r.data.session ? r.data.session.access_token : null; }) : null; }); },
    onChange: function (f) { listeners.push(f); },
    signIn: function () { return load().then(function (c) { if (c) return c.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + location.pathname } }); }); },
    signOut: function () { return load().then(function (c) { if (c) return c.auth.signOut(); }); }
  };
})();
