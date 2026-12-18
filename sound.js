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

  // ---------- julemusik: "Glade jul" (Stille Nacht, Franz Gruber 1818, fri af ophavsret) som stille spilledåse ----------
  // Melodien i ottendedele (6/8). Toner som MIDI-numre, 0 er pause.
  var MEL = [[67,3],[69,1],[67,2],[64,6],[67,3],[69,1],[67,2],[64,6],[74,4],[74,2],[71,6],[72,4],[72,2],[67,6],
    [69,4],[69,2],[72,3],[71,1],[69,2],[67,3],[69,1],[67,2],[64,6],[69,4],[69,2],[72,3],[71,1],[69,2],[67,3],[69,1],[67,2],[64,6],
    [74,4],[74,2],[77,3],[74,1],[71,2],[72,6],[76,6],[72,3],[67,1],[64,2],[67,3],[65,1],[62,2],[60,12],[0,6]];
  // basnoter på hvert taktslag (6 ottendedele): C, G og F
  var BASS = [48,48,48,48,43,43,48,48,53,48,53,48,43,48,48,48];
  var EIGHTH = 0.36, musicOn = false, musicWant = false, nextT = 0, idx = 0, pos = 0, timer = null;
  function mfreq(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function bell(freq, t, vol, dur) {
    var c = ac, o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain();
    o.type = "sine"; o.frequency.value = freq; o2.type = "sine"; o2.frequency.value = freq * 3.01;
    var g2 = c.createGain(); g2.gain.value = 0.18;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(musicBus);
    o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
  }
  var musicBus = null;
  function schedule() {
    if (!ac || !musicOn) return;
    while (nextT < ac.currentTime + 0.6) {
      var n = MEL[idx];
      if (pos % 6 === 0) { var b = BASS[Math.floor(pos / 6) % BASS.length]; bell(mfreq(b), nextT, 0.05, 2.2); }
      if (n[0]) bell(mfreq(n[0]), nextT, 0.09, Math.max(0.9, n[1] * EIGHTH * 1.4));
      nextT += n[1] * EIGHTH; pos += n[1]; idx++;
      if (idx >= MEL.length) { idx = 0; pos = 0; }
    }
  }
  function startMusic() {
    var c = ctx(); if (!c || musicOn) return;
    if (!musicBus) { musicBus = c.createGain(); musicBus.gain.value = 0.35; musicBus.connect(master); }
    musicOn = true; nextT = c.currentTime + 0.3; idx = 0; pos = 0;
    musicBus.gain.cancelScheduledValues(c.currentTime); musicBus.gain.setValueAtTime(0.0001, c.currentTime);
    musicBus.gain.exponentialRampToValueAtTime(0.35, c.currentTime + 3);
    timer = setInterval(schedule, 200); schedule();
  }
  function stopMusic() {
    if (!musicOn) return; musicOn = false; clearInterval(timer);
    if (musicBus && ac) { musicBus.gain.cancelScheduledValues(ac.currentTime); musicBus.gain.setTargetAtTime(0.0001, ac.currentTime, 0.3); }
  }
  function xmas() { var d = new Date(); return d.getMonth() === 11 && d.getDate() <= 26; }
  function syncMusic() { if (musicWant && !muted && xmas() && userGesture) startMusic(); else stopMusic(); }
  var userGesture = false;
  ["pointerdown", "keydown"].forEach(function (ev) {
    window.addEventListener(ev, function () { if (!userGesture) { userGesture = true; syncMusic(); } }, { once: true });
  });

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
    krollion: function () { noise(1.4, 0.12, 0, 300, 7000); tone(60, 1.4, "sawtooth", 0.08, 0, 220); tone(45, 0.5, "sine", 0.4, 1.45, 30); noise(0.3, 0.3, 1.45, 900, 120); },
    // brainrot-mellemsekvenser (brainrot.js)
    boom: function () { tone(70, 0.9, "sine", 0.55, 0, 28); tone(140, 0.25, "triangle", 0.2, 0, 50); noise(0.35, 0.35, 0, 700, 90); },
    drop: function () { noise(0.9, 0.1, 0, 400, 5000); tone(55, 1.6, "sine", 0.6, 0.9, 32); tone(110, 1.2, "sawtooth", 0.12, 0.9, 50); noise(0.4, 0.3, 0.9, 900, 100); },
    sparkle: function () { [1568, 2093, 2637].forEach(function (f, i) { tone(f * (0.95 + Math.random() * 0.1), 0.12, "triangle", 0.06, i * 0.05); }); },
    // et kort beat på 3 sekunder: stortromme, hihat og en bas med en lille melodi
    beat: function () {
      var spb = 0.25, bass = [55, 55, 82, 55, 73, 55, 82, 98];
      for (var i = 0; i < 12; i++) {
        var t = i * spb;
        tone(150, 0.18, "sine", 0.5, t, 40);
        noise(0.04, 0.08, t + spb / 2, 7000, 9000);
        if (i % 4 === 2) noise(0.12, 0.2, t, 1800, 900);
        tone(bass[i % 8] * 2, 0.2, "square", 0.08, t);
        if (i % 2 === 0) tone(bass[(i + 3) % 8] * 8, 0.1, "square", 0.05, t + spb / 2);
      }
    },
    bleep: function (hi) { tone(hi ? 1320 : 880, 0.14, "square", 0.12); },
    sizzle: function () { for (var i = 0; i < 6; i++) noise(0.7, 0.07, i * 0.5, 5000 + Math.random() * 2000, 3000); },
    npc: function () { grunt(0, 78, 0.28); }
  };

  return {
    play: function (name, arg) { if (!muted && S[name]) try { S[name](arg); } catch (e) {} },
    isMuted: function () { return muted; },
    toggle: function () { muted = !muted; localStorage.setItem("krollion-muted", muted ? "1" : "0"); if (!muted) ctx(); syncMusic(); return muted; },
    music: function (on) { musicWant = on; syncMusic(); },
    musicPlaying: function () { return musicOn; },
    unlock: function () { ctx(); }
  };
})();
