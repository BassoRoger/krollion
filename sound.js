// Krøllions lyde laves i browseren med Web Audio. Grisegryntet er en optagelse: "Pig grunt" af erdie (freesound.org), CC BY 3.0, via Wikimedia Commons.
window.KrollionSound = (function () {
  "use strict";
  var ac = null, master = null;
  var muted = localStorage.getItem("krollion-muted") === "1";

  function ctx() {
    if (!ac) {
      var A = window.AudioContext || window.webkitAudioContext;
      if (!A) return null;
      ac = new A(); master = ac.createGain(); master.gain.value = 0.5; master.connect(ac.destination);
    }
    if (ac.state === "suspended") ac.resume();
    return ac;
  }

  function tone(freq, dur, type, vol, delay, slideTo) {
    var c = ctx(); if (!c || muted) return;
    var t = c.currentTime + (delay || 0);
    var o = c.createOscillator(), g = c.createGain();
    o.type = type || "square"; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
  }

  // Et grisegrynt: ru stemmebånd (savtak med hurtig ruhed) gennem næsens formanter, plus en snøften af luft
  function grunt(delay, pitch, dur) {
    var c = ctx(); if (!c || muted) return;
    var t = c.currentTime + (delay || 0);
    var o = c.createOscillator(); o.type = "sawtooth";
    o.frequency.setValueAtTime(pitch * 0.8, t);
    o.frequency.linearRampToValueAtTime(pitch * 1.15, t + dur * 0.35);
    o.frequency.exponentialRampToValueAtTime(pitch * 0.7, t + dur);
    var rough = c.createOscillator(), rg = c.createGain(); rough.type = "square"; rough.frequency.value = 38; rg.gain.value = 0.45;
    var amp = c.createGain(); amp.gain.value = 0.55; rough.connect(rg); rg.connect(amp.gain);
    var out = c.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(0.5, t + 0.03);
    out.gain.setValueAtTime(0.5, t + dur * 0.6);
    out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(amp);
    [[420, 4, 1], [1150, 6, 0.6], [2600, 8, 0.25]].forEach(function (fm) {
      var f = c.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = fm[0]; f.Q.value = fm[1];
      var g = c.createGain(); g.gain.value = fm[2] * 3; amp.connect(f); f.connect(g); g.connect(out);
    });
    out.connect(master);
    o.start(t); rough.start(t); o.stop(t + dur + 0.05); rough.stop(t + dur + 0.05);
    noise(dur * 0.8, 0.06, delay, 900, 500);
  }

  // Optagede lyde hentes én gang og afspilles gennem samme lydstyrke og lydknap som resten
  var SAMPLES = {};
  function sample(url, vol) {
    var c = ctx(); if (!c || muted) return true;
    var b = SAMPLES[url];
    if (!b) {
      SAMPLES[url] = "loading";
      fetch(url).then(function (r) { return r.arrayBuffer(); })
        .then(function (d) { return new Promise(function (ok, no) { c.decodeAudioData(d, ok, no); }); })
        .then(function (buf) { SAMPLES[url] = buf; play(buf); })
        .catch(function () { SAMPLES[url] = "fail"; });
      return true;
    }
    if (b === "loading") return true;
    if (b === "fail") return false;
    play(b); return true;
    function play(buf) {
      var src = c.createBufferSource(), g = c.createGain(); src.buffer = buf;
      src.playbackRate.value = 0.92 + Math.random() * 0.16; g.gain.value = vol || 1;
      src.connect(g); g.connect(master); src.start();
    }
  }

  function noise(dur, vol, delay, from, to) {
    var c = ctx(); if (!c || muted) return;
    var t = c.currentTime + (delay || 0);
    var len = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    var src = c.createBufferSource(); src.buffer = buf;
    var f = c.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 1.2;
    f.frequency.setValueAtTime(from || 800, t); f.frequency.exponentialRampToValueAtTime(to || 800, t + dur);
    var g = c.createGain(); g.gain.setValueAtTime(vol || 0.2, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(master); src.start(t);
  }

  var S = {
    // grisen sendes af sted: lille fanfare
    start: function () { [392, 494, 587, 784].forEach(function (f, i) { tone(f, 0.12, "square", 0.12, i * 0.08); }); },
    // nedtælling før spørgsmålet
    count: function (last) { tone(last ? 880 : 520, last ? 0.18 : 0.08, "square", 0.12); },
    // tastetryk
    key: function () { tone(1400 + Math.random() * 300, 0.02, "square", 0.03); },
    // forkert svar: dybt brum
    wrong: function () { tone(160, 0.22, "sawtooth", 0.14, 0, 110); noise(0.12, 0.08, 0, 300, 200); },
    // forslag "Mente du ...?"
    hint: function () { tone(660, 0.08, "triangle", 0.12); tone(880, 0.1, "triangle", 0.12, 0.07); },
    // rigtigt svar: grisen gnasker
    chomp: function () { for (var i = 0; i < 3; i++) noise(0.06, 0.18, i * 0.11, 1800, 600); },
    // grisen løber: korte trin, hurtigere ved sjældne svar
    step: function () { tone(120 + Math.random() * 20, 0.04, "triangle", 0.08); },
    // niveauet afsløres: højere og længere jo sjældnere (0 til 4)
    tier: function (n) {
      var notes = [[523], [523, 659], [523, 659, 784], [523, 659, 784, 1047], [523, 659, 784, 1047, 1319, 1568]][n] || [523];
      notes.forEach(function (f, i) { tone(f, 0.16 + (i === notes.length - 1 ? 0.25 : 0), "square", 0.11, i * 0.09); });
      if (n === 4) noise(0.6, 0.06, 0.45, 6000, 9000);
    },
    // grisen fik ikke noget: stempel
    stamp: function () { noise(0.09, 0.3, 0, 400, 150); tone(90, 0.12, "sine", 0.25); },
    // klistermærket slås på skærmen: et tørt klask og en dyb bump
    sticker: function () { noise(0.05, 0.45, 0, 2600, 900); noise(0.12, 0.25, 0.01, 500, 160); tone(75, 0.18, "sine", 0.3, 0, 45); },
    // tiden er ved at løbe ud
    tick: function () { tone(1000, 0.04, "square", 0.08); },
    // lastbilen
    engine: function (dur) { tone(55, dur, "sawtooth", 0.06, 0, 70); noise(dur, 0.05, 0, 200, 260); },
    clunk: function () { noise(0.1, 0.3, 0, 300, 120); tone(70, 0.15, "sine", 0.2); },
    oink: function () { if (!sample("assets/oink.mp3", 1.6)) { grunt(0, 125, 0.2); grunt(0.24, 105, 0.3); } },
    // vægten vises
    weigh: function () { [784, 988, 1175].forEach(function (f, i) { tone(f, 0.22, "triangle", 0.12, i * 0.12); }); },
    whoosh: function () { noise(1.6, 0.12, 0, 300, 2400); noise(1.2, 0.08, 0.6, 2400, 400); },
    click: function () { tone(900, 0.03, "square", 0.05); },
    // vægtskalen: nålen kører, og hvert niveau den passerer, giver en højere tone
    rise: function (n) { var f = 330 * Math.pow(1.335, n); tone(f, 0.12, "square", 0.12); tone(f * 1.5, 0.1, "triangle", 0.06, 0.04); },
    tickle: function (n) { tone(500 + n * 90, 0.025, "triangle", 0.04); },
    // Krøllion-øjeblikket: lang stigende sus og et dybt brag
    krollion: function () { noise(1.4, 0.12, 0, 300, 7000); tone(60, 1.4, "sawtooth", 0.08, 0, 220); tone(45, 0.5, "sine", 0.4, 1.45, 30); noise(0.3, 0.3, 1.45, 900, 120); }
  };

  return {
    play: function (name, arg) { if (!muted && S[name]) try { S[name](arg); } catch (e) {} },
    isMuted: function () { return muted; },
    toggle: function () { muted = !muted; localStorage.setItem("krollion-muted", muted ? "1" : "0"); if (!muted) ctx(); return muted; },
    unlock: function () { ctx(); }
  };
})();
