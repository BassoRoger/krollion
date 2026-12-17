// Krøllions leaderboard for dagens tur.
// Uden database gemmes listen kun i denne browser. Udfyld SUPABASE_URL og SUPABASE_KEY
// (projektets offentlige "anon"-nøgle) for at dele listen med alle spillere. Tabellen laves med supabase.sql.
window.KrollionBoard = (function () {
  "use strict";
  var SUPABASE_URL = (window.KROLLION_CONFIG || {}).SUPABASE_URL || "";
  var SUPABASE_KEY = (window.KROLLION_CONFIG || {}).SUPABASE_KEY || "";
  var online = !!(SUPABASE_URL && SUPABASE_KEY);

  function local(day) { try { return JSON.parse(localStorage.getItem("krollion-board-" + day)) || []; } catch (e) { return []; } }

  function list(day) {
    if (!online) return Promise.resolve(local(day).sort(function (a, b) { return b.points - a.points; }));
    return fetch(SUPABASE_URL + "/rest/v1/scores?day=eq." + day + "&select=name,points&order=points.desc,created_at.asc&limit=2000",
      { headers: { apikey: SUPABASE_KEY, Authorization: "Bearer " + SUPABASE_KEY } })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) { var seen = {}; return rows.filter(function (x) { if (seen[x.name]) return false; seen[x.name] = 1; return true; }); });
  }

  function submit(day, name, points) {
    name = String(name).trim().slice(0, 20);
    if (!name) return Promise.resolve();
    localStorage.setItem("krollion-name", name);
    localStorage.setItem("krollion-sent-" + day, "1");
    if (!online) {
      var l = local(day).filter(function (x) { return x.name !== name; }); l.push({ name: name, points: points });
      localStorage.setItem("krollion-board-" + day, JSON.stringify(l));
      return Promise.resolve();
    }
    return fetch(SUPABASE_URL + "/rest/v1/scores", {
      method: "POST",
      headers: { apikey: SUPABASE_KEY, Authorization: "Bearer " + SUPABASE_KEY, "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({ day: day, name: name, points: points })
    });
  }

  return {
    online: online,
    list: list,
    submit: submit,
    sent: function (day) { return localStorage.getItem("krollion-sent-" + day) === "1"; },
    name: function () { return localStorage.getItem("krollion-name") || ""; }
  };
})();

// Vægte til fordelingskurven. Gemmes i samme tabel med negative dage, så toplisterne ikke ser dem:
// dagens tur d har nøglen -100000-d, unlimited-pakke k har nøglen -(k+1).
window.KrollionDist = (function () {
  "use strict";
  var cfg = window.KROLLION_CONFIG || {}, url = cfg.SUPABASE_URL, key = cfg.SUPABASE_KEY, online = !!(url && key);
  var H = { apikey: key, Authorization: "Bearer " + key };
  function local(k) { try { return JSON.parse(localStorage.getItem("krollion-dist-" + k)) || []; } catch (e) { return []; } }
  return {
    add: function (k, points) {
      if (k == null) return;
      var l = local(k); l.push(points); localStorage.setItem("krollion-dist-" + k, JSON.stringify(l.slice(-50)));
      if (online) fetch(url + "/rest/v1/scores", { method: "POST", headers: Object.assign({ "Content-Type": "application/json", Prefer: "return=minimal" }, H),
        body: JSON.stringify({ day: k, name: "vægt", points: points }) }).catch(function () {});
    },
    get: function (k) {
      if (!online) return Promise.resolve(local(k));
      return fetch(url + "/rest/v1/scores?day=eq." + k + "&select=points&limit=10000", { headers: H })
        .then(function (r) { return r.ok ? r.json() : []; })
        .then(function (rows) { return rows.map(function (x) { return x.points; }); })
        .catch(function () { return local(k); });
    }
  };
})();
