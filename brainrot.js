// Brainrot-påskeæg: skriv et af ordene, og grisen spiller en kort mellemsekvens på 3 til 5 sekunder.
// Klik, Enter, mellemrum eller Escape springer over.
window.KrollionRot = (function () {
  "use strict";

  var TRIGGERS = {
    mogger: "mogger", mog: "mogger", mogged: "mogger",
    aura: "aura", aurafarm: "aura", aurafarming: "aura",
    sigma: "sigma",
    rizz: "rizz",
    gyatt: "gyatt",
    skibidi: "skibidi",
    "67": "67", sixseven: "67", sekssyv: "67", seksyv: "67",
    npc: "npc",
    fanum: "fanum", fanumtax: "fanum",
    cooked: "cooked", imcooked: "cooked"
  };

  function norm(t) { return String(t || "").toLowerCase().replace(/[^a-z0-9æøå]/g, ""); }
  function snd(n, a) { if (window.KrollionSound) KrollionSound.play(n, a); }
  function low() { return !!(window.KrollionSettings && KrollionSettings.get("lowPower")); }
  function n(full) { return low() ? Math.max(3, Math.round(full / 5)) : full; }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  // grisens billede: valgt skin, ellers julegris i december til og med 26., ellers den almindelige
  function pigSrc(frame) {
    frame = frame || 0;
    var id = null;
    try { id = localStorage.getItem("krollion-skin"); } catch (e) {}
    if (id && id !== "patte") return "assets/skins/" + id + "_" + frame + ".png";
    var d = new Date();
    if (d.getMonth() === 11 && d.getDate() <= 26) return "assets/skins/jul_" + frame + ".png";
    return "assets/pig_walk_" + frame + ".png";
  }
  // øjets placering i % af grisebilledet (måles fra pixelbillederne)
  function eyeVars() {
    var jul = pigSrc(0).indexOf("jul_") >= 0;
    return 'style="--ex:' + (jul ? 82 : 82.3) + '%;--ey:' + (jul ? 33.7 : 31) + '%"';
  }
  function pigImg(cls) {
    return '<img class="rot-pig ' + (cls || "") + '" src="' + pigSrc(0) + '" alt="" onerror="this.onerror=null;this.src=\'assets/pig_walk_0.png\'">';
  }

  var SHADES = '<svg class="rot-shades" viewBox="0 0 60 20"><path d="M2 3h56v3h-2l-3 10c-1 3-3 4-6 4h-8c-3 0-5-2-6-5l-1-4h-4l-1 4c-1 3-3 5-6 5H7c-3 0-5-1-6-4L0 6H2z" fill="#0b0b0b"/><path d="M7 7h12M39 7h12" stroke="#fff" stroke-opacity=".5" stroke-width="2"/></svg>';
  var LID = '<svg class="rot-lid" viewBox="0 0 12 8"><ellipse cx="6" cy="4" rx="6" ry="4" fill="#eaa99f"/><path d="M1.6 3.2Q6 7.2 10.4 3.2" stroke="#2a1214" stroke-width="1.3" fill="none" stroke-linecap="round"/></svg>';
  var HEART = '<svg viewBox="0 0 32 29"><path d="M16 29C7 21 0 15 0 8 0 3 4 0 8.5 0 12 0 14.5 2 16 4.5 17.5 2 20 0 23.5 0 28 0 32 3 32 8c0 7-7 13-16 21z" fill="#e8174d"/></svg>';

  var el = null, timers = [], raf = 0, endAt = 0, shownAt = 0;
  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
  function every(fn, ms) { timers.push(setInterval(fn, ms)); }

  function close() {
    timers.forEach(function (t) { clearTimeout(t); clearInterval(t); });
    timers = []; cancelAnimationFrame(raf);
    if (el && el.parentNode) el.parentNode.removeChild(el);
    el = null;
  }

  function particles(box, cls, count, html) {
    for (var i = 0; i < count; i++) {
      var p = document.createElement("i");
      p.className = cls;
      if (html) p.innerHTML = html;
      var a = rnd(0, Math.PI * 2), d = rnd(120, 340);
      p.style.setProperty("--dx", Math.cos(a) * d + "px");
      p.style.setProperty("--dy", Math.sin(a) * d + "px");
      p.style.left = rnd(10, 90) + "%";
      p.style.animationDelay = rnd(0, 2.2) + "s";
      p.style.animationDuration = rnd(0.7, 1.4) + "s";
      box.appendChild(p);
    }
  }

  function countUp(node, to, ms) {
    var t0 = performance.now();
    (function step(t) {
      var k = Math.min(1, (t - t0) / ms), v = Math.round(to * (1 - Math.pow(1 - k, 3)));
      node.textContent = v;
      if (k < 1 && el) raf = requestAnimationFrame(step);
    })(t0);
  }

  // hver scene: varighed i ms og en funktion der fylder scenen
  var SCENES = {
    mogger: [4500, function (s) {
      s.innerHTML = '<div class="rot-pigwrap">' + pigImg() + '</div><div class="rot-vig"></div><div class="rot-text rot-fly">+1000 AURA</div>';
      later(function () { snd("drop"); }, 600);
    }],
    aura: [4200, function (s) {
      s.innerHTML = '<div class="rot-ring"></div><div class="rot-sparks"></div><div class="rot-pigwrap">' + pigImg() + '</div>' +
        '<div class="rot-text rot-top">AURA <span class="rot-count">0</span></div>';
      particles(s.querySelector(".rot-sparks"), "rot-spark", n(36));
      countUp(s.querySelector(".rot-count"), 9999, 2600);
      snd("sparkle"); every(function () { snd("sparkle"); }, 380);
    }],
    sigma: [4800, function (s) {
      s.innerHTML = '<div class="rot-walk"><div class="rot-pigwrap" ' + eyeVars() + '>' + pigImg() + SHADES + '</div></div><div class="rot-text rot-slam rot-late">SIGMA</div>';
      later(function () { snd("clunk"); }, 900);
      later(function () { snd("boom"); }, 1300);
      var img = s.querySelector(".rot-pig"), f = 0;
      later(function () { every(function () { f = (f + 1) % 4; img.src = pigSrc(f); }, 260); }, 1500);
    }],
    rizz: [4300, function (s) {
      s.innerHTML = '<div class="rot-hearts"></div><div class="rot-pigwrap" ' + eyeVars() + '>' + pigImg() + LID + '</div>' +
        '<div class="rot-crush">' + pigImg("rot-flip") + '<i class="rot-cheek"></i></div><div class="rot-text rot-top rot-late">RIZZ</div>';
      var h = s.querySelector(".rot-hearts");
      for (var i = 0; i < n(18); i++) {
        var p = document.createElement("i"); p.className = "rot-heart"; p.innerHTML = HEART;
        p.style.left = rnd(5, 95) + "%"; p.style.animationDelay = rnd(0.3, 3) + "s";
        p.style.setProperty("--s", rnd(0.6, 1.5)); h.appendChild(p);
      }
      later(function () { snd("sparkle"); }, 700);
      later(function () { snd("oink"); }, 1600);
    }],
    gyatt: [3800, function (s) {
      s.innerHTML = '<div class="rot-cam"><div class="rot-pigwrap">' + pigImg() + '</div></div><div class="rot-text rot-slam rot-late">GYATT</div>';
      later(function () { snd("boom"); }, 1100);
    }],
    skibidi: [4000, function (s) {
      s.innerHTML = '<div class="rot-pigwrap">' + pigImg() + '</div><div class="rot-text rot-top">SKIBIDI</div>';
      snd("beat");
    }],
    "67": [4000, function (s) {
      s.innerHTML = '<div class="rot-num rot-six">6</div><div class="rot-num rot-seven">7</div><div class="rot-pigwrap">' + pigImg() + '</div>';
      var k = 0, pig = s.querySelector(".rot-pigwrap");
      function tick() {
        k++; var six = k % 2 === 1;
        s.classList.toggle("is-six", six); s.classList.toggle("is-seven", !six);
        pig.style.transform = "rotate(" + (six ? -12 : 12) + "deg)";
        snd("bleep", six ? 0 : 1);
      }
      tick(); every(tick, 450);
    }],
    npc: [4600, function (s) {
      s.innerHTML = '<div class="rot-pace"><div class="rot-pigwrap">' + pigImg() + '</div></div><div class="rot-text rot-flat"></div>';
      var txt = s.querySelector(".rot-flat"), img = s.querySelector(".rot-pig"), k = 0, f = 0;
      function say() { if (k >= 3) return; k++; txt.textContent = (txt.textContent ? txt.textContent + " " : "") + "Øf."; snd("npc"); }
      say(); every(say, 900);
      every(function () { f = (f + 1) % 4; img.src = pigSrc(f); }, 220);
    }],
    fanum: [4200, function (s) {
      s.innerHTML = '<div class="rot-row"><div class="rot-pigwrap">' + pigImg() + '</div>' +
        '<svg class="rot-apple" viewBox="0 0 100 110"><defs><mask id="rot-bite"><rect width="100" height="110" fill="#fff"/>' +
        '<g class="rot-bitemark"><circle cx="86" cy="44" r="17" fill="#000"/><circle cx="90" cy="66" r="16" fill="#000"/></g></mask></defs>' +
        '<g mask="url(#rot-bite)"><path d="M50 28C38 18 10 20 8 52c-2 30 18 56 32 56 6 0 8-3 10-3s4 3 10 3c14 0 34-26 32-56C90 20 62 18 50 28z" fill="#d72a2a"/>' +
        '<path d="M24 44c2-8 8-12 14-12" stroke="#fff" stroke-opacity=".5" stroke-width="5" fill="none" stroke-linecap="round"/></g>' +
        '<path d="M50 30c0-10 2-18 8-24" stroke="#5a3a1a" stroke-width="5" fill="none" stroke-linecap="round"/>' +
        '<path d="M56 14c8-10 22-10 28-6-6 8-18 12-28 6z" fill="#3c9a3c"/></svg>' +
        '<svg class="rot-hand" viewBox="0 0 120 80"><rect x="60" y="22" width="60" height="36" fill="#1f3c8f"/>' +
        '<path d="M62 24H30c-8 0-8 10 0 10h6c-10 0-10 10 0 10h-4c-8 0-8 10 0 10h4c-8 0-8 10 0 10h26z" fill="#f1c7a4" stroke="#8a5a3a" stroke-width="2"/>' +
        '<path d="M44 22c-4-8-16-14-20-8-3 5 6 10 14 14" fill="#f1c7a4" stroke="#8a5a3a" stroke-width="2"/></svg></div>' +
        '<div class="rot-text rot-slam rot-late2">FANUM TAX</div>';
      later(function () { s.querySelector(".rot-bitemark").classList.add("on"); snd("chomp"); }, 1900);
      later(function () { snd("oink"); }, 2500);
    }],
    cooked: [4600, function (s) {
      var flames = "";
      for (var i = 0; i < 7; i++) flames += '<g transform="translate(' + (30 + i * 40) + ' 0)"><path class="rot-flame" style="animation-delay:-' + (i * 0.13).toFixed(2) + 's" d="M0 96c-14 0-20-12-14-26 4-10 10-14 8-26 10 8 12 18 10 24 4-4 6-10 4-16 10 10 12 30 6 38-4 4-8 6-14 6z" fill="' + (i % 2 ? "#ffb020" : "#ff5a1a") + '"/></g>';
      s.innerHTML = '<div class="rot-smoke"></div><div class="rot-grill">' +
        '<div class="rot-pigwrap rot-lying">' + pigImg() + SHADES + '</div>' +
        '<svg viewBox="0 0 320 200"><g>' + flames + '</g>' +
        '<rect x="10" y="92" width="300" height="10" rx="3" fill="#4a4a4a"/>' +
        '<g stroke="#2a2a2a" stroke-width="4">' + [40, 80, 120, 160, 200, 240, 280].map(function (x) { return '<line x1="' + x + '" y1="88" x2="' + x + '" y2="100"/>'; }).join("") + '</g>' +
        '<path d="M20 102h280l-30 40H50z" fill="#222"/><path d="M70 142l-30 56M250 142l30 56M160 142v56" stroke="#222" stroke-width="8"/></svg></div>' +
        '<div class="rot-text rot-top rot-late">it\'s over</div>';
      var sm = s.querySelector(".rot-smoke");
      for (var j = 0; j < n(14); j++) {
        var p = document.createElement("i"); p.className = "rot-puff";
        p.style.left = rnd(30, 70) + "%"; p.style.animationDelay = rnd(0, 3) + "s"; sm.appendChild(p);
      }
      snd("sizzle");
    }]
  };

  function play(id) {
    var sc = SCENES[id]; if (!sc) return false;
    close();
    el = document.createElement("div");
    el.className = "rot rot-" + (id === "67" ? "sixseven" : id) + (low() ? " rot-low" : "");
    el.setAttribute("role", "dialog"); el.setAttribute("aria-label", id);
    var stage = document.createElement("div"); stage.className = "rot-stage";
    el.appendChild(stage);
    var hint = document.createElement("div"); hint.className = "rot-skip"; hint.textContent = "Klik for at springe over";
    el.appendChild(hint);
    el.addEventListener("click", close);
    document.body.appendChild(el);
    sc[1](stage);
    shownAt = Date.now(); endAt = shownAt + sc[0];
    later(close, sc[0]);
    return true;
  }

  function check(text) {
    var id = TRIGGERS[norm(text)];
    return id ? play(id) : false;
  }

  // mens en sekvens kører, sluges tasterne, så spillet ikke reagerer bagved
  window.addEventListener("keydown", function (e) {
    if (!el) return;
    if (e.key === "Enter" || e.key === " " || e.key === "Escape") {
      e.preventDefault();
      if (Date.now() - shownAt > 250) close();
    }
    e.stopPropagation();
  }, true);

  // på startskærmen og andre steder uden tekstfelt: de seneste 20 tegn
  var buf = "", KEYS = Object.keys(TRIGGERS).sort(function (a, b) { return b.length - a.length; });
  document.addEventListener("keydown", function (e) {
    if (el || e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (t && t.isContentEditable)) return;
    buf = (buf + e.key).slice(-20);
    var b = norm(buf);
    for (var i = 0; i < KEYS.length; i++) {
      if (b.slice(-KEYS[i].length) === KEYS[i]) { buf = ""; play(TRIGGERS[KEYS[i]]); return; }
    }
  });

  return { check: check, play: play, close: close };
})();
