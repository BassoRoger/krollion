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
    if (!online) return Promise.resolve(local(day).sort(function (a, b) { return b.points - a.points; }).slice(0, 10));
    return fetch(SUPABASE_URL + "/rest/v1/scores?day=eq." + day + "&select=name,points&order=points.desc,created_at.asc&limit=50",
      { headers: { apikey: SUPABASE_KEY, Authorization: "Bearer " + SUPABASE_KEY } })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) { var seen = {}; return rows.filter(function (x) { if (seen[x.name]) return false; seen[x.name] = 1; return true; }).slice(0, 10); });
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
