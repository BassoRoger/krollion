// Skins: låses op af, hvor mange dage i træk man har åbnet spillet (gemt på enheden)
window.KrollionSkins = (function () {
  var LIST = [
    { id: "patte",  name: "Pattegris",       days: 1,   desc: "Lille og lyserød" },
    { id: "mudder", name: "Mudderso",        days: 3,   desc: "Dækket af mudder", tint: "mud" },
    { id: "vild",   name: "Vildsvin",        days: 5,   desc: "Brun pels og stødtænder", tint: "boar" },
    { id: "cool",   name: "Solbrillegris",   days: 7,   desc: "Solbriller og guldkæde", acc: ["sunglasses", "chain"] },
    { id: "bonde",  name: "Bondegris",       days: 10,  desc: "Stråhat på hovedet", acc: ["hat"] },
    { id: "skater", name: "Skatergris",      days: 14,  desc: "Kasket og skateboard", acc: ["cap", "skateboard"] },
    { id: "rocker", name: "Rockergris",      days: 21,  desc: "El-guitar på ryggen", acc: ["guitar", "sunglasses"] },
    { id: "astro",  name: "Astronautgris",   days: 30,  desc: "Glaskuppel og rumdragt", acc: ["helmet"] },
    { id: "konge",  name: "Kongegris",       days: 50,  desc: "Krone og kappe", acc: ["cape", "crown"] },
    { id: "guld",   name: "Guldgrisen",      days: 100, desc: "Massivt guld", tint: "gold" }
  ];
  var KEY = "krollion-streak", SKEY = "krollion-skin";
  function today() { var d = new Date(); return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5); }
  function read() { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; } }
  function visit() {
    var t = today(), s = read() || { last: t - 1, count: 0, best: 0 };
    if (s.last === t) return s;
    s.count = s.last === t - 1 ? s.count + 1 : 1;
    s.last = t; s.best = Math.max(s.best, s.count);
    localStorage.setItem(KEY, JSON.stringify(s));
    return s;
  }
  function streak() { return read() || { count: 0, best: 0 }; }
  function unlocked(sk) { return streak().best >= sk.days; }
  function current() {
    var id = localStorage.getItem(SKEY), sk = LIST.filter(function (x) { return x.id === id; })[0];
    return sk && unlocked(sk) ? sk : LIST[0];
  }
  function choose(id) { localStorage.setItem(SKEY, id); return current(); }
  return { LIST: LIST, visit: visit, streak: streak, unlocked: unlocked, current: current, choose: choose };
})();
