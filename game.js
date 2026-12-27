(function () {
  "use strict";

  var ROUND_SIZE = 7;
  var SECONDS = 25;
  var LAUNCH = new Date(2026, 11, 18); // dag 1
  var PRICE = "30 kr.";
  var RERUN_PRICE = "5 kr.";
  // Stripe-betalingslink til en ny daglig tur. Knappen er skjult, så længe linket er tomt.
  // Sæt "https://buy.stripe.com/dRmcMXfXF45x9rM2TcdEs01" ind, når funktionen verify-rerun ligger i Supabase.
  var RERUN_LINK = "";
  var STRIPE_LINK = "https://buy.stripe.com/dRm9ALeTB0Tl5bwdxQdEs00";

  // Sjældenhed: andelen af spillere med samme svar.
  var TIERS = [
    { min: 8,   name: "Regnorm",              pts: 10,  sub: "Det svarede næsten alle",
      flavor: "Grisen gnasker en enkelt kornspire og går videre." },
    { min: 2,   name: "Pattegris",            pts: 30,  sub: "Lidt ud over det sædvanlige",
      flavor: "En god mundfuld. Grisen slår et lille smæld med halen." },
    { min: 0.5, name: "Sjælden",              pts: 60,  sub: "Det tænkte få på",
      flavor: "Grisen finder et helt æble og bliver synligt rundere." },
    { min: 0,   name: "Guldgris",             pts: 85,  sub: "Næsten ingen svarede det",
      flavor: "Grisen tømmer et trug. Bukseknappen ville springe, hvis den havde bukser." },
    { min: -1,  name: "En ud af en krøllion", pts: 100, sub: "Du har en krøllet hjerne", top: true,
      flavor: "Halen krøller, hjernen krøller. Ingen andre tænkte på det." }
  ];

  var CURVE = { mean: 240, sd: 115, max: ROUND_SIZE * 100 };   // startgæt, før der er rigtige vægte

  // Når dagenes spørgsmål skifter, slettes gamle resultater for dagene én gang, så alle kan spille dag 1 igen.
  // Unlimited, skins, streak og navn bliver liggende. Hæv tallet næste gang spørgsmålene for dagene skifter.
  (function () {
    var QVER = "4";
    try {
      if (localStorage.getItem("krollion-qver") === QVER) return;
      Object.keys(localStorage).forEach(function (k) { if (/^krollion-(day|sent|board|dist|claimed)-/.test(k)) localStorage.removeItem(k); });
      localStorage.setItem("krollion-qver", QVER);
    } catch (e) {}
  })();
  var POOL = window.KROLLION_QUESTIONS.map(parseQuestion);
  // Pakkerne læses først, når de skal spilles, så siden starter hurtigt selv med store svarlister
  var PACKS = [];
  (window.KROLLION_PACKS || []).forEach(function (p, k) {
    var klar = null;
    Object.defineProperty(PACKS, k, { enumerable: true, get: function () { return klar || (klar = p.map(parseQuestion)); } });
  });
  var RAW_BY_Q = {};
  window.KROLLION_QUESTIONS.concat.apply(window.KROLLION_QUESTIONS, window.KROLLION_PACKS || []).forEach(function (x) { RAW_BY_Q[x.q] = x; });
  var ui = document.getElementById("ui");
  var hudEl = document.getElementById("hud");
  var modal = document.getElementById("modal");
  var state = null, timerId = null;
  var SND = window.KrollionSound;
  (function () {
    var b = document.getElementById("sound-btn");
    var SPK = '<path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/>';
    var ON = SPK + '<path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>';
    var OFF = SPK + '<path d="M15.5 9.5l5 5M20.5 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>';
    var draw = function () {
      b.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">' + (SND.isMuted() ? OFF : ON) + '</svg>';
      b.setAttribute("aria-label", SND.isMuted() ? "Slå lyden til" : "Slå lyden fra");
    };
    b.onclick = function () { SND.toggle(); draw(); SND.play("click"); };
    draw();
  })();

  // ---------- menu i venstre side og Mine tal i højre side ----------
  (function () {
    var drawer = document.getElementById("drawer"), shade = document.getElementById("drawer-shade"), btn = document.getElementById("menu-btn");
    // mens menuen eller et vindue er åbent, skjules slagtesedlen bagved og kommer tilbage ved luk
    var syncCover = function () { document.body.classList.toggle("covered", !drawer.hidden || !modal.hidden); };
    new MutationObserver(syncCover).observe(drawer, { attributes: true, attributeFilter: ["hidden"] });
    new MutationObserver(syncCover).observe(modal, { attributes: true, attributeFilter: ["hidden"] });
    function open(on) { drawer.hidden = !on; shade.hidden = !on; btn.setAttribute("aria-expanded", on ? "true" : "false"); requestAnimationFrame(function () { drawer.classList.toggle("open", on); }); }
    btn.onclick = function () { open(drawer.hidden); };
    shade.onclick = document.getElementById("drawer-close").onclick = function () { open(false); };
    drawer.querySelectorAll("[data-go]").forEach(function (b) {
      b.onclick = function () {
        open(false);
        var go = b.getAttribute("data-go");
        if (go === "settings") return openSettings();
        if (go === "play") return showStart();
        if (go === "stats") return info("Mine tal", statsHtml());
        if (go === "account") return openAccount();
        if (go === "howto") return info("Sådan spiller du", howtoHtml());
        if (go === "archive") return hasUnlimited() ? document.getElementById("archive-link") ? document.getElementById("archive-link").click() : info("Arkiv", archiveList()) : openBuy();
        if (go === "board") {
          info("Dagens tungeste grise", '<ol class="board" id="board"><li class="muted">Henter listen ...</li></ol>');
          return renderBoard({ day: dayNumber(), total: -1 });
        }
        if (go === "unlimited") return hasUnlimited() ? playUnlimited() : openBuy();
        info(b.textContent, go === "howto" ? howtoHtml() : '<p>Kommer snart.</p>');
      };
    });
    KrollionSkins.visit();
    KrollionScene.setSkin(KrollionSkins.current());
    document.getElementById("skins-btn").onclick = openSkins;
    document.getElementById("stats-btn").onclick = function () {
      info("Dagens tungeste grise", '<ol class="board" id="board"><li class="muted">Henter listen ...</li></ol>');
      renderBoard({ day: dayNumber(), total: -1 });
    };
    document.getElementById("settings-btn").onclick = openSettings;
    KrollionSettings.apply();
  })();

  function openSettings() {
    var u = KrollionAuth.user();
    modal.innerHTML = '<div class="card settings"><div class="set-head"><div><div class="kicker">Krøllion</div><h2>Indstillinger</h2></div>' +
      '<button class="corner-btn" id="close" type="button">Luk</button></div>' +
      KrollionSettings.LIST.map(function (it) {
        var on = !!KrollionSettings.get(it[0]);
        return '<div class="set-row"><div><b>' + it[1] + '</b><p>' + it[2] + '</p></div>' +
          '<button class="toggle' + (on ? ' on' : '') + '" type="button" role="switch" aria-checked="' + on + '" data-key="' + it[0] + '"><span>' + (on ? 'Til' : 'Fra') + '</span></button></div>';
      }).join("") +
      '<div class="set-sec">Konto og køb</div>' +
      (u ? '<p class="small">Logget ind som <b>' + esc(u.email || "Google-bruger") + '</b>. Dine resultater og køb følger med på alle dine enheder.</p>' +
           '<button class="btn wide" id="signout" type="button">Log ud</button>'
         : '<p class="small muted">Log ind, så dine resultater, din daglige tur og dine køb følger med på alle dine enheder.</p>' +
           '<button class="btn google wide" id="signin" type="button"><span class="g">G</span> Forbind med Google</button>') +
      '</div>';
    modal.hidden = false;
    document.getElementById("close").onclick = function () { modal.hidden = true; };
    Array.prototype.forEach.call(modal.querySelectorAll(".toggle"), function (b) {
      b.onclick = function () {
        var k = b.getAttribute("data-key"), on = !KrollionSettings.get(k);
        KrollionSettings.set(k, on); SND.play("click");
        b.classList.toggle("on", on); b.setAttribute("aria-checked", on); b.firstChild.textContent = on ? "Til" : "Fra";
      };
    });
    var si = document.getElementById("signin"), so = document.getElementById("signout");
    if (si) si.onclick = function () {
      if (!KrollionAuth.ready) { info("Google-login", '<p>Google-login er bygget, men mangler en Supabase-konto. Når config.js er udfyldt, virker knappen.</p>'); return; }
      KrollionAuth.signIn();
    };
    if (so) so.onclick = function () { KrollionAuth.signOut().then(openSettings); };
  }

  function openSkins() {
    var st = KrollionSkins.streak(), cur = KrollionSkins.current();
    var html = '<p class="skin-streak"><b>' + st.count + '</b> dage i træk. Bedste: ' + st.best + '.</p><div class="skin-grid">' +
      KrollionSkins.LIST.map(function (sk) {
        var open = KrollionSkins.unlocked(sk);
        return '<button class="skin' + (sk.id === cur.id ? ' on' : '') + (open ? '' : ' locked') + '" data-skin="' + sk.id + '"' + (open ? '' : ' disabled') + '>' +
          '<canvas class="skin-pic" width="150" height="96" data-pic="' + sk.id + '"></canvas><b>' + esc(sk.name) + '</b><small>' + (open ? esc(sk.desc) : sk.days + ' dage i træk') + '</small></button>';
      }).join('') + '</div>';
    info("Skins", html);
    var drawPics = function () { modal.querySelectorAll("canvas[data-pic]").forEach(function (cv) {
      KrollionScene.preview(KrollionSkins.LIST.filter(function (x) { return x.id === cv.dataset.pic; })[0], cv);
    }); };
    drawPics(); setTimeout(drawPics, 400);
    modal.querySelectorAll(".skin[data-skin]").forEach(function (b) {
      b.onclick = function () { KrollionScene.setSkin(KrollionSkins.choose(b.dataset.skin)); openSkins(); };
    });
  }
  function info(title, body) {
    modal.innerHTML = '<div class="card"><h2 style="margin-top:0">' + esc(title) + '</h2>' + body +
      '<div class="row"><button class="btn ghost" id="close">Luk</button></div></div>';
    modal.hidden = false;
    document.getElementById("close").onclick = function () { modal.hidden = true; };
  }
  // ---------- konto: Google-status og spillerens tal ----------
  var CHECK = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="square"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  function accountStats() {
    var days = 0, sum = 0, best = 0;
    for (var d = 1; d <= dayNumber(); d++) {
      var r = store("krollion-day-" + d);
      if (r) { days++; sum += weight(r.total); best = Math.max(best, weight(r.total)); }
    }
    var st = KrollionSkins.streak(), skin = KrollionSkins.current();
    var cell = function (v, l) { return '<div><b>' + v + '</b><small>' + l + '</small></div>'; };
    return '<div class="stats acct-stats">' +
      cell(st.count + (st.count === 1 ? " dag" : " dage"), "Streak nu") +
      cell(st.best + (st.best === 1 ? " dag" : " dage"), "Bedste streak") +
      cell(best ? best + " kg" : "Ingen", "Tungeste gris") +
      cell(days, "Dage spillet") +
      cell(days ? Math.round(sum / days) + " kg" : "Ingen", "Gennemsnit") +
      cell(esc(skin.name), "Dit skin") + '</div>' +
      (hasUnlimited() ? '<p class="acct-line">' + CHECK + 'Unlimited er låst op</p>' : '');
  }
  function openAccount() {
    var A = window.KrollionAuth, u = A && A.user && A.user();
    var head;
    if (u) {
      var m = u.user_metadata || {}, name = m.full_name || m.name || u.email;
      head = '<div class="acct-head">' + (m.avatar_url ? '<img class="acct-pic" src="' + esc(m.avatar_url) + '" alt="" referrerpolicy="no-referrer">' : '<div class="acct-pic"></div>') +
        '<div><b>' + esc(name) + '</b><small>' + esc(u.email || "") + '</small></div></div>' +
        '<p class="acct-status on">' + CHECK + 'Forbundet med Google</p>';
    } else {
      head = '<p class="acct-status off">Ikke forbundet. Forbind med Google for at gemme dine tal og dit køb på tværs af enheder.</p>' +
        (A && A.ready ? '<button class="btn pink wide" id="acct-in">Forbind med Google</button>' : '');
    }
    var lic = localStorage.getItem("krollion-license");
    modal.innerHTML = '<div class="card acct"><h2 style="margin-top:0">Min konto</h2>' + head + accountStats() + (lic ? licenseBox(lic) : '') +
      '<div class="row">' + (u ? '<button class="btn ghost" id="acct-out">Log ud</button>' : '') + '<button class="btn ghost" id="close">Luk</button></div></div>';
    modal.hidden = false;
    document.getElementById("close").onclick = function () { modal.hidden = true; };
    var bi = document.getElementById("acct-in"), bo = document.getElementById("acct-out");
    if (bi) bi.onclick = function () { A.signIn(); };
    if (bo) bo.onclick = function () { A.signOut().then(openAccount); };
    wireLicense();
  }
  if (window.KrollionAuth) KrollionAuth.onChange(function (u) {
    var sub = document.getElementById("account-sub");
    if (sub) sub.textContent = u ? "Forbundet med Google" : "Google og dine tal";
  });

  function howtoHtml() {
    return '<ul class="rules"><li>7 spørgsmål om dagen, de samme for alle.</li><li>25 sekunder til hvert. Forkert gæt? Prøv igen.</li>' +
      '<li>Regnorm giver 2 kg, Pattegris 6, Sjælden 12, Guldgris 17.</li><li>Kun det allersjældneste svar er En ud af en krøllion og giver 20 kg.</li></ul>';
  }
  function statsHtml() {
    var rows = [];
    for (var d = 1; d <= dayNumber(); d++) { var r = store("krollion-day-" + d); if (r) rows.push(weight(r.total)); }
    if (!rows.length) return '<p>Du har ikke vejet en gris endnu.</p>';
    var best = Math.max.apply(null, rows), avg = Math.round(rows.reduce(function (a, b) { return a + b; }, 0) / rows.length);
    return '<div class="stats"><div><b>' + rows.length + '</b><small>Dage spillet</small></div><div><b>' + avg + ' kg</b><small>Gennemsnit</small></div><div><b>' + best + ' kg</b><small>Tungeste gris</small></div></div>';
  }


  // ---------- data ----------

  function parseQuestion(raw) {
    return {
      q: raw.q,
      verb: raw.b === "verb",
      nej: raw.nej ? " " + raw.nej + " " : "",
      answers: markTop(raw.a.map(function (s) {
        var i = s.lastIndexOf(":");
        var star = s.charAt(0) === "*";
        var names = s.slice(star ? 1 : 0, i).split("|");
        return { name: names[0], keys: names.map(norm), pct: parseFloat(s.slice(i + 1)), star: star };
      }))
    };
  }

  function markTop(list) {
    var top = list.filter(function (a) { return a.star; })[0] ||
      list.reduce(function (a, b) { return b.pct < a.pct ? b : a; });
    top.top = true;
    return list;
  }

  function norm(s) {
    return s.toLowerCase()
      .replace(/æ/g, "ae").replace(/ø/g, "oe").replace(/å/g, "aa")
      .normalize("NFD").replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9 ]/g, " ")
      .replace(/^(the|en|et|prins|prinsesse) /, "")
      .replace(/\s+/g, " ").trim();
  }

  function lev(a, b) {
    var m = a.length, n = b.length, d = [], i, j;
    for (i = 0; i <= m; i++) d[i] = [i];
    for (j = 0; j <= n; j++) d[0][j] = j;
    for (i = 1; i <= m; i++) for (j = 1; j <= n; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[m][n];
  }

  // Spørgsmål med "nej" (dag 31 og frem): rigtigt stavede ord, der ellers ville gå for en slåfejl ("drage" er ikke "krage"), og negative tal.
  function afvist(question, input) {
    return !!question.nej && (/^\s*-\s*\d/.test(input) || question.nej.indexOf(" " + norm(input) + " ") >= 0);
  }

  function judge(question, input) {
    var x = norm(input || "");
    if (!x || afvist(question, input)) return null;
    var best = null, bestDist = 99;
    question.answers.forEach(function (ans) {
      ans.keys.forEach(function (k) {
        var dist = k === x ? 0 : lev(k, x);
        var allowed = k.length >= 8 ? 2 : k.length >= 4 ? 1 : 0;
        if (dist <= allowed && dist < bestDist) { best = ans; bestDist = dist; }
      });
    });
    if (!best && question.verb && x.indexOf(" ") > 0) {   // "at spise slik" tæller som "spise"
      var ord = x.replace(/^(at|man|jeg|han|du|vi) /, "").split(" ")[0];
      best = question.answers.filter(function (ans) { return ans.keys.indexOf(ord) >= 0; })[0] || null;
    }
    if (!best && question.nej) {   // "i bussen" tæller som "bussen", "mine nøgler" som "nøgler"
      var kort = x.replace(/^(i|paa|til|hos|ved|min|mit|mine|den|det) /, "");
      if (kort !== x) return judge(question, kort);
    }
    return best;
  }

  // Forslag, når svaret er tæt på, men ikke tæt nok til at blive godkendt direkte.
  function suggest(question, input) {
    var x = norm(input || "");
    if (x.length < 3 || afvist(question, input)) return null;
    var xt = x.split(" ").filter(function (w) { return w.length >= 3; });
    var best = null, bestScore = 0;
    question.answers.forEach(function (ans) {
      ans.keys.forEach(function (k) {
        var score = 0;
        var d = lev(k, x), ratio = d / Math.max(k.length, x.length);
        if (d <= 3 && ratio <= 0.34) score = 1 - ratio;
        if (x.length >= 4 && k.indexOf(x) === 0 && x.length >= k.length * 0.5) score = Math.max(score, 0.7);
        var kt = k.split(" ");
        if (kt.length > 1 && xt.some(function (w) { return w.length >= 4 && kt.indexOf(w) >= 0; })) score = Math.max(score, 0.6);
        // ved lige score vælges det mest almindelige svar, fordi det oftest er det, spilleren mener
        if (score > bestScore || (score === bestScore && score > 0 && best && ans.pct > best.pct)) { best = ans; bestScore = score; }
      });
    });
    return bestScore >= 0.6 ? best : null;
  }

  // Kun ét svar pr. spørgsmål er "En ud af en krøllion": det sjældneste, eller det der er markeret med * i spørgsmålet.
  // Alle andre rangeres efter hvor mange der svarede det.
  function tierFor(pct, isTop) {
    if (isTop) return TIERS[TIERS.length - 1];
    for (var i = 0; i < TIERS.length - 1; i++) if (pct >= TIERS[i].min) return TIERS[i];
    return TIERS[TIERS.length - 2];
  }
  // Sjældenheden følger spillerne: andelen blandes af startgættet (vægt som PRIOR_N svar) og de rigtige svar.
  // Jo flere der siger et ord, jo mindre sjældent bliver det.
  var PRIOR_N = 40, COUNTS = {};
  function livePct(q, ans) {
    var c = COUNTS[q.q];
    if (!c || !c.total) return ans.pct;
    var n = c.map[ans.name] || 0;
    return (ans.pct / 100 * PRIOR_N + n) / (PRIOR_N + c.total) * 100;
  }
  function liveTop(q, ans) {
    if (!ans.top) return false;
    var c = COUNTS[q.q];   // krøllion-svaret mister titlen, hvis mere end 1 % af spillerne har sagt det
    return !c || !c.total || (c.map[ans.name] || 0) / c.total <= 0.01;
  }
  function loadCounts(q) {
    var cfg = window.KROLLION_CONFIG || {};
    if (!cfg.SUPABASE_URL || COUNTS[q.q]) return;
    fetch(cfg.SUPABASE_URL + "/rest/v1/answer_counts?qk=eq." + encodeURIComponent(q.q) + "&select=ans,n&limit=5000",
      { headers: { apikey: cfg.SUPABASE_KEY, Authorization: "Bearer " + cfg.SUPABASE_KEY } })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) { var m = {}, t = 0; rows.forEach(function (x) { m[x.ans] = x.n; t += x.n; }); COUNTS[q.q] = { map: m, total: t }; })
      .catch(function () {});
  }
  function countAnswer(q, name) {
    var cfg = window.KROLLION_CONFIG || {};
    if (!cfg.SUPABASE_URL) return;
    fetch(cfg.SUPABASE_URL + "/rest/v1/rpc/count_answer", { method: "POST",
      headers: { apikey: cfg.SUPABASE_KEY, Authorization: "Bearer " + cfg.SUPABASE_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ q: q.q, a: name }) }).catch(function () {});
  }
  // Niveauet afgøres af, hvor stor en del af spillerne der svarer noget mere almindeligt end dig.
  // Under 50 % er Regnorm, under 80 % Pattegris, under 93 % Sjælden, resten Guldgris.
  var CUM = [50, 80, 93];
  function tierOf(ans, q) {
    var top = q ? liveTop(q, ans) : ans.top;
    if (top) return TIERS[TIERS.length - 1];
    if (!q || !q.answers) return tierFor(ans.pct, false);
    var p = livePct(q, ans), above = 0;
    q.answers.forEach(function (a) { if (a !== ans) { var x = livePct(q, a); if (x > p) above += x; } });
    for (var i = 0; i < CUM.length; i++) if (above < CUM[i]) return TIERS[i];
    return TIERS[TIERS.length - 2];
  }
  function tierByName(name) { for (var i = 0; i < TIERS.length; i++) if (TIERS[i].name === name) return i; return -1; }

  function dayNumber() {
    var now = new Date();
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.max(1, Math.round((today - LAUNCH) / 864e5) + 1);
  }
  // Dagens tur tager pakke 30, 29, 28 ... bagud fra pakke 30 (dag 1 = pakke 30). Dag 31 er pakke 55, dag 32 pakke 56 og så frem.
  // Unlimited bruger de pakker, der ikke er dagens tur i dag eller senere: de tidligere dages og
  // nye pakker lagt nederst i packs.js (pakke 31 og frem). Så ser ingen dagens spørgsmål før tid.
  var DAILY_START = 29;   // indeks for pakke 30
  var DAG31 = 54;         // indeks for pakke 55
  function dailyPackIndex(day) { return day <= DAILY_START + 1 ? DAILY_START + 1 - day : DAG31 + day - DAILY_START - 2; }
  function dailySet(day) {
    var k = dailyPackIndex(day);
    if (k >= 0 && PACKS[k]) return PACKS[k];
    var out = [];   // ingen pakke tilbage: fast valg fra den gamle pulje ud fra dagens nummer
    for (var i = 0; i < ROUND_SIZE; i++) out.push(POOL[((day * 2654435761 + i * 40503) >>> 0) % POOL.length]);
    return out;
  }
  // Unlimited spiller faste pakker på 7 i rækkefølge og starter forfra efter den sidste
  function unlimitedPacks() {
    var d = dayNumber(), out = [];
    for (var k = 0; k < PACKS.length; k++) {
      var dag = k >= DAG31 ? k - DAG31 + DAILY_START + 2 : DAILY_START + 1 - k;   // 0 eller lavere: pakken er aldrig dagens tur
      if (dag < d) out.push(k);
    }
    return out.length ? out : [PACKS.length - 1];
  }
  function unlimitedCount() { return unlimitedPacks().length; }
  function nextPack() { var l = unlimitedPacks(); return PACKS.length ? l[(store("krollion-pack-next") || 0) % l.length] : -1; }
  function playUnlimited() {
    var k = nextPack();
    if (k < 0) return;
    startRound(PACKS[k], "unlimited", null, k);
  }

  function store(key, val) {
    try {
      if (val === undefined) return JSON.parse(localStorage.getItem(key));
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) { return null; }
  }
  function hasUnlimited() { return store("krollion-unlimited") === true; }

  // ---------- Unlimited-licens: en kode fra serveren, der kan gemmes som link eller på en Google-konto ----------
  function licenseCall(body, fn) {
    var cfg = window.KROLLION_CONFIG || {};
    if (!cfg.SUPABASE_URL) return Promise.resolve({});
    var tok = window.KrollionAuth && KrollionAuth.user() ? KrollionAuth.token() : Promise.resolve(null);
    return tok.then(function (t) {
      return fetch(cfg.SUPABASE_URL + "/functions/v1/" + (fn || "verify-purchase"), { method: "POST",
        headers: { apikey: cfg.SUPABASE_KEY, Authorization: "Bearer " + (t || cfg.SUPABASE_KEY), "Content-Type": "application/json" },
        body: JSON.stringify(body) }).then(function (r) { return r.ok ? r.json() : r.json().then(function (e) { return { error: e.error }; }); });   // Supabases fejlsvar har også et felt, der hedder code
    }).catch(function () { return {}; });
  }
  function licenseLink(code) { return location.origin + "/?k=" + code; }
  function gotLicense(code) { store("krollion-unlimited", true); localStorage.setItem("krollion-license", code); }
  function licenseBox(code) {
    var u = window.KrollionAuth && KrollionAuth.user();
    return '<div class="lic"><p class="small">Dit Unlimited-link. Gem det, så kan du låse Unlimited op på enhver enhed uden login:</p>' +
      '<div class="row"><input class="answer" id="lic-link" readonly value="' + esc(licenseLink(code)) + '"><button class="btn" id="lic-copy">Kopiér</button></div>' +
      (navigator.share ? '<button class="btn wide" id="lic-share">Gem link i Noter eller send til dig selv</button>' : '') +
      (u ? '<p class="acct-status on">' + CHECK + 'Gemt på din Google-konto</p>'
         : '<button class="btn pink wide" id="lic-google">Gem på min Google-konto</button>') + '</div>';
  }
  function wireLicense() {
    var c = document.getElementById("lic-copy"), g = document.getElementById("lic-google"), f = document.getElementById("lic-link");
    if (c) c.onclick = function () { f.select(); (navigator.clipboard ? navigator.clipboard.writeText(f.value) : Promise.resolve(document.execCommand("copy"))).then(function () { c.textContent = "Kopieret"; }); };
    if (g) g.onclick = function () { KrollionAuth.signIn(); };
    var sh = document.getElementById("lic-share");
    if (sh) sh.onclick = function () { navigator.share({ title: "Krøllion Unlimited", text: "Mit Krøllion Unlimited-link", url: f.value }).catch(function () {}); };
  }
  function showLicense(code, title) {
    modal.innerHTML = '<div class="card"><h2 style="margin-top:0">' + esc(title) + '</h2>' + licenseBox(code) +
      '<div class="row"><button class="btn ghost" id="close">Spil Unlimited</button></div></div>';
    modal.hidden = false; wireLicense();
    document.getElementById("close").onclick = function () { modal.hidden = true; playUnlimited(); };
  }
  // Et køb åbner først, når serveren har set betalingen hos Stripe.
  // Kvitteringen ligger i browseren imens, så et netudfald ikke koster spilleren købet.
  function checkPayment(p) {
    var rerun = p.paid === "rerun";
    store("krollion-betaling", p);
    info("Tjekker betalingen", "<p>Det tager et øjeblik.</p>");
    licenseCall(rerun ? { cs: p.cs, id: p.id } : { cs: p.cs }, rerun ? "verify-rerun" : "").then(function (r) {
      if (rerun ? r.ok !== true : !r.code || r.valid === false) {
        info("Betalingen er ikke bekræftet", '<p>Har du betalt, så prøv igen om lidt. Virker det stadig ikke, så skriv til os. Adressen står i <a href="betingelser.html">betingelserne</a>.</p>' +
          '<div class="row"><button class="btn pink" id="pay-again">Prøv igen</button></div>');
        document.getElementById("pay-again").onclick = function () { checkPayment(p); };
        return;
      }
      localStorage.removeItem("krollion-betaling");
      if (rerun) { modal.hidden = true; return startRound(dailySet(p.day), "daily", p.day); }
      gotLicense(r.code); showLicense(r.code, "Tak for købet");
    });
  }
  // logget ind: knyt en gemt kode til kontoen, eller hent kontoens kode på en ny enhed
  if (window.KrollionAuth) KrollionAuth.onChange(function (u) {
    if (!u) return;
    var mine = localStorage.getItem("krollion-license");
    licenseCall(mine ? { code: mine } : {}).then(function (r) { if (r && r.code && (r.valid !== false)) gotLicense(r.code); });
  });

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; });
  }
  function fmtPct(p) { return (p < 1 ? String(p).replace(".", ",") : Math.round(p)) + " %"; }
  function total() { return state ? state.picks.reduce(function (s, p) { return s + p.pts; }, 0) : 0; }
  // Fast kilo pr. niveau: Regnorm 2, Pattegris 6, Sjælden 12, Guldgris 17, krøllion 20. Grisen starter på 30 kg.
  var START_KG = 30;
  function kg(points) { return Math.round(points / 5); }
  function weight(points) { return START_KG + kg(points); }

  // ---------- topbjælke ----------

  function hud() {
    hudEl.hidden = false;
    var t = total();
    document.getElementById("hud-dist").textContent = weight(t) + " kg";
    document.getElementById("hud-q").textContent = state && state.i < ROUND_SIZE ? "Spørgsmål " + (state.i + 1) + " af " + ROUND_SIZE : "";
    var html = "";
    for (var i = 0; i < ROUND_SIZE; i++) {
      var p = state && state.picks[i];
      var cls = p ? "t" + (p.pct === undefined ? 0 : tierByName(p.tier) + 1) : (state && i === state.i ? "now" : "");
      html += '<li class="' + cls + '"></li>';
    }
    document.getElementById("pips").innerHTML = html;
  }

  // ---------- udfordring: linket ?ven=dag-point viser en vens vægt ----------

  // shortcut: husker kun den seneste vens gris, lav en liste, hvis flere venner skal kunne følges
  function friend() { var v = store("krollion-ven"); return v && v.on === dayNumber() ? v : null; }
  function friendCard() {
    var v = friend();
    if (!v) return "";
    return '<p class="card ven-card">Din vens gris vejede <b>' + weight(v.total) + ' kg</b>' +
      (v.day === dayNumber() ? '. Kan du slå den?' : ' på dag ' + v.day + '. Kan du slå den i dag?') + '</p>';
  }
  function friendNote(r) {
    var v = r.mode === "daily" && r.day === dayNumber() && friend();
    if (!v) return "";
    var d = weight(r.best || r.total) - weight(v.total);
    return '<p class="best-note' + (d > 0 ? ' up' : '') + '">' + (d > 0 ? 'Du slår din ven. Din gris er ' + d + ' kg tungere.' :
      d < 0 ? 'Din ven fører. Din gris mangler ' + -d + ' kg.' : 'Dødt løb. Jeres grise vejer det samme.') + '</p>';
  }

  // ---------- i morgen: dage i træk, næste skin og tid til midnat ----------

  function nextSkin() { return KrollionSkins.LIST.filter(function (sk) { return !KrollionSkins.unlocked(sk); })[0]; }
  function days(n) { return n + (n === 1 ? "\u00a0dag" : "\u00a0dage"); }
  function streakText() {
    var n = KrollionSkins.streak().count, next = nextSkin();
    return days(n) + " i træk." + (next ? " " + next.name + " låses op om " + days(next.days - n) + "." : "");
  }
  function tomorrowBox() {
    return '<div class="morgen">' + (nextSkin() ? '<canvas class="skin-pic" id="next-skin" width="150" height="96" aria-hidden="true"></canvas>' : '') +
      '<div><div class="kicker" id="ned-h">Næste tur om</div><b class="ned" id="ned"></b><p class="small muted">' + streakText() + '</p></div></div>';
  }
  var tomorrowId = null;
  function runTomorrow() {
    var draw = function () { var cv = document.getElementById("next-skin"); if (cv) KrollionScene.preview(nextSkin(), cv); };
    draw(); setTimeout(draw, 400);
    var day = dayNumber();
    var tick = function () {
      var el = document.getElementById("ned"), now = new Date();
      if (!el) { clearInterval(tomorrowId); return; }
      if (dayNumber() !== day) {   // siden stod åben hen over midnat
        clearInterval(tomorrowId);
        document.getElementById("ned-h").textContent = "Ny gris er klar";
        el.outerHTML = '<button class="btn pink" id="new-day">Spil dagens tur</button>';
        document.getElementById("new-day").onclick = function () { location.reload(); };
        return;
      }
      var s = Math.ceil((new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now) / 1000);
      el.textContent = [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(function (n) { return (n < 10 ? "0" : "") + n; }).join(":");
    };
    clearInterval(tomorrowId); tick(); tomorrowId = setInterval(tick, 1000);
  }

  // ---------- start ----------

  function showStart() {
    var day = dayNumber();
    var saved = store("krollion-day-" + day);
    if (saved) { if (saved.stage === "choice") showVerdict(saved, true); else showResult(saved, true); return; }
    hudEl.hidden = true;
    KrollionScene.jumpTo(0);
    ui.innerHTML =
      '<div class="title-screen">' +
      '<header class="title-top">' +
      '<h1 class="logo-big">KRØLLION</h1>' +
      '<p class="title-sub">Den daglige gris</p>' +
      '<p class="title-line">' + ROUND_SIZE + ' spørgsmål · ' + SECONDS + ' sekunder hver · sjældne svar giver tunge grise</p>' +
      (KrollionSkins.streak().count > 1 ? '<p class="title-line">' + streakText() + '</p>' : '') +
      '</header>' +
      '<div class="title-bottom">' + friendCard() +
      '<button class="start-btn" id="go">Send grisen af sted</button>' +
      '<div class="start-links">' +
      '<button class="link-btn" type="button" id="howto-link">Sådan spiller du</button>' +
      '<span class="grow"></span>' +
      '<button class="link-btn box" type="button" id="archive-link">Arkiv</button>' +
      '<button class="link-btn box" type="button" id="unl-link">Unlimited</button>' +
      '</div>' +
      '<p class="legal"><a href="regler.html">Regler</a> · <a href="om.html">Om spillet</a> · <a href="arkiv/">Dagsarkiv</a> · <a href="betingelser.html">Betingelser</a> · <a href="privatliv.html">Privatliv</a></p>' +
      '<div class="ad banner" aria-label="Annonce">Annonce 320 × 50</div>' +
      '</div></div>';
    document.getElementById("howto-link").onclick = function () { info("Sådan spiller du", howtoHtml()); };
    document.getElementById("archive-link").onclick = function () {
      if (!hasUnlimited()) return openBuy();
      info("Arkiv", archiveList());
      Array.prototype.forEach.call(modal.querySelectorAll("[data-day]"), function (b) {
        b.onclick = function () {
          modal.hidden = true;
          var d = +b.getAttribute("data-day"), old = store("krollion-day-" + d);
          if (old) showResult(old, true); else startRound(dailySet(d), "daily", d);
        };
      });
    };
    document.getElementById("unl-link").onclick = function () { hasUnlimited() ? playUnlimited() : openBuy(); };
    document.getElementById("go").onclick = function () {
      var btn = this; btn.disabled = true;
      // én dagens tur pr. enhed: serveren husker et hash af netværk og browser, så et inkognitovindue tæller med
      var mine = localStorage.getItem("krollion-claimed-" + day) === "1";   // samme browser må starte igen efter genindlæsning
      (mine ? Promise.resolve(true) : KrollionBoard.claim(day)).then(function (ok) {
        btn.disabled = false;
        // to ens telefoner på samme wifi ligner én enhed, så den, der kommer fra en vens link, må altid spille
        if (ok || friend()) { localStorage.setItem("krollion-claimed-" + day, "1"); return startRound(dailySet(day), "daily", day); }
        info("Dagens tur er allerede spillet", '<p>Dagens gris er allerede sendt af sted fra denne enhed. En ny tur kommer ved midnat.</p>' +
          '<p>Med Unlimited kan du spille så mange ekstra ture, du vil.</p>' +
          '<div class="row"><button class="btn pink" id="claim-unl">' + (hasUnlimited() ? "Spil Unlimited" : "Køb Unlimited") + '</button></div>');
        document.getElementById("claim-unl").onclick = function () { modal.hidden = true; hasUnlimited() ? playUnlimited() : openBuy(); };
      });
    };
  }

  function startRound(questions, mode, day, pack) {
    state = { questions: questions, mode: mode, day: day, pack: pack, i: 0, picks: [] };
    SND.unlock(); SND.play("start");
    KrollionScene.jumpTo(0);
    KrollionScene.setGolden(false);
    hud();
    countdown();
  }

  function countdown() {
    var n = 3;
    var draw = function () {
      ui.innerHTML = '<section class="card center"><p class="muted small" style="margin:0 0 6px">' +
        (state.i ? "Grisen er klar igen" : "Grisen står ved stalden") + '. Uret starter om</p>' +
        '<div class="count">' + n + '</div></section>';
    };
    draw(); SND.play("count");
    clearInterval(timerId);
    timerId = setInterval(function () {
      n--;
      if (n <= 0) { clearInterval(timerId); SND.play("count", true); askQuestion(); } else { draw(); SND.play("count"); }
    }, 700);
  }

  // ---------- spørgsmål ----------

  var pending = null;

  function askQuestion() {
    pending = null;
    hud();
    var q = state.questions[state.i];
    loadCounts(q);
    ui.innerHTML =
      '<section class="card qcard"><div class="num">Spørgsmål ' + (state.i + 1) + ' af ' + ROUND_SIZE + '</div>' +
      '<h2>' + esc(q.q) + '</h2><div class="hint">Jo sjældnere svar, jo længere går grisen</div></section>' +
      '<form class="card inputbar" id="f" autocomplete="off">' +
      '<div class="clock" id="clock"><span id="secs">' + SECONDS + '</span></div>' +
      '<input class="answer" id="ans" placeholder="Skriv ét svar" autocapitalize="sentences" spellcheck="false">' +
      '<button class="btn pink" type="submit">Spis</button>' +
      '<p class="miss" id="miss" aria-live="polite"></p>' +
      '<div class="under"><button class="link" type="button" id="skip">Spring over</button></div>' +
      '</form>';
    var input = document.getElementById("ans");
    input.focus();
    document.getElementById("f").onsubmit = function (e) {
      e.preventDefault();
      var guess = input.value.trim();
      if (!guess) return;
      var msg = document.getElementById("miss");
      // Enter igen på samme tekst bekræfter forslaget
      if (pending && norm(guess) === pending.input) { finishQuestion(pending.ans.name); return; }
      if (judge(q, guess)) { finishQuestion(guess); return; }
      if (window.KrollionRot && KrollionRot.check(guess)) { input.value = ""; input.focus(); return; }
      // grisen spiser aldrig sig selv, så her kommer intet forslag som "ris" eller "vin"
      var selv = /^(gris|grisen|kroelli?on|krollion|svin|so|pattegris)$/.test(norm(guess));
      var near = selv ? null : suggest(q, guess);
      if (near && !KrollionSettings.get("corrections")) { finishQuestion(near.name); return; }
      if (near) {
        pending = { input: norm(guess), ans: near };
        msg.className = "miss suggest"; SND.play("hint");
        msg.innerHTML = "Mente du <b>\u201d" + esc(near.name) + "\u201d</b>? Tryk Enter igen for at bruge det.";
        input.focus();
        return;
      }
      pending = null;
      msg.className = "miss"; SND.play("wrong");
      msg.textContent = "\u201d" + guess + "\u201d kender grisen ikke. Prøv igen.";
      if (selv) { msg.textContent = "Kannibal? Grisen nægter at spise sig selv."; KrollionScene.shakeHead(); KrollionScene.say("Nej tak!", 1400); SND.play("oink"); }
      if (KrollionSettings.get("clearWrong")) input.value = "";
      input.classList.remove("shake"); void input.offsetWidth; input.classList.add("shake");
      input.focus();
    };
    input.onkeydown = function (ev) { if (ev.key.length === 1) SND.play("key"); };
    input.oninput = function () {
      if (pending && norm(input.value) !== pending.input) {
        pending = null;
        var m = document.getElementById("miss"); m.className = "miss"; m.textContent = "";
      }
    };
    document.getElementById("skip").onclick = function () { finishQuestion("", "skip"); };
    runTimer();
  }

  function runTimer() {
    clearInterval(timerId);
    var start = Date.now();
    var clock = document.getElementById("clock"), secs = document.getElementById("secs");
    timerId = setInterval(function () {
      var left = SECONDS - (Date.now() - start) / 1000;
      clock.style.setProperty("--p", Math.max(0, left / SECONDS * 100) + "%");
      secs.textContent = Math.max(0, Math.ceil(left));
      if (left < 6) {
        clock.classList.add("low"); document.body.classList.add("low-time");
        var sec = Math.ceil(left); if (sec !== runTimer.lastTick && sec > 0) { runTimer.lastTick = sec; SND.play("tick"); }
      }
      if (left <= 0) {
        var v = document.getElementById("ans").value;
        finishQuestion(judge(state.questions[state.i], v) ? v : "", "time");
      }
    }, 100);
  }

  function rarest(q) { return q.answers.reduce(function (a, b) { return b.pct < a.pct ? b : a; }).name; }

  function finishQuestion(input, reason) {
    clearInterval(timerId);
    document.body.classList.remove("low-time");
    var q = state.questions[state.i];
    var hit = input ? judge(q, input) : null;
    var pick = { q: q.q, input: (input || "").trim(), rarest: rarest(q), pts: 0 };
    if (hit) {
      var t = tierOf(hit, q);
      pick.name = hit.name; pick.pct = livePct(q, hit); pick.tier = t.name; pick.pts = t.pts;
      countAnswer(q, hit.name);
    } else {
      pick.tier = reason === "time" ? "Tiden løb ud" : reason === "skip" ? "Sprunget over" : "Forkert";
    }
    state.picks.push(pick);
    hud();

    if (!hit) { reveal(pick, null); return; }
    // grisen går og spiser, derefter afsløres niveauet
    ui.innerHTML = '<div class="card walking">”' + esc(hit.name) + '”. Grisen spiser sig fremad</div>';
    SND.play("chomp");
    var tt = t;
    // jo sjældnere svar, jo hurtigere løber grisen
    KrollionScene.walkTo(total(), function () { reveal(pick, tt); }, [1.2, 1.6, 2.2, 3, 3.8][TIERS.indexOf(tt)]);
  }

  // Vægtskalaen: nålen kører fra Regnorm mod niveauet og bremser før hver streg.
  // Hvert niveau den passerer, giver en højere tone. Først når nålen står stille, lander klistermærket.
  function gaugeHtml() {
    return '<div class="gauge" id="gauge"><div class="gauge-track">' + TIERS.map(function (x, i) {
      return '<div class="gseg' + (x.top ? ' top' : '') + '" data-i="' + i + '"><b>' + x.name + '</b><span>+' + kg(x.pts) + ' kg</span></div>';
    }).join("") + '</div><div class="needle" id="needle"></div></div>';
  }
  function runGauge(target, top, done) {
    var needle = document.getElementById("needle"), segs = document.querySelectorAll(".gseg"), n = TIERS.length;
    var seg = 0, start = performance.now(), lastTick = 0, cancelled = false;
    var durFor = function (i) { return top && i === n - 1 ? 1700 : 420 + i * 90; };   // langsommere jo højere
    segs[0].classList.add("on"); SND.play("rise", 0);
    function frame(now) {
      if (cancelled) return;
      var d = durFor(seg), f = Math.min(1, (now - start) / d);
      var ease = seg < target ? 1 - Math.pow(1 - f, 2.2) : 1 - Math.pow(1 - f, 3);   // bremser mod stregen
      var goal = seg < target ? 1 : 0.5;
      needle.style.left = ((seg + ease * goal) / n * 100) + "%";
      if (now - lastTick > 70 - seg * 8) { SND.play("tickle", seg); lastTick = now; }
      if (f >= 1) {
        if (seg < target) {
          seg++; start = now; segs[seg].classList.add("on"); SND.play("rise", seg);
          if (top && seg === n - 1) krollionMoment();
        } else { done(); return; }
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    return function () { cancelled = true; };
  }
  // Krøllion-øjeblikket: brag, rystende skærm og guldkrummer
  function krollionMoment() {
    SND.play("krollion");
    KrollionScene.setGolden(true); setTimeout(function () { KrollionScene.setGolden(false); }, 3600);
    setTimeout(function () {
      document.body.classList.add("shake"); setTimeout(function () { document.body.classList.remove("shake"); }, 650);
      var box = document.createElement("div"); box.className = "crumbs";
      for (var i = 0; i < 60; i++) {
        var c = document.createElement("i");
        c.style.left = Math.random() * 100 + "%"; c.style.animationDelay = Math.random() * 0.6 + "s";
        c.style.animationDuration = 1.4 + Math.random() * 1.2 + "s"; c.style.width = c.style.height = 4 + Math.round(Math.random() * 6) + "px";
        box.appendChild(c);
      }
      document.body.appendChild(box); setTimeout(function () { box.remove(); }, 3400);
    }, 1450);
  }

  function reveal(pick, t) {
    var last = state.i + 1 >= ROUND_SIZE;
    var stamp = "", stop = null;
    if (t) stamp = '<div class="stamp big' + (t.top ? ' top' : '') + '"><small>Kontrolleret</small><b>' + t.name + '</b><i>' + t.flavor + '</i></div>';
    else if (pick.tier === "Tiden løb ud") stamp = '<div class="stamp big wrong"><small>Kasseret</small><b>For sent</b><i>Tiden løb ud. Grisen står stille og kigger efter mad.</i></div>';
    ui.innerHTML = '<div class="title-screen reveal-screen"><div class="reveal-stamp" id="reveal-stamp">' + (t ? gaugeHtml() : stamp) + '</div>' +
      '<div class="title-bottom">' + (stamp ? "" : '<p class="miss-line">' + pick.tier + '. Grisen fik ingen mad.</p>') +
      '<button class="start-btn" id="next">' + (last ? "Se resultat" : "Videre") + '</button></div></div>';
    var land = function () {
      // klistermærket rammer skærmen: lyden kommer når det lander
      var box = document.getElementById("reveal-stamp"); if (!box) return;
      if (t) box.insertAdjacentHTML("beforeend", stamp);
      setTimeout(function () { SND.play("sticker"); }, 260);
      setTimeout(function () { SND.play(t ? "tier" : "stamp", t ? TIERS.indexOf(t) : 0); }, 420);
    };
    if (t) stop = runGauge(TIERS.indexOf(t), !!t.top, land);
    else if (stamp) land();
    var next = document.getElementById("next");
    next.focus();
    next.onclick = function () {
      if (stop) stop();
      state.i++;
      if (state.i < ROUND_SIZE) askQuestion(); else endRound();
    };
  }

  function endRound() {
    var r = { mode: state.mode, day: state.day, pack: state.pack, total: total(), picks: state.picks, stage: state.mode === "daily" ? "choice" : "done" };
    if (r.mode === "unlimited" && r.pack != null) { store("krollion-pack-next", ((store("krollion-pack-next") || 0) + 1) % unlimitedCount()); KrollionDist.add(distKey(r), r.total); }
    if (r.mode === "daily" && !store("krollion-day-" + r.day)) KrollionDist.add(distKey(r), r.total);
    if (state.mode === "daily") {
      // en ny tur samme dag tæller kun, hvis grisen bliver tungere end den gamle
      var prev = store("krollion-day-" + state.day);
      if (prev && prev.total >= r.total) { r.best = prev.total; r.bestPicks = prev.picks; store("krollion-day-" + state.day, Object.assign({}, prev, { stage: "choice", lastTry: r.total })); }
      else { if (prev) { r.record = prev.total; localStorage.removeItem("krollion-sent-" + state.day); } store("krollion-day-" + state.day, r); }
    }
    ui.innerHTML = '<div class="title-screen"><div></div><div class="title-bottom">' +
      '<button class="start-btn" id="skip-ride">Spring turen over</button></div></div>';
    var skipBtn = document.getElementById("skip-ride");
    var skipFrom = Date.now() + 400;   // Enter fra "Se resultat" må ikke springe turen over med det samme
    var skipKey = function (ev) { if (ev.key === "Enter" && Date.now() > skipFrom) { ev.preventDefault(); KrollionScene.skipEnd(); } };
    document.addEventListener("keydown", skipKey);
    skipBtn.onclick = function () { KrollionScene.skipEnd(); };
    KrollionScene.endRun(function () {
      document.removeEventListener("keydown", skipKey); SND.play("weigh"); if (r.mode === "daily") showVerdict(r); else showResult(r);
      // når slagtesedlen er landet, ruller kameraet tilbage til stalden, hvor en ny gris venter
      setTimeout(function () { KrollionScene.goHome(); }, 1800);
    });
  }

  // ---------- slagtesedlen: vægt, placering og valget mellem en ny tur og Videre ----------

  function showVerdict(r, instant) {
    state = { picks: r.picks, i: ROUND_SIZE };
    hud();
    if (instant) KrollionScene.jumpTo(r.total);
    var sent = KrollionBoard.sent(r.day);
    ui.innerHTML =
      '<div class="scroll"><section class="card sheet verdict">' +
      '<div class="kicker">Slagtesedlen</div>' +
      '<div class="score-big">' + weight(r.total) + ' kg</div>' +
      '<p class="facts"><span>+' + kg(r.total) + ' kg på turen</span><span>Tungere end <b id="pct">' + percentile(r.total, makeDist([])) + '</b> % af dagens grise</span></p>' +
      friendNote(r) + curveSvg(r.total) +
      (r.best ? '<p class="best-note">Din første gris vejede ' + weight(r.best) + ' kg. Den er tungere, så den tæller stadig på toplisten.</p>' : '') +
      (r.record ? '<p class="best-note up">Ny rekord. Din gamle gris vejede ' + weight(r.record) + ' kg, og den nye vægt tæller nu.</p>' : '') +
      '<div class="row"><button class="btn pink" id="share">Udfordr en ven</button></div>' +
      '<h3 class="lb-h">Dagens tungeste grise</h3>' +
      (sent ? '' : (window.KrollionAuth && KrollionAuth.user()
        ? '<form class="lb-form" id="lb-form"><input class="answer" id="lb-name" maxlength="20" placeholder="Dit navn på listen" value="' + esc(KrollionBoard.name()) + '"><button class="btn" type="submit">Kom på listen</button></form>'
        : '<div class="lb-form"><button class="btn pink wide" id="lb-login">Log ind med Google for at komme på listen</button><p class="small muted">Du vælger selv dit navn på listen. Kun én gris pr. konto om dagen.</p></div>')) +
      '<ol class="board" id="board"><li class="muted">Henter listen</li></ol>' +
      (KrollionBoard.online ? '' : '<p class="small muted">Listen gemmes kun i denne browser, indtil databasen er koblet på.</p>') +
      '<div class="choice">' +
      (RERUN_LINK ? '<button class="btn pink wide" id="rerun">Prøv dagens tur igen · ' + RERUN_PRICE + '</button>' : '') +
      '<button class="btn wide" id="onward">Videre til svarene</button>' +
      (RERUN_LINK ? '<p class="small muted">Prøv igen: samme 7 spørgsmål en gang til. Den nye vægt tæller kun, hvis grisen bliver tungere. Trykker du Videre, ser du svarene, og så kan dagens tur ikke tages om.</p>' : '') +
      '</div></section></div>';
    document.getElementById("share").onclick = function () { share(r); };
    renderBoard(r); fillDist(r);
    wireBoardForm(r);
  }

  function wireBoardForm(r) {
    var f = document.getElementById("lb-form");
    if (f) f.onsubmit = function (e) {
      e.preventDefault();
      KrollionBoard.submit(r.day, document.getElementById("lb-name").value, r.total).then(function (res) {
        if (res && res.error) { f.insertAdjacentHTML("beforeend", '<p class="small miss">Kunne ikke gemme. Prøv igen.</p>'); return; }
        f.remove(); renderBoard(r);
      });
    };
    var li = document.getElementById("lb-login");
    if (li) {
      li.onclick = function () { KrollionAuth.signIn(); };
      // login bliver først kendt et øjeblik efter siden er indlæst: skift knappen ud med navnefeltet
      KrollionAuth.onChange(function (u) {
        var box = document.getElementById("lb-login");
        if (!u || !box) return;
        box.parentNode.outerHTML = '<form class="lb-form" id="lb-form"><input class="answer" id="lb-name" maxlength="20" placeholder="Dit navn på listen" value="' + esc(KrollionBoard.name()) + '"><button class="btn" type="submit">Kom på listen</button></form>';
        wireBoardForm(r);
      });
    }
    document.getElementById("onward").onclick = function () {
      var keep = r.best ? Object.assign({}, store("krollion-day-" + r.day), { stage: "done" }) : Object.assign(r, { stage: "done" });
      store("krollion-day-" + r.day, keep); showResult(r, true);
    };
    if (RERUN_LINK) document.getElementById("rerun").onclick = openRerun;
  }

  function renderBoard(r) {
    KrollionBoard.list(r.day).then(function (rows) {
      // åbent vindue først: slagtesedlen bagved har også en liste med samme id
      var me = KrollionBoard.name(), el = (!modal.hidden && modal.querySelector("#board")) || document.getElementById("board");
      if (!el) return;
      if (!rows.length) { el.innerHTML = '<li class="muted">Ingen grise på listen endnu. Bliv den første.</li>'; return; }
      // top 5, og din egen placering under dem, hvis du er længere nede
      var line = function (row, pl, mine) {
        return '<li' + (mine ? ' class="me"' : '') + '><span class="pl">' + pl + '</span><span class="nm">' + esc(row.name) + '</span><span class="kg">' + weight(row.points) + ' kg</span></li>';
      };
      var myIdx = -1;
      rows.forEach(function (row, i) { if (myIdx < 0 && me && row.name === me) myIdx = i; });
      var html = rows.slice(0, 5).map(function (row, i) { return line(row, i + 1, i === myIdx); }).join("");
      if (myIdx >= 5) html += '<li class="gap">...</li>' + line(rows[myIdx], myIdx + 1, true);
      else if (myIdx < 0 && r.total > 0) {
        var pos = rows.filter(function (row) { return row.points > r.total; }).length + 1;
        if (pos > 5) html += '<li class="gap">...</li>' + line({ name: "Din gris", points: r.total }, pos, true);
      }
      el.innerHTML = html;
    });
  }

  function openRerun() {
    modal.innerHTML = '<div class="card"><h2 style="margin-top:0">Prøv dagens tur igen</h2>' +
      '<p>For ' + RERUN_PRICE + ' får du dagens ' + ROUND_SIZE + ' spørgsmål en gang til. Den nye vægt erstatter kun den gamle, hvis grisen bliver tungere.</p>' +
      '<div class="row"><button class="btn pink" id="pay">Betal ' + RERUN_PRICE + '</button><button class="btn ghost" id="close">Luk</button></div></div>';
    modal.hidden = false;
    document.getElementById("close").onclick = function () { modal.hidden = true; };
    document.getElementById("pay").onclick = function () { window.location.href = RERUN_LINK; };
  }

  // ---------- resultat ----------

  // Fordelingen af vægte for dagen eller pakken: rigtige spilleres vægte plus 25 startgæt,
  // så der også er en kurve med én spiller. Jo flere grise, jo mindre fylder startgættet.
  function distKey(r) { return r.mode === "daily" ? -100000 - r.day : r.pack != null ? -(r.pack + 1) : null; }
  var PRIOR = (function () {
    var out = [];
    for (var i = 0; i < 25; i++) {
      var p = (i + 0.5) / 25, x = Math.sqrt(-2 * Math.log(p < 0.5 ? p : 1 - p));
      var z = x - (2.515517 + 0.802853 * x + 0.010328 * x * x) / (1 + 1.432788 * x + 0.189269 * x * x + 0.001308 * x * x * x);
      out.push(Math.max(0, Math.min(CURVE.max, CURVE.mean + (p < 0.5 ? -z : z) * CURVE.sd)));
    }
    return out;
  })();
  function makeDist(real) {
    var all = PRIOR.concat(real || []), h = 45, dens = [], peak = 0;
    for (var v = 0; v <= CURVE.max; v += 5) {
      var d = 0;
      all.forEach(function (x) { d += Math.exp(-0.5 * Math.pow((v - x) / h, 2)); });
      dens.push(d); peak = Math.max(peak, d);
    }
    return { all: all, n: (real || []).length, dens: dens.map(function (d) { return d / peak; }),
      mean: all.reduce(function (a, b) { return a + b; }, 0) / all.length };
  }
  function percentile(score, dist) {
    var below = 0;
    dist.all.forEach(function (x) { below += x < score ? 1 : x === score ? 0.5 : 0; });
    return Math.round(below / dist.all.length * 100);
  }
  function distNote(dist) {
    return dist.n ? "Kurven bygger på " + dist.n + (dist.n === 1 ? " gris" : " grise") + " og et startgæt." : "Startkurve, indtil de første grise er vejet.";
  }
  // tegner kurven med startgættet med det samme og bytter den, når de rigtige vægte er hentet
  function fillDist(r) {
    var key = distKey(r);
    if (key == null) return;
    KrollionDist.get(key).then(function (real) {
      var d = makeDist(real), c = document.getElementById("curve"), p = document.getElementById("pct"), n = document.getElementById("dist-note");
      if (c) c.outerHTML = curveSvg(r.total, d);
      if (p) p.textContent = percentile(r.total, d);
      if (n) n.textContent = distNote(d);
    });
  }

  function curveSvg(score, dist) {
    dist = dist || makeDist([]);
    var W = 600, H = 170, base = 140, top = 22;
    var X = function (v) { return 20 + v / CURVE.max * (W - 40); };
    var Y = function (i) { return base - dist.dens[i] * (base - top); };
    var line = [], fill = ["M" + X(0) + "," + base], i = 0;
    for (var v = 0; v <= CURVE.max; v += 5, i++) {
      line.push((v ? "L" : "M") + X(v).toFixed(1) + "," + Y(i).toFixed(1));
      if (v <= score) fill.push("L" + X(v).toFixed(1) + "," + Y(i).toFixed(1));
    }
    var si = Math.min(dist.dens.length - 1, Math.round(score / 5));
    fill.push("L" + X(score).toFixed(1) + "," + Y(si).toFixed(1), "L" + X(score).toFixed(1) + "," + base + "Z");
    var sx = X(score), lx = Math.min(W - 40, Math.max(40, sx));
    return '<svg class="curve" id="curve" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Din gris i fordelingen af alle grises vægt">' +
      '<path d="' + fill.join("") + '" fill="#eba7a2"/>' +
      '<path d="' + line.join("") + '" fill="none" stroke="#231a14" stroke-width="3"/>' +
      '<line x1="20" y1="' + base + '" x2="' + (W - 20) + '" y2="' + base + '" stroke="#231a14" stroke-width="2"/>' +
      '<line x1="' + sx + '" y1="' + (top - 4) + '" x2="' + sx + '" y2="' + base + '" stroke="#231a14" stroke-width="2" stroke-dasharray="5 4"/>' +
      '<text x="' + lx + '" y="13" text-anchor="middle" font-size="15" font-weight="700" fill="#231a14">Din gris</text>' +
      '<text x="20" y="162" font-size="13" fill="#6b5d50">' + weight(0) + ' kg</text>' +
      '<text x="' + X(dist.mean) + '" y="162" font-size="13" fill="#6b5d50" text-anchor="middle">Gennemsnit ' + weight(Math.round(dist.mean)) + ' kg</text>' +
      '<text x="' + (W - 20) + '" y="162" font-size="13" fill="#6b5d50" text-anchor="end">' + weight(CURVE.max) + ' kg</text></svg>';
  }

  function showResult(r, instant) {
    state = { picks: r.picks, i: ROUND_SIZE };
    hud();
    if (instant) KrollionScene.jumpTo(r.total);
    var correct = r.picks.filter(function (p) { return p.pts > 0; }).length;
    var today = r.mode === "daily" && r.day === dayNumber();
    ui.innerHTML =
      '<div class="scroll result-scroll"><p class="scroll-hint">Scroll for resultat</p>' +
      '<section class="card sheet result" id="result">' +
      (r.mode === "daily" ? '' : '<div class="small muted">Unlimited · pakke ' + ((r.pack || 0) + 1) + '</div>') +
      '<div class="kicker">Din gris vejer</div><div class="score-big">' + weight(r.total) + ' kg</div>' +
      '<div class="facts"><span>' + correct + ' af ' + ROUND_SIZE + ' rigtige</span><span>+' + kg(r.total) + ' kg</span></div>' +
      curveSvg(r.total) +
      '<p class="small muted" style="margin:0">Din gris er tungere end <b id="pct">' + percentile(r.total, makeDist([])) + '</b> % af grisene ' + (r.mode === "daily" ? "i dag" : "i pakke " + ((r.pack || 0) + 1)) + '.</p>' + friendNote(r) +
      '<div class="row"><button class="btn pink" id="share">' + (today ? 'Udfordr en ven' : 'Del resultat') + '</button></div>' +
      (today ? tomorrowBox() : '') +
      '<div class="ad mrec" aria-label="Annonce">Annonce 300 × 250</div>' +
      '<div class="results">' + r.picks.map(function (p) {
        var raw = RAW_BY_Q[p.q];
        var pq = raw ? parseQuestion(raw) : null;
        var top = pq ? pq.answers.slice().sort(function (a, b) { return (b.top ? 1 : 0) - (a.top ? 1 : 0) || a.pct - b.pct; }).slice(0, 10) : [];
        return '<details><summary><span class="q">' + esc(p.q) + '</span><span class="pts">+' + kg(p.pts) + ' kg</span></summary>' +
          '<p class="top-h">De 10 sjældneste svar</p><ul class="rare">' + top.map(function (a) {
            var ti = TIERS.indexOf(tierOf(a, pq));
            return '<li' + (p.name === a.name ? ' class="mine"' : '') + '><span>' + esc(a.name) + '</span><span class="tl t' + (ti + 1) + '">' + TIERS[ti].name + '</span></li>';
          }).join("") + '</ul></details>';
      }).join("") + '</div>' +
      unlimitedBox() + '</section></div>';

    document.getElementById("share").onclick = function () { share(r); };
    if (today) runTomorrow();
    fillDist(r);
    var play = document.getElementById("play-unl"); if (play) play.onclick = function () { playUnlimited(); };
    var buy = document.getElementById("buy"); if (buy) buy.onclick = openBuy;
    Array.prototype.forEach.call(document.querySelectorAll("[data-day]"), function (b) {
      b.onclick = function () {
        var d = +b.getAttribute("data-day"), old = store("krollion-day-" + d);
        if (old) showResult(old, true); else startRound(dailySet(d), "daily", d);
      };
    });
  }

  function unlimitedBox() {
    if (hasUnlimited()) {
      return '<div class="unl"><h3>Unlimited</h3><p class="small">Så mange ture du vil, og alle tidligere dage.</p>' +
        '<button class="btn pink wide" id="play-unl">Ny tur</button>' + archiveList() + '</div>';
    }
    return '<div class="unl"><h3>Sulten efter mere?</h3><p class="small">Krøllion Unlimited giver ubegrænsede ture og arkivet. Engangskøb til ' + PRICE + '</p>' +
      '<button class="btn pink wide" id="buy">Køb Unlimited for ' + PRICE + '</button></div>';
  }

  function archiveList() {
    var today = dayNumber();
    if (today < 2) return '<p class="small muted" style="margin:10px 0 0">Arkivet fyldes op dag for dag.</p>';
    var out = '<ul class="archive">';
    for (var d = today - 1; d >= 1; d--) out += '<li><button data-day="' + d + '"' + (store("krollion-day-" + d) ? ' class="played"' : '') + '>Dag ' + d + '</button></li>';
    return out + '</ul>';
  }

  function openBuy() { window.location.href = STRIPE_LINK; }

  // Søjler i stedet for svar, så beskeden ikke røber noget
  var BARS = "▂▄▅▇█";
  function share(r) {
    var pts = r.best || r.total, picks = r.bestPicks || r.picks, today = r.mode === "daily" && r.day === dayNumber();
    var text = "Krøllion " + (r.mode === "daily" ? "dag " + r.day : "Unlimited") + "\n" +
      picks.map(function (p) { return p.pts ? BARS.charAt(tierByName(p.tier)) : "▁"; }).join("") + " " + weight(pts) + " kg\n" +
      "Jo sjældnere svar, jo tungere gris." + (today ? " Kan du slå mig?" : "") +
      (KrollionSettings.get("shareLink") ? "\n" + location.origin + location.pathname + (today ? "?ven=" + r.day + "-" + pts : "") : "");
    var btn = document.getElementById("share");
    var copy = function () {
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { btn.textContent = "Kopieret. Indsæt beskeden i en chat"; }, function () { btn.textContent = "Kunne ikke kopiere"; });
    };
    // telefoner har en delemenu med beskeder, computere får teksten kopieret
    if (navigator.share && matchMedia("(pointer: coarse)").matches) navigator.share({ text: text }).catch(function (e) { if (e.name !== "AbortError") copy(); });
    else copy();
  }

  KrollionScene.init();
  // tilbage fra Stripe: ?paid=unlimited eller ?paid=rerun
  (function () {
    var q = new URLSearchParams(location.search), paid = q.get("paid"), k = q.get("k");
    var ven = /^(\d{1,4})-(\d{1,3})$/.exec(q.get("ven") || "");
    if (ven) {   // åbnet fra en vens udfordring
      history.replaceState(null, "", location.pathname);
      if (+ven[2] <= CURVE.max) store("krollion-ven", { day: +ven[1], total: +ven[2], on: dayNumber() });
    }
    if (k) {   // åbnet fra et gemt Unlimited-link
      history.replaceState(null, "", location.pathname);
      showStart();
      licenseCall({ code: k }).then(function (r) {
        if (r && r.valid) { gotLicense(r.code); showLicense(r.code, "Unlimited er låst op"); }
        else info("Linket virker ikke", "<p>Koden findes ikke. Tjek at hele linket er kopieret med.</p>");
      });
      return;
    }
    showStart();
    var p = store("krollion-betaling");   // et køb, der ikke blev bekræftet sidst
    if ((paid === "unlimited" || paid === "rerun") && q.get("cs")) {
      history.replaceState(null, "", location.pathname);
      p = { paid: paid, cs: q.get("cs"), day: dayNumber(), id: Math.random().toString(36).slice(2) + Date.now().toString(36), n: 0 };
    }
    if (!p) return;
    p.n++;
    if (p.n > 5 || (p.paid === "rerun" && p.day !== dayNumber())) return localStorage.removeItem("krollion-betaling");
    checkPayment(p);
  })();
})();

// ---------- easter eggs ----------
(function () {
  "use strict";
  var S = window.KrollionScene, SND = window.KrollionSound;
  if (!S) return;
  var today = new Date().toDateString();
  // klik på grisen: øf
  document.addEventListener("pointerdown", function (e) {
    if (e.target.closest("button, input, a, label, summary, select, textarea, .card, .sheet, .gauge, .stamp, .drawer, .modal, .hud")) return;
    if (!S.hitPig(e.clientX, e.clientY)) return;
    S.poke(); S.say("Øf!", 1000); SND.play("oink");
  });
  // Konami-koden på tastaturet: solbriller resten af dagen
  var seq = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"], pos = 0;
  document.addEventListener("keydown", function (e) {
    var k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    pos = k === seq[pos] ? pos + 1 : (k === seq[0] ? 1 : 0);
    if (pos === seq.length) {
      pos = 0; localStorage.setItem("krollion-shades", today);
      S.setExtras({ shades: true }); S.poke(); S.say("Cool gris.", 1600); SND.play("tier", 3);
    }
  });
  if (localStorage.getItem("krollion-shades") === today) S.setExtras({ shades: true });
  // jul i december til og med 26., nat mellem kl. 0 og 4
  function clock() {
    var d = new Date(), night = d.getHours() < 4;
    S.setExtras({ xmas: d.getMonth() === 11 && d.getDate() <= 26, night: night });
    if (night && Math.random() < 0.15) S.say("Gaaab...", 1600);
  }
  clock(); setInterval(clock, 10000);
})();
