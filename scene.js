// Krøllions pixelverden. Vandret bane fra stalden til slagteriet.
// Tegnes i lav opløsning (216 pixels høj) og skaleres op til hele skærmen med skarpe pixels.
window.KrollionScene = (function () {
  "use strict";

  var LH = 288;              // logisk højde i pixels
  var PX_PER_POINT = 4;      // 1 point = 1 meter = 4 pixels bane
  var MAX_POINTS = 700;
  var BIOME_W = 100 * PX_PER_POINT;
  var START_X = 70;

  var BIOMES = [
    { name: "Stalden",         sky: "#6fb8e6", hill: "#6fae3a", ground: "#e2b545", top: "#b98a26" },
    { name: "Mudderpølen",     sky: "#74bde4", hill: "#5f9e32", ground: "#5d9a2e", top: "#3f7520" },
    { name: "Æblehaven",       sky: "#7cc2e6", hill: "#4f9a2c", ground: "#6aae34", top: "#4a8424" },
    { name: "Kornmarken",      sky: "#86c6e8", hill: "#b39a30", ground: "#dcb23a", top: "#b0861c" },
    { name: "Bøgeskoven",      sky: "#6ab0d6", hill: "#2f6a26", ground: "#6a4a24", top: "#4c3416" },
    { name: "Kartoffelmarken", sky: "#8cc4e2", hill: "#7d8a3a", ground: "#8a5c2c", top: "#64401c" },
    { name: "Køkkenhaven",     sky: "#f0b884", hill: "#6f8f34", ground: "#7a5430", top: "#5a3a1e" },
    { name: "Slagteriet",      sky: "#d79a78", hill: "#8a7f72", ground: "#9a9488", top: "#7e786d" }
  ];

  var C = {
    ink: "#231a14", paper: "#f3ecdf", pig: "#eba7a2", pigShade: "#cf8682", pigLight: "#f8cdc7",
    pigDeep: "#a9625f", gold: "#e7c45a", goldShade: "#c19a32", goldLight: "#f6e4a1",
    wood: "#a8643f", woodDark: "#7b4429", barn: "#c8321f", barnDark: "#8a2a21", roof: "#5c3a22",
    mud: "#5a3c22", mudLight: "#74512f", reed: "#4f6a2a", apple: "#e0321f", leaf: "#3f9a2c",
    leafDark: "#2c7420", trunk: "#6b4a30", wheat: "#f2cc45", wheatDark: "#b8963f", beech: "#8a8f86",
    canopy: "#24702a", acorn: "#8e5a2c", potato: "#c9a46a", cabbage: "#7fae5c", carrot: "#e07b2e",
    wall: "#d9d3c7", wallDark: "#b7b0a2", steel: "#6d7377", cloud: "#f6f1e6", sun: "#f0cf6a"
  };

  var SCALE = 1.5;           // hovedlærredet er 1,5 gange så fint som verdenen
  var canvas, mctx, lo, ctx, W = 384;
  var sprite = null, goldSprite = null;
  var pigX = START_X, targetX = START_X;
  var fat = 0, targetFat = 0;  // 0 til 1
  var golden = false, walking = false, onArrive = null;
  // easter eggs: øf ved klik, solbriller (Konami), nissehue og sne i december, nat mellem kl. 0 og 4
  var previewing = false;
  var extras = { shades: false, xmas: false, night: false }, poke = 0, bubble = null, pigBox = null, headShake = 0, snow = [];
  var skin = null, ACC = {};
  // tilbehør i grisens billedkoordinater (215 x 124): midtpunkt x, y og bredde
  var ACC_POS = {
    sunglasses: { x: 184, y: 36, w: 50, back: false },
    chain:      { x: 150, y: 66, w: 30, h: 40, back: false },
    hat:        { x: 172, y: 6,  w: 84, back: false },
    cap:        { x: 176, y: 10, w: 60, back: false },
    skateboard: { x: 108, y: 128, w: 230, back: true },
    guitar:     { x: 86,  y: 2, w: 92, back: false },
    helmet:     { x: 180, y: 38, w: 84, back: false },
    crown:      { x: 170, y: 4,  w: 46, back: false },
    cape:       { x: 96,  y: 26, w: 118, back: false }
  };
  var speed = 1, camX = 0, shake = 0, dust = [];
  var IMG = {};
  var ending = null;
  var lowPower = false;           // slutanimation med lastbilen

  // ---------- hjælpere ----------

  function R(x, y, w, h, col) {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  // pixel-ellipse: tegnes som vandrette striber
  function E(cx, cy, rx, ry, col) {
    ctx.fillStyle = col;
    for (var dy = -ry; dy <= ry; dy++) {
      var hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry))));
      ctx.fillRect(Math.round(cx - hw), Math.round(cy + dy), hw * 2 + 1, 1);
    }
  }
  function snd(n, a) { if (window.KrollionSound) window.KrollionSound.play(n, a); }
  function hash(n) { var s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); }
  function groundY() { return Math.round(LH * 0.74); }
  function biomeIndex(x) { return Math.max(0, Math.min(BIOMES.length - 1, Math.floor((x - START_X) / BIOME_W))); }

  // ---------- baggrund ----------

  var cloudImg = null, sunImg = null;
  // ---------- juletema: sne på alle overflader og julekæder på stald, buske og træer ----------
  // Sneen laves én gang pr. billede: hver pixel med luft over sig får et lag sne.
  function snowy(img) {
    if (!img || !img.width) return img;
    if (img._snow) return img._snow;
    var w = img.width, h = img.height, c = document.createElement("canvas"); c.width = w; c.height = h;
    var g = c.getContext("2d"); g.drawImage(img, 0, 0);
    var d = g.getImageData(0, 0, w, h), p = d.data, th = Math.max(2, Math.min(9, Math.round(h * 0.035))), edges = [];
    var A = function (x, y) { return p[(y * w + x) * 4 + 3]; };
    for (var x = 0; x < w; x++) {
      for (var y = 0; y < h; y++) {
        if (A(x, y) < 128 || (y > 0 && A(x, y - 1) >= 128)) continue;
        var t2 = th + ((x * 7 + y * 3) % 3) - 1;
        for (var k = 0; k < t2 && y + k < h; k++) {
          var i = ((y + k) * w + x) * 4; if (p[i + 3] < 128) break;
          var bottom = k === t2 - 1;
          p[i] = bottom ? 214 : 246; p[i + 1] = bottom ? 226 : 249; p[i + 2] = bottom ? 240 : 255;
        }
        edges.push([x, y + t2]);
      }
    }
    g.putImageData(d, 0, 0);
    // pærer til julekæden: et punkt ca. hver 5. % af bredden langs den øverste kant
    var step = Math.max(8, Math.round(w / 18)), bulbs = [], used = {};
    edges.forEach(function (e) { var col = Math.floor(e[0] / step); if (!used[col] && e[1] < h * 0.75) { used[col] = 1; bulbs.push(e); } });
    c._bulbs = bulbs;
    img._snow = c;
    return c;
  }
  var NO_SNOW = { pig0: 1, pig1: 1, pig2: 1, pig3: 1, truck: 1 };
  // vinterfarver laves én gang pr. billede: jorden fryser blåhvid, bakkerne bliver blege og snedækkede
  function wintry(img, kind) {
    if (!img || !img.width) return img;
    var k = "_w_" + kind; if (img[k]) return img[k];
    var c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
    var g = c.getContext("2d");
    g.filter = kind === "ground" ? "saturate(0.8) brightness(1)" : kind === "hills" ? "saturate(0.25) brightness(1.25)" : "saturate(0.7)";
    g.drawImage(img, 0, 0); g.filter = "none";
    g.globalCompositeOperation = "source-atop";
    g.fillStyle = kind === "ground" ? "rgba(170, 205, 240, 0.12)" : kind === "hills" ? "rgba(235, 242, 255, 0.45)" : "rgba(200, 220, 245, 0.12)";
    g.fillRect(0, 0, c.width, c.height);
    if (kind === "ground") {   // rimfrost og iskrystaller i jorden
      for (var i = 0; i < c.width * c.height / 700; i++) {
        var x = Math.floor(hash(i * 3 + 1) * c.width), y = Math.floor(hash(i * 5 + 2) * c.height);
        g.fillStyle = hash(i + 9) < 0.5 ? "rgba(255,255,255,0.8)" : "rgba(190,225,255,0.7)";
        g.fillRect(x, y, hash(i + 4) < 0.3 ? 2 : 1, 1);
      }
      for (i = 0; i < c.width / 40; i++) {   // isårer
        var ix = Math.floor(hash(i + 50) * c.width), iy = Math.floor(c.height * (0.35 + hash(i + 60) * 0.55));
        g.fillStyle = "rgba(220, 240, 255, 0.35)";
        g.fillRect(ix, iy, 6 + Math.floor(hash(i + 70) * 18), 1);
      }
    }
    img[k] = c; return c;
  }
  var KIND = { g_yard: "ground", g_grass: "ground", g_wheat: "ground", g_forest: "ground", g_field: "ground", g_mud: "ground", g_concrete: "ground", hills: "hills", tufts: "plant", bush: "plant", appletree: "plant", beech: "plant", wheat: "plant", potato: "plant", cabbage: "plant" };
  function pic(name) {
    var im = IMG[name];
    if (!extras.xmas || NO_SNOW[name] || !im) return im;
    if (KIND[name]) im = wintry(im, KIND[name]);
    return snowy(im);
  }
  var LIGHT_COLORS = ["#ff3b3b", "#ffd23b", "#3bff6a", "#3bb6ff", "#ff6bd8"];
  function lights(img, x, y, sx, sy) {
    if (!extras.xmas || !img || !img._bulbs) return;
    var t = performance.now(), r = Math.max(2, Math.round(3 * sx * 2));
    img._bulbs.forEach(function (b, i) {
      var on = lowPower || Math.floor(t / 450 + i * 1.7) % 3 !== 0;
      var px = Math.round(x + b[0] * sx), py = Math.round(y + b[1] * sy + r);
      mctx.fillStyle = "#2a3a22"; mctx.fillRect(px - 1, py - r - 2, 2, 3);
      mctx.globalAlpha = on ? 1 : 0.35; mctx.fillStyle = LIGHT_COLORS[i % LIGHT_COLORS.length];
      mctx.fillRect(px - r, py - r, r * 2, r * 2);
      if (on && !lowPower) { mctx.globalAlpha = 0.25; mctx.fillRect(px - r * 2, py - r * 2, r * 4, r * 4); }
      mctx.globalAlpha = 1;
    });
  }
  var LIGHTS = { barn: 1, bush: 1, appletree: 1, beech: 1, fence: 1, slaughterhouse: 1 };

  function loadImg(src, cb) { var i = new Image(); i.onload = function () { cb(i); }; i.src = src; }

  // Himmel, sol og skyer i fuld opløsning. Skyerne driver hele tiden.
  function drawSkyHi(camX, t) {
    var b = BIOMES[biomeIndex(camX + W / 2)];
    var cw = canvas.width, ch = canvas.height;
    mctx.fillStyle = b.sky; mctx.fillRect(0, 0, cw, ch);
    var sky = IMG.sky;
    if (sky) {   // himmelbillede, spejlet side om side og flyttet meget langsomt
      var sh = Math.round(groundY() * SCALE), sw = Math.round(sky.width * sh / sky.height);
      var off = Math.round(camX * SCALE * 0.05) % (sw * 2);
      for (var k = 0, x = -off; x < cw; k++, x += sw) {
        if (k % 2) { mctx.save(); mctx.translate(x + sw, 0); mctx.scale(-1, 1); mctx.drawImage(sky, 0, 0, sw, sh); mctx.restore(); }
        else mctx.drawImage(sky, x, 0, sw, sh);
      }
      if (extras.xmas) {   // bleg vinterhimmel: grå-blå foroven, lys mod horisonten
        mctx.globalAlpha = 0.62; mctx.fillStyle = "#c9d6e6"; mctx.fillRect(0, 0, cw, sh);
        mctx.globalAlpha = 0.35; mctx.fillStyle = "#eef2f7"; mctx.fillRect(0, Math.round(sh * 0.55), cw, Math.round(sh * 0.45));
        mctx.globalAlpha = 1;
      }
      if (biomeIndex(camX + W / 2) === 7) { mctx.globalAlpha = 0.35; mctx.fillStyle = "#ff9a5a"; mctx.fillRect(0, 0, cw, sh); mctx.globalAlpha = 1; }
    }
    if (sunImg && !extras.night) {
      var bobSun = Math.round(Math.sin(t / 1400) * 2);
      var sx0 = Math.round(cw - sunImg.width - 40 - (camX * 0.03) % 30);
      if (extras.xmas) {   // lav, bleg vintersol bag et tyndt skylag
        var ws = sunImg._winter;
        if (!ws) { ws = document.createElement("canvas"); ws.width = sunImg.width; ws.height = sunImg.height; var wg = ws.getContext("2d"); wg.filter = "saturate(0.2) brightness(1.35)"; wg.drawImage(sunImg, 0, 0); sunImg._winter = ws; }
        mctx.globalAlpha = 0.75; mctx.drawImage(ws, sx0 + 20, Math.round(groundY() * SCALE * 0.38) + bobSun, Math.round(ws.width * 0.75), Math.round(ws.height * 0.75)); mctx.globalAlpha = 1;
      } else mctx.drawImage(sunImg, sx0, 18 + bobSun);
    }
    if (cloudImg) {
      var span = cw + 400;
      for (var i = 0; i < 6; i++) {
        var sc = 0.55 + hash(i + 4) * 0.6;
        var w = Math.round(cloudImg.width * sc), h = Math.round(cloudImg.height * sc);
        var speed = lowPower ? 0 : 0.006 + hash(i + 2) * 0.01;
        var x = (((i * span / 6) - camX * 0.25 * sc - t * speed) % span + span) % span - 200;
        var y = 14 + hash(i + 9) * ch * 0.28;
        mctx.drawImage(cloudImg, Math.round(x), Math.round(y), w, h);
      }
    }
  }

  function drawHills(camX) {
    var gy = groundY();
    var off = camX * 0.4;
    for (var x = -2; x < W + 2; x++) {
      var wx = x + off;
      var b = BIOMES[biomeIndex(wx / 0.4 * 0.4 + camX * 0.6)];
      var h = 22 + Math.sin(wx / 37) * 9 + Math.sin(wx / 13) * 3;
      R(x, gy - h, 1, h, b.hill);
    }
  }

  function drawGround(camX) {
    var gy = groundY();
    for (var x = 0; x < W; x += 2) {
      var b = BIOMES[biomeIndex(camX + x)];
      R(x, gy, 2, LH - gy, b.ground);
      R(x, gy, 2, 3, b.top);
      if (hash(Math.floor((camX + x) / 2)) > 0.8) R(x, gy + 6 + hash(camX + x) * 30, 2, 1, b.top);
    }
  }

  // ---------- rekvisitter pr. område ----------

  function propsFor(i, x0, camX) {
    var gy = groundY();
    var sx = function (wx) { return wx - camX; };
    var k, x;
    return; // alle rekvisitter tegnes nu som billeder i fuld opløsning
    if (i === -1) {
      x = sx(x0 - 40);
      R(x, gy - 74, 86, 74, C.barn);
      for (k = 0; k < 86; k += 6) R(x + k, gy - 74, 1, 74, C.barnDark);
      for (k = 0; k < 14; k++) R(x - 4 + k * 3, gy - 74 - k * 2, 94 - k * 6, 2, C.roof);
      R(x + 30, gy - 40, 26, 40, C.woodDark);
      R(x + 31, gy - 39, 11, 38, C.wood); R(x + 44, gy - 39, 11, 38, C.wood);
      for (k = 0; k < 6; k++) { R(sx(x0 + 120 + k * 22), gy - 18, 3, 18, C.wood); }
      R(sx(x0 + 118), gy - 15, 114, 2, C.wood); R(sx(x0 + 118), gy - 8, 114, 2, C.wood);
      for (k = 0; k < 9; k++) R(sx(x0 + 260 + k * 14), gy - 2, 8, 2, C.wheatDark);
    } else if (i === 1) { // mudderpøle
      for (k = 0; k < 4; k++) {
        x = sx(x0 + 40 + k * 95);
        E(x, gy + 8, 30, 5, C.mud); E(x - 4, gy + 7, 18, 2, C.mudLight);
        R(x + 26, gy - 16, 2, 16, C.reed); R(x + 30, gy - 22, 2, 22, C.reed); R(x + 34, gy - 13, 2, 13, C.reed);
      }
    } else if (i === 2) { // æblehave
      for (k = 0; k < 5; k++) {
        x = sx(x0 + 30 + k * 80);
        R(x - 4, gy - 46, 8, 46, C.trunk);
        E(x, gy - 58, 26, 20, C.leafDark); E(x - 4, gy - 62, 22, 16, C.leaf);
        for (var a = 0; a < 6; a++) R(x - 18 + hash(k * 7 + a) * 36, gy - 72 + hash(k * 3 + a) * 26, 3, 3, C.apple);
      }
    } else if (i === 3) { // kornmark
      for (k = 0; k < BIOME_W; k += 3) {
        x = sx(x0 + k);
        var h = 18 + hash(k) * 10;
        R(x, gy - h, 1, h, C.wheatDark);
        R(x, gy - h - 4, 2, 5, C.wheat);
      }
    } else if (i === 4) { // bøgeskov
      for (k = 0; k < 7; k++) {
        x = sx(x0 + 10 + k * 58);
        R(x - 5, gy - 120, 10, 120, C.beech);
        R(x - 5, gy - 120, 2, 120, C.paper);
        E(x, gy - 124, 34, 22, C.canopy);
      }
    } else if (i === 5) { // kartoffelmark
      for (k = 0; k < 9; k++) {
        x = sx(x0 + k * 44);
        E(x + 20, gy + 1, 20, 4, C.top || "#5c3a22");
        for (var p = 0; p < 4; p++) R(x + 8 + p * 7, gy - 8 - hash(k + p) * 4, 3, 8, C.leaf);
      }
    } else if (i === 6) { // køkkenhave
      for (k = 0; k < 10; k++) {
        x = sx(x0 + 20 + k * 38);
        E(x, gy - 5, 8, 6, C.cabbage); E(x, gy - 6, 4, 3, C.leaf);
        R(x + 18, gy - 10, 2, 10, C.leaf);
      }
    } else if (i === 7) { // slagteriet
      x = sx(x0 + 60);
      R(x, gy - 96, 220, 96, C.wall);
      for (k = 0; k < 8; k++) R(x + 14 + k * 26, gy - 70, 14, 12, C.steel);
      R(x, gy - 100, 220, 6, C.wallDark);
      R(x + 40, gy - 92, 140, 16, C.ink);
      ctx.fillStyle = C.paper; ctx.font = "bold 11px monospace"; ctx.textAlign = "center"; ctx.textBaseline = "top";
      ctx.fillText("SLAGTERIET", x + 110, gy - 89);
      R(x + 90, gy - 44, 40, 44, C.steel);
    }
  }

  // skilt ved hvert område
  function sign(i, camX) {
    return;
    var gy = groundY();
    var x = START_X + i * BIOME_W - camX + 10;
    if (x < -80 || x > W + 10) return;
    var label = BIOMES[i].name.toUpperCase();
    ctx.font = "bold 8px monospace";
    var w = Math.ceil(ctx.measureText(label).width) + 10;
    R(x + w / 2 - 1, gy - 30, 3, 30, C.woodDark);
    R(x - 1, gy - 47, w + 2, 22, C.ink);
    R(x, gy - 46, w, 20, C.wood);
    ctx.fillStyle = C.paper; ctx.textAlign = "left"; ctx.textBaseline = "top";
    ctx.fillText(label, x + 5, gy - 44);
    ctx.fillText(i * 100 + " m", x + 5, gy - 35);
  }

  // ---------- mad på stien ----------

  function food(camX) {
    var gy = groundY();
    var from = Math.floor((camX - 20) / 14), to = Math.ceil((camX + W + 20) / 14);
    for (var n = from; n <= to; n++) {
      var wx = n * 14 + hash(n) * 6;
      if (wx < START_X + 30 || wx <= pigX + 18) continue; // grisen har spist det
      if (wx > START_X + MAX_POINTS * PX_PER_POINT) continue;
      var x = wx - camX, i = biomeIndex(wx);
      if (hash(n + 3) < 0.35) continue;
      if (i === 0) { R(x, gy - 3, 5, 3, C.wheat); }
      else if (i === 1) { R(x, gy - 2, 4, 2, C.mudLight); }
      else if (i === 2) { R(x, gy - 4, 4, 4, C.apple); R(x + 1, gy - 5, 1, 1, C.leaf); }
      else if (i === 3) { R(x, gy - 4, 2, 4, C.wheat); R(x + 2, gy - 3, 2, 3, C.wheatDark); }
      else if (i === 4) { R(x, gy - 4, 3, 4, C.acorn); R(x, gy - 5, 3, 1, C.trunk); }
      else if (i === 5) { E(x + 2, gy - 2, 3, 2, C.potato); }
      else if (i === 6) { R(x, gy - 6, 2, 6, C.carrot); R(x, gy - 8, 2, 2, C.leaf); }
    }
  }

  // ---------- grisen ----------

  function pig(x, y, t) {
    var f = fat;
    var body = golden ? C.gold : C.pig, shade = golden ? C.goldShade : C.pigShade;
    var light = golden ? C.goldLight : C.pigLight;
    var rx = Math.round(23 + f * 22), ry = Math.round(15 + f * 12);
    var cy = y - ry - 7;
    var step = walking ? Math.floor(t / 110) % 2 : 0;
    ctx.globalAlpha = 0.22; E(x, y + 1, rx + 3, 3, C.ink); ctx.globalAlpha = 1;
    // ben med klove
    [-rx + 8, -rx + 16, rx - 16, rx - 8].forEach(function (lx, k) {
      var lift = walking && (k + step) % 2 ? 3 : 0;
      R(x + lx - 1, cy + ry - 5 - lift, 8, 13, C.ink);
      R(x + lx, cy + ry - 5 - lift, 6, 11, k % 2 ? shade : C.pigDeep);
      R(x + lx, cy + ry + 4 - lift, 6, 2, C.ink);
    });
    // krop
    E(x, cy, rx + 1, ry + 1, C.ink);
    E(x, cy, rx, ry, body);
    E(x, cy + Math.round(ry * 0.5), Math.round(rx * 0.86), Math.round(ry * 0.42), shade);
    E(x - Math.round(rx * 0.25), cy - Math.round(ry * 0.5), Math.round(rx * 0.42), Math.round(ry * 0.2), light);
    // pletter af mudder
    R(x - Math.round(rx * 0.5), cy + 2, 4, 2, "#b07a62"); R(x + Math.round(rx * 0.2), cy - 4, 3, 2, "#b07a62");
    // hoved
    var hx = x + rx - 4, hy = cy - Math.round(ry * 0.35);
    var chew = walking && Math.floor(t / 140) % 2;
    E(hx, hy, 15, 13, C.ink);
    E(hx, hy, 14, 12, body);
    E(hx - 3, hy - 6, 7, 3, light);
    E(hx - 2, hy + 7, 10, 3, shade);
    // ører
    R(hx - 9, hy - 18, 8, 9, C.ink); R(hx - 8, hy - 17, 6, 7, shade); R(hx - 7, hy - 16, 3, 4, C.pigDeep);
    R(hx + 1, hy - 17, 7, 8, C.ink); R(hx + 2, hy - 16, 5, 6, shade);
    // øje med glimt
    R(hx + 3, hy - 4, 4, 4, C.ink); R(hx + 4, hy - 4, 1, 1, C.paper);
    R(hx + 2, hy - 6, 6, 1, C.ink);
    // tryne
    R(hx + 11, hy - 2 + chew, 9, 11, C.ink);
    R(hx + 12, hy - 1 + chew, 7, 9, shade);
    R(hx + 12, hy - 1 + chew, 7, 2, light);
    R(hx + 14, hy + 3 + chew, 1, 3, C.ink); R(hx + 17, hy + 3 + chew, 1, 3, C.ink);
    // mund
    R(hx + 5, hy + 8, 7, 1 + chew, C.ink);
    // krøllet hale
    var tx = x - rx - 1, ty = cy - Math.round(ry * 0.3), w = Math.floor(t / 300) % 2;
    R(tx - 3, ty, 4, 2, C.ink);
    R(tx - 7, ty - 4 - w, 2, 5, C.ink);
    R(tx - 6, ty - 7 - w, 5, 2, C.ink);
    R(tx - 2, ty - 6 - w, 2, 4, C.ink);
    R(tx - 4, ty - 3 - w, 3, 1, C.ink);
  }

  // fluer der summer om grisen og over mudderet
  function flies(camX, px, py, t) {
    if (lowPower) return;
    var list = [];
    var n = 3 + Math.round(fat * 4);
    for (var i = 0; i < n; i++) {
      var a = t / (260 + i * 37) + i * 2.1;
      list.push([px + Math.cos(a) * (30 + i * 5 + fat * 20) + Math.sin(a * 2.3) * 6,
                 py - 66 - fat * 14 + Math.sin(a * 1.7) * (14 + i * 2)]);
    }
    // et par fluer over hver mudderpøl
    for (var k = 0; k < 4; k++) {
      var mx = START_X + BIOME_W + 40 + k * 95 - camX;
      if (mx < -40 || mx > W + 40) continue;
      for (var j = 0; j < 2; j++) {
        var b = t / (300 + j * 50) + k + j * 3;
        list.push([mx + Math.cos(b) * 16, groundY() - 6 + Math.sin(b * 1.9) * 6]);
      }
    }
    var flap = Math.floor(t / 50) % 2;
    list.forEach(function (p) {
      R(p[0], p[1], 2, 2, C.ink);
      R(p[0] - 1, p[1] - 1 - flap, 2, 1, "#dfe7ea");
      R(p[0] + 1, p[1] - 1 - (1 - flap), 2, 1, "#dfe7ea");
    });
  }

  // ---------- sprites i fuld opløsning ----------

  function spr(name, wx, scale, dy) {
    var img = pic(name);
    if (!img) return;
    var w = Math.round(img.width * scale), h = Math.round(img.height * scale);
    var x = Math.round((wx - camX) * SCALE - w / 2);
    if (x > canvas.width + 20 || x + w < -20) return;
    var base = Math.round(groundY() * SCALE + (dy || 0));
    mctx.globalAlpha = 0.16; mctx.fillStyle = "#1f140c";
    mctx.beginPath(); mctx.ellipse(x + w / 2, base - 2, w * 0.42, Math.max(4, h * 0.035), 0, 0, Math.PI * 2); mctx.fill();
    mctx.globalAlpha = 1;
    mctx.drawImage(img, x, base - h, w, h);
    if (LIGHTS[name]) lights(img, x, base - h, w / img.width, h / img.height);
  }

  var GROUND = ["g_yard", "g_mud", "g_grass", "g_wheat", "g_forest", "g_field", "g_field", "g_concrete"];

  // Jorden i fuld opløsning. Hvert andet stykke spejles, så sømmene ikke ses.
  function groundHi(cx) {
    var top = Math.round(groundY() * SCALE) - 4;
    var h = canvas.height - top;
    var FADE = Math.round(70 * SCALE);
    var spans = [];
    for (var i = 0; i < BIOMES.length; i++) {
      var x0 = Math.round((START_X + i * BIOME_W - cx) * SCALE), x1 = Math.round((START_X + (i + 1) * BIOME_W - cx) * SCALE);
      if (i === 0) x0 = Math.min(x0, Math.round(-cx * SCALE) - 10);
      if (i === BIOMES.length - 1) x1 = Math.max(x1, canvas.width + 10);
      spans.push([x0, x1]);
      var img = pic(GROUND[i]);
      if (img && x1 >= 0 && x0 <= canvas.width) drawGroundTiles(img, x0, Math.min(x1, canvas.width + 2), top, h, x0);
    }
    // overgange tegnes bagefter oven på næste område: forrige jord tones ud i smalle striber
    for (i = 0; i < BIOMES.length - 1; i++) {
      var im = pic(GROUND[i]); if (!im) continue;
      var edge = spans[i][1]; if (edge + FADE < 0 || edge > canvas.width) continue;
      for (var sx = 0; sx < FADE; sx += 4) {
        var gx = edge + sx; if (gx > canvas.width || gx + 4 < 0) continue;
        mctx.globalAlpha = Math.pow(1 - sx / FADE, 1.4);
        drawGroundTiles(im, gx, gx + 4, top, h, spans[i][0]);
      }
      mctx.globalAlpha = 1;
    }
  }

  // græstotter langs jordkanten skjuler foden af hegn, træer og planter
  function tuftsHi(cx) {
    var img = pic("tufts"); if (!img) return;
    var y = Math.round(groundY() * SCALE) - img.height + 10, tw = img.width;
    for (var i = 1; i <= 6; i++) {
      if (i === 5) continue;   // ikke i den pløjede kartoffelmark
      var x0 = Math.round((START_X + i * BIOME_W - cx) * SCALE), x1 = Math.round((START_X + (i + 1) * BIOME_W - cx) * SCALE);
      if (x1 < 0 || x0 > canvas.width) continue;
      mctx.save(); mctx.beginPath(); mctx.rect(x0, y, x1 - x0, img.height); mctx.clip();
      for (var k = Math.floor((Math.max(0, x0) - x0) / tw), x = x0 + k * tw; x < Math.min(x1, canvas.width); k++, x += tw) {
        if (k % 2) { mctx.save(); mctx.translate(x + tw, y); mctx.scale(-1, 1); mctx.drawImage(img, 0, 0); mctx.restore(); }
        else mctx.drawImage(img, x, y);
      }
      mctx.restore();
    }
  }

  function drawGroundTiles(img, clipL, clipR, top, h, origin) {
    var tw = Math.round(img.width * Math.max(1, h / img.height));
    mctx.save();
    mctx.beginPath(); mctx.rect(clipL, top, clipR - clipL, h); mctx.clip();
    var k = Math.floor((Math.max(clipL, 0) - origin) / tw);
    for (var x = origin + k * tw; x < Math.min(clipR, canvas.width); k++, x += tw) {
      if (k % 2) { mctx.save(); mctx.translate(x + tw, top); mctx.scale(-1, 1); mctx.drawImage(img, 0, 0, tw, Math.max(h, img.height)); mctx.restore(); }
      else mctx.drawImage(img, x, top, tw, Math.max(h, img.height));
    }
    mctx.restore();
  }

  // Bakker i baggrunden, flyttes langsomt (parallakse)
  function hillsHi(cx) {
    var img = pic("hills"); if (!img) return;
    var base = Math.round(groundY() * SCALE) + 2;
    var h = Math.round(canvas.height * 0.22), sc = h / img.height, tw = Math.round(img.width * sc);
    var off = Math.round(cx * SCALE * 0.35) % (tw * 2);
    for (var k = 0, x = -off; x < canvas.width; k++, x += tw) {
      if (k % 2) { mctx.save(); mctx.translate(x + tw, base - h); mctx.scale(-1, 1); mctx.drawImage(img, 0, 0, tw, h); mctx.restore(); }
      else mctx.drawImage(img, x, base - h, tw, h);
    }
  }

  function propsHi() {
    var b0 = START_X;
    // stalden og hegnet
    spr("barn", b0 - 30, 0.8, 4);
    for (var k = 0; k < 3; k++) spr("fence", b0 + 150 + k * 60, 0.5, 4);
    // æblehaven
    for (k = 0; k < 5; k++) spr("appletree", b0 + 2 * BIOME_W + 40 + k * 78, 0.62 + hash(k) * 0.12, 4);
    // bøgeskoven
    for (k = 0; k < 6; k++) spr("beech", b0 + 4 * BIOME_W + 30 + k * 64, 0.52 + hash(k + 5) * 0.12, 4);
    // mudderpølen
    // buske dækker overgangen mellem områderne
    for (k = 1; k < BIOMES.length; k++) spr("bush", b0 + k * BIOME_W - 10, 0.5 + hash(k + 40) * 0.12, 6);
    // kornmarken
    for (k = 0; k < 14; k++) spr("wheat", b0 + 3 * BIOME_W + 14 + k * 28, 0.6 + hash(k + 20) * 0.15, 4);
    // kartoffelmarken
    for (k = 0; k < 10; k++) spr("potato", b0 + 5 * BIOME_W + 20 + k * 38, 0.55, 4);
    // køkkenhaven
    for (k = 0; k < 12; k++) spr("cabbage", b0 + 6 * BIOME_W + 16 + k * 32, 0.75, 4);
    // slagteriet for enden
    spr("slaughterhouse", SLAUGHTER_X, 0.9, 4);
    // skilte med områdets navn
    for (k = 0; k < BIOMES.length; k++) signHi(k);
  }

  var SLAUGHTER_X = START_X + 7 * BIOME_W + 160;

  function signHi(i) {
    var img = pic("signWide"); if (!img) return;
    var label = BIOMES[i].name;
    var w = 124, h = Math.round(img.height * w / img.width);
    var cx = Math.round((START_X + i * BIOME_W + (i === 0 ? 125 : 52) - camX) * SCALE);
    if (cx - w > canvas.width || cx + w < 0) return;
    var y = Math.round(groundY() * SCALE + 6 - h);
    mctx.drawImage(img, Math.round(cx - w / 2), y, w, h);
    var size = 15;
    mctx.font = "700 " + size + "px 'Avenir Next', system-ui, sans-serif";
    while (mctx.measureText(label).width > w * 0.84 && size > 9) { size--; mctx.font = "700 " + size + "px 'Avenir Next', system-ui, sans-serif"; }
    mctx.fillStyle = "#2a170b";
    mctx.textAlign = "center"; mctx.textBaseline = "middle";
    mctx.fillText(label, cx, Math.round(y + h * 0.27));
  }

  // Grisen går i 4 billeder. Benene rører jorden, og billedtakten følger farten.
  var SKINIMG = {};
  // julegrisen: den almindelige gris med nissehue, tegnet af Gemini i alle 4 gangbilleder
  var JUL = [];
  [0, 1, 2, 3].forEach(function (i) { loadImg("assets/skins/jul_" + i + ".png?v=2", function (im) { JUL[i] = im; }); });
  function julPig() { return extras.xmas && (!skin || skin.id === "patte") && JUL.length === 4 && JUL[0] && JUL[1] && JUL[2] && JUL[3]; }
  function pigFrame(t) {
    var f = walking ? Math.floor(t / (140 / Math.max(1, speed * 0.8))) % 4 : 0;
    if (julPig()) return JUL[f];
    if (skin && skin.id !== "patte") {
      if (skin.id === "skater") f = 0;   // skateren glider på brættet
      var set = SKINIMG[skin.id];
      if (set && set[f]) return set[f];
    }
    return IMG["pig" + f] || sprite;
  }

  function drawPig(x, feetY, t, maxH) {
    var img = pigFrame(t);
    if (!img) return;
    var w = Math.round(img.width * (0.42 + 0.6 * fat));
    var h = Math.round(img.height * (0.46 + 0.4 * fat));
    if (maxH && h > maxH) { w = Math.round(w * maxH / h); h = maxH; }
    var ga = mctx.globalAlpha;
    mctx.globalAlpha = 0.22 * ga; mctx.fillStyle = C.ink;
    mctx.fillRect(Math.round(x - w * 0.4), Math.round(feetY - 2), Math.round(w * 0.8), 4);
    mctx.globalAlpha = ga;
    var sx = w / img.width, sy = h / img.height, ox = Math.round(x - w / 2), oy = Math.round(feetY - h);
    if (golden) {
      if (!img._gold) {
        var g = document.createElement("canvas"); g.width = img.width; g.height = img.height;
        var gc = g.getContext("2d"); gc.drawImage(img, 0, 0);
        gc.globalCompositeOperation = "source-atop"; gc.globalAlpha = 0.5; gc.fillStyle = C.gold; gc.fillRect(0, 0, g.width, g.height);
        img._gold = g;
      }
      img = img._gold;
    }
    var hop = poke ? Math.round(Math.sin(Math.min(1, poke / 420) * Math.PI) * h * 0.18) : 0;
    var turn = headShake ? Math.round(Math.sin(headShake / 40) * 3) : 0;
    mctx.drawImage(img, ox + turn, oy - hop, w, h);
    if (!previewing) { pigBox = { x: ox, y: oy - hop, w: w, h: h }; drawExtras(ox + turn, oy - hop, w, h, t); }
  }

  function drawExtras(ox, oy, w, h, t) {
    // øjet sidder ved 83 % af bredden og 31 % af højden, hovedets top ved ca. 12 %
    var ex = ox + w * 0.83, ey = oy + h * 0.31, hx = ex, hy = ey;
    if (extras.shades) {
      var gw = Math.round(w * 0.16), gh = Math.max(4, Math.round(h * 0.07));
      mctx.fillStyle = "#111";
      mctx.fillRect(Math.round(ex - gw * 0.55), Math.round(ey - gh * 0.55), gw, gh);
      mctx.fillRect(Math.round(ex - gw * 0.95), Math.round(ey - gh * 0.45), Math.round(gw * 0.45), Math.max(2, Math.round(gh * 0.3)));
      mctx.fillStyle = "#7b8cff"; mctx.fillRect(Math.round(ex - gw * 0.4), Math.round(ey - gh * 0.35), Math.round(gw * 0.22), Math.max(2, Math.round(gh * 0.3)));
    }
    if (extras.xmas && !julPig()) {
      var cw2 = Math.round(w * 0.2), cx2 = Math.round(ox + w * 0.8), base = Math.round(oy + h * 0.15), steps = 8, sh = Math.max(2, Math.round(h * 0.03));
      mctx.fillStyle = "#c8202a";
      for (var r = 0; r < steps; r++) {
        var rw = Math.round(cw2 * (1 - r / steps)), lean = Math.round(r * cw2 * 0.06);
        mctx.fillRect(cx2 - Math.round(rw / 2) - lean, base - (r + 1) * sh, rw, sh);
      }
      mctx.fillStyle = "#fff";
      mctx.fillRect(cx2 - Math.round(cw2 * 0.58), base - sh, Math.round(cw2 * 1.16), sh * 2);
      var tipx = cx2 - Math.round(steps * cw2 * 0.06) - sh, tipy = base - steps * sh - sh * 2;
      mctx.fillRect(tipx, tipy, sh * 3, sh * 3);
    }
    if (bubble && t < bubble.until) {
      // taleboble med hale ned mod grisens tryne
      var fs = Math.max(18, Math.round(h * 0.17));
      mctx.font = "bold " + fs + "px system-ui, sans-serif"; mctx.textAlign = "left"; mctx.textBaseline = "middle";
      var tw = mctx.measureText(bubble.text).width, bw = Math.round(tw + fs * 1.2), bh = Math.round(fs * 1.7);
      var px = Math.max(8, Math.min(canvas.width - bw - 8, Math.round(hx - bw / 2))), py = Math.max(8, Math.round(oy - bh - h * 0.12));
      var tailX = Math.max(px + 14, Math.min(px + bw - 14, Math.round(hx)));
      mctx.fillStyle = "#fff"; mctx.strokeStyle = "#231a14"; mctx.lineWidth = 3;
      mctx.beginPath();
      mctx.moveTo(px + 8, py); mctx.lineTo(px + bw - 8, py); mctx.quadraticCurveTo(px + bw, py, px + bw, py + 8);
      mctx.lineTo(px + bw, py + bh - 8); mctx.quadraticCurveTo(px + bw, py + bh, px + bw - 8, py + bh);
      mctx.lineTo(tailX + 9, py + bh); mctx.lineTo(tailX + 2, py + bh + 14); mctx.lineTo(tailX - 9, py + bh);
      mctx.lineTo(px + 8, py + bh); mctx.quadraticCurveTo(px, py + bh, px, py + bh - 8);
      mctx.lineTo(px, py + 8); mctx.quadraticCurveTo(px, py, px + 8, py);
      mctx.closePath(); mctx.fill(); mctx.stroke();
      mctx.fillStyle = "#231a14"; mctx.fillText(bubble.text, px + Math.round((bw - tw) / 2), py + Math.round(bh / 2) + 1);
    }
  }

  // nat og sne lægges over hele billedet til sidst
  function drawWeather(dt, t) {
    var cw = canvas.width, ch = canvas.height;
    if (extras.night) {
      mctx.fillStyle = "rgba(12, 18, 60, 0.55)"; mctx.fillRect(0, 0, cw, ch);
      mctx.fillStyle = "#fff8d0";
      for (var i = 0; i < 40; i++) { if ((t / 400 + i * 7) % 11 < 1) continue; mctx.fillRect(Math.round(hash(i + 31) * cw), Math.round(hash(i + 77) * ch * 0.4), 2, 2); }
      mctx.beginPath(); mctx.arc(cw - 120, 70, 30, 0, Math.PI * 2); mctx.fill();
      mctx.fillStyle = "rgba(12, 18, 60, 1)"; mctx.beginPath(); mctx.arc(cw - 108, 62, 26, 0, Math.PI * 2); mctx.fill();
    }
    if (extras.xmas && !lowPower) {
      while (snow.length < 90) snow.push({ x: Math.random() * cw, y: Math.random() * ch, s: 1 + Math.random() * 2.5, v: 0.03 + Math.random() * 0.05 });
      mctx.fillStyle = "#fff";
      snow.forEach(function (f) {
        f.y += f.v * dt * f.s; f.x += Math.sin((t + f.y) / 900) * 0.3;
        if (f.y > ch) { f.y = -4; f.x = Math.random() * cw; }
        mctx.fillRect(Math.round(f.x), Math.round(f.y), Math.round(f.s * 2), Math.round(f.s * 2));
      });
    }
  }

  function drawAcc(list, back, ox, oy, sx, sy, t) {
    list.forEach(function (k) {
      var p = ACC_POS[k], im = ACC[k];
      if (!p || !im || p.back !== back) return;
      var w = p.w * sx, h = (p.h || p.w * im.height / im.width) * sy;
      var bob = k === "skateboard" ? 0 : (walking ? Math.round(Math.sin(t / 60)) : 0);
      mctx.drawImage(im, Math.round(ox + p.x * sx - w / 2), Math.round(oy + p.y * sy - h / 2 + bob), Math.round(w), Math.round(h));
    });
  }

  // farvede udgaver af grisen gemmes pr. billede
  function tinted(img, kind) {
    var k = "_t_" + kind;
    if (img[k]) return img[k];
    var g = document.createElement("canvas"); g.width = img.width; g.height = img.height;
    var c = g.getContext("2d"); c.drawImage(img, 0, 0);
    c.globalCompositeOperation = "source-atop";
    if (kind === "boar") { c.globalCompositeOperation = "multiply"; c.fillStyle = "#b07a52"; c.fillRect(0, 0, g.width, g.height); c.globalCompositeOperation = "destination-in"; c.drawImage(img, 0, 0); }
    else if (kind === "gold") { c.globalAlpha = 0.62; c.fillStyle = "#e0a92a"; c.fillRect(0, 0, g.width, g.height); c.globalAlpha = 0.3; c.fillStyle = "#fff3b0"; c.fillRect(0, 0, g.width, g.height * 0.35); }
    else if (kind === "mud") {
      c.fillStyle = "#5b3a1f"; var seed = 7;
      function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
      for (var i = 0; i < 26; i++) { c.globalAlpha = 0.55 + rnd() * 0.35; c.beginPath(); c.ellipse(rnd() * g.width, g.height * (0.35 + rnd() * 0.65), 5 + rnd() * 13, 3 + rnd() * 8, 0, 0, 7); c.fill(); }
    }
    if (kind === "boar") {
      c.globalCompositeOperation = "source-over"; c.fillStyle = "#f4ead2";
      c.beginPath(); c.moveTo(196, 58); c.lineTo(206, 46); c.lineTo(201, 60); c.fill();
    }
    img[k] = g; return g;
  }
  // tegner en gris med et skin på et andet lærred (bruges i skin-vælgeren)
  function preview(sk, cv) {
    var keep = mctx, ks = skin, kf = fat, kg = golden, kw = walking;
    previewing = true;
    setSkin(sk); fat = 0.9; golden = false; walking = false;
    mctx = cv.getContext("2d"); mctx.clearRect(0, 0, cv.width, cv.height);
    var img = IMG.pig0 || pigFrame(0);
    drawPig(cv.width / 2, cv.height - 6, 0, cv.height - 10);
    mctx = keep; skin = ks; fat = kf; golden = kg; walking = kw;
    previewing = false;
  }
  function setSkin(s) {
    skin = s;
    if (s && s.id !== "patte" && !SKINIMG[s.id]) {
      var set = SKINIMG[s.id] = [];
      [0, 1, 2, 3].forEach(function (i) { loadImg("assets/skins/" + s.id + "_" + i + ".png", function (im) { set[i] = im; }); });
    }
  }

  // Støv bag grisen, når den løber hurtigt
  function drawDust(feetY, dt) {
    if (lowPower) { dust = []; return; }
    if (walking && speed >= 1.8 && Math.random() < 0.5 * speed / 3) {
      dust.push({ x: pigX - 22, y: 0, vx: -0.02 - Math.random() * 0.04, vy: -0.01 - Math.random() * 0.02, life: 1 });
    }
    dust = dust.filter(function (d) { return d.life > 0; });
    dust.forEach(function (d) {
      d.x += d.vx * dt; d.y += d.vy * dt; d.life -= dt / 600;
      var s = Math.round(3 + (1 - d.life) * 5);
      mctx.globalAlpha = Math.max(0, d.life * 0.6);
      mctx.fillStyle = "#c9a46a";
      mctx.fillRect(Math.round((d.x - camX) * SCALE), Math.round(feetY + d.y * SCALE - s), s, s);
    });
    mctx.globalAlpha = 1;
  }

  // ---------- slutanimation: lastbilen henter grisen ----------

  function drawEnding(t, dt) {
    var e = ending, truck = IMG.truck;
    if (!truck) { var cb0 = e.done; ending = null; if (cb0) cb0(); return; }
    var tw = truck.width * 0.62, th = truck.height * 0.62;      // skærmpixels
    var twW = tw / SCALE;                                     // verdenspixels
    var feet = groundY() * SCALE + 6;
    var floorLift = th * 0.27;                                // vognens gulv over jorden
    e.time += dt;
    var rearX = e.tx - twW;                                   // vognens bagende i verden

    if (e.phase === "arrive") {           // lastbilen kører ind bagfra og stopper lige foran grisen
      e.tx = Math.min(e.stopX, e.tx + dt * 0.3 * Math.max(0.25, Math.min(1, (e.stopX - e.tx) / 80)));
      if (e.stopX - e.tx < 0.5) { e.tx = e.stopX; e.phase = "ramp"; e.time = 0; snd("clunk"); }
    } else if (e.phase === "ramp") {      // rampen foldes ned
      if (e.time > 500) { e.phase = "walk"; e.time = 0; e.px = pigX; snd("oink"); }
    } else if (e.phase === "walk") {      // grisen går op ad rampen og ind i vognen
      e.px += dt * 0.05;
      if (e.px > rearX + 70) { e.phase = "close"; e.time = 0; e.inside = e.px - rearX; }
    } else if (e.phase === "close") {     // rampen klappes op
      if (e.time > 500) { e.phase = "leave"; e.time = 0; snd("clunk"); snd("engine", 2.2); }
    } else if (e.phase === "leave") {     // lastbilen kører ud af billedet
      e.tx += dt * (0.08 + e.time / 5000);
      if ((e.tx - twW - camX) * SCALE > canvas.width + 20) { e.phase = "fade"; e.time = 0; }
    } else if (e.phase === "fade") {      // skift til slagteriet
      if (e.time > 500 && !e.jumped) { e.jumped = true; camX = SLAUGHTER_X - W * 0.62; e.tx = camX - 20; }
      if (e.time > 1000) { e.phase = "drive"; e.time = 0; }
    } else if (e.phase === "drive") {     // ind mod porten
      e.tx = Math.min(SLAUGHTER_X + 20, e.tx + dt * 0.16);
      if (e.tx >= SLAUGHTER_X + 20) { e.phase = "inside"; e.time = 0; snd("clunk"); }
    } else if (e.phase === "inside") {    // lastbilen kører ind, porten lukker, intet vises
      if (e.time > 900) { e.phase = "done"; var cb = e.done; e.done = null; if (cb) cb(); }
    }

    // kameraet følger med, så både gris og vogn er i billedet
    if (e.phase === "arrive" || e.phase === "ramp" || e.phase === "walk" || e.phase === "close") {
      var want = Math.max(0, (pigX - 40 + e.stopX) / 2 - W / 2);   // gris og hele lastbilen i billedet
      camX += (want - camX) * Math.min(1, dt / 400);
    }

    var truckLeft = Math.round((rearX - camX) * SCALE);
    var ramp = e.phase === "ramp" ? Math.min(1, e.time / 500) : e.phase === "walk" ? 1 : e.phase === "close" ? 1 - Math.min(1, e.time / 500) : 0;
    var rampLen = 46 * SCALE;

    // grisen bliver stående i vognen resten af turen og ses gennem tremmerne
    var pigVisible = e.phase !== "inside" && e.phase !== "done";
    var riding = e.inside !== undefined;
    var pxWorld = riding ? rearX + e.inside : e.phase === "walk" ? e.px : pigX;
    var lift = riding ? floorLift : 0;
    if (e.phase === "walk") {
      var onRamp = (pxWorld - (rearX - 46)) / 46;             // 0 ved rampens fod, 1 ved vognen
      lift = Math.max(0, Math.min(1, onRamp)) * floorLift;
    }
    var walkingBefore = walking; walking = e.phase === "walk";

    // grisen står foran lastbilen, mens den kører forbi
    if (e.phase === "arrive" || e.phase === "ramp") {
      drawTruck(truck, truckLeft, feet, tw, th, 1);
      drawRamp(truckLeft, feet, floorLift, rampLen, ramp);
      drawPig((pxWorld - camX) * SCALE, feet, t);
    } else {
      drawRamp(truckLeft, feet, floorLift, rampLen, ramp);
      var alphaIn = e.phase === "drive" ? Math.max(0, Math.min(1, (SLAUGHTER_X + 20 - e.tx) / 90)) : 1;
      if (pigVisible) { mctx.globalAlpha = alphaIn; drawPig((pxWorld - camX) * SCALE, feet - lift, t); mctx.globalAlpha = 1; }   // bag tremmerne
      if (e.phase !== "inside" && e.phase !== "done") {
        drawTruck(truck, truckLeft, feet, tw, th, alphaIn);
      }
    }
    walking = walkingBefore;

    if (e.phase === "fade") {
      mctx.globalAlpha = e.time < 500 ? e.time / 500 : Math.max(0, 1 - (e.time - 500) / 500);
      mctx.fillStyle = "#000"; mctx.fillRect(0, 0, canvas.width, canvas.height);
      mctx.globalAlpha = 1;
    }
  }

  function drawTruck(img, left, feet, tw, th, alpha) {
    mctx.globalAlpha = alpha;
    mctx.drawImage(img, left, Math.round(feet - th), Math.round(tw), Math.round(th));
    mctx.globalAlpha = 1;
  }

  // rampe fra vognens bagdør ned til jorden; open går fra 0 (klappet op) til 1 (nede)
  function drawRamp(left, feet, lift, len, open) {
    if (open <= 0) return;
    var hingeX = left + 6, hingeY = feet - lift;
    var L = Math.hypot(len, lift);
    var ang = (1 - open) * (-Math.PI / 2) + open * Math.atan2(lift, len);   // lukket peger rampen op ad døren
    var ex = hingeX - Math.cos(ang) * L, ey = hingeY + Math.sin(ang) * L;
    mctx.strokeStyle = "#5d6166"; mctx.lineWidth = 7; mctx.lineCap = "butt";
    mctx.beginPath(); mctx.moveTo(hingeX, hingeY); mctx.lineTo(ex, ey); mctx.stroke();
    mctx.strokeStyle = "#9aa0a6"; mctx.lineWidth = 2;
    mctx.beginPath(); mctx.moveTo(hingeX, hingeY - 3); mctx.lineTo(ex, ey - 3); mctx.stroke();
  }

  // ---------- løkke ----------

  // ---------- tilbage til stalden: kameraet ruller hele banen tilbage, og en ny pattegris står klar ----------
  var homing = null;
  function goHome(done) {
    ending = null; walking = false; onArrive = null;
    homing = { t: 0, from: camX, dur: 2600 + Math.min(2400, camX * 1.2), done: done };
    snd("whoosh");
  }
  function homeStep(dt) {
    var h = homing; h.t += dt;
    var k = Math.min(1, h.t / h.dur), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    camX = h.from * (1 - e);
    if (k >= 1) {
      homing = null; camX = 0;
      pigX = targetX = START_X; fat = targetFat = 0; golden = false;
      poke = 1; say("Øf!", 1400); snd("oink");
      if (h.done) h.done();
    }
  }

  var last = 0;
  function loop(t) {
    var dt = Math.min(50, t - last || 16); last = t;
    if (homing) homeStep(dt);
    else if (!ending) {
      if (pigX < targetX) {
        walking = true;
        pigX = Math.min(targetX, pigX + dt * 0.08 * speed);
        var stepN = Math.floor(pigX / 9); if (stepN !== loop.lastStep) { loop.lastStep = stepN; snd("step"); }
      } else if (walking) {
        walking = false; speed = 1;
        if (onArrive) { var cb = onArrive; onArrive = null; cb(); }
      }
      // kameraet kigger frem, når grisen løber hurtigt
      var lead = walking ? (speed - 1) * 30 : 0;
      var want = Math.max(0, pigX - W * 0.38 + lead);
      camX += (want - camX) * Math.min(1, dt / 260);
    }
    fat += (targetFat - fat) * Math.min(1, dt / 500);
    shake = !lowPower && walking && speed >= 3.5 ? 2 : Math.max(0, shake - dt / 100);

    var cx = camX;
    ctx.clearRect(0, 0, W, LH);
    if (!IMG.hills) drawHills(cx);
    drawGround(cx);
    var b0 = biomeIndex(cx), b1 = biomeIndex(cx + W);
    for (var i = Math.max(0, b0 - 1); i <= b1; i++) propsFor(i, START_X + i * BIOME_W, cx);
    food(cx);
    if (!ending) flies(cx, Math.round(pigX - cx), groundY(), t);

    mctx.save();
    if (shake) mctx.translate(Math.round((Math.random() - 0.5) * shake * 2), Math.round((Math.random() - 0.5) * shake * 2));
    mctx.imageSmoothingEnabled = false;
    drawSkyHi(cx, t);
    hillsHi(cx);
    mctx.drawImage(lo, 0, 0, W, LH, 0, 0, canvas.width, canvas.height);
    groundHi(cx);
    propsHi();
    tuftsHi(cx);
    var feet = groundY() * SCALE + 6;
    drawDust(feet, dt);
    if (ending) drawEnding(t, dt);
    else if (!homing) drawPig((pigX - cx) * SCALE, feet, t);
    poke = poke ? (poke + dt > 420 ? 0 : poke + dt) : 0;
    headShake = headShake ? (headShake + dt > 700 ? 0 : headShake + dt) : 0;
    drawWeather(dt, t);
    mctx.restore();
    requestAnimationFrame(loop);
  }

  function resize() {
    var aspect = window.innerWidth / window.innerHeight;
    W = Math.max(240, Math.round(LH * aspect));
    lo.width = W; lo.height = LH;
    canvas.width = Math.round(W * SCALE); canvas.height = Math.round(LH * SCALE);
    ctx.imageSmoothingEnabled = false;
    mctx.imageSmoothingEnabled = false;
  }

  // Grisen er et pixel-sprite i høj opløsning (assets/pig.png).
  function loadSprite() {
    var img = new Image();
    img.onload = function () {
      sprite = img;
      var g = document.createElement("canvas");
      g.width = img.width; g.height = img.height;
      var gc = g.getContext("2d");
      gc.drawImage(img, 0, 0);
      gc.globalCompositeOperation = "source-atop";
      gc.globalAlpha = 0.55; gc.fillStyle = C.gold; gc.fillRect(0, 0, g.width, g.height);
      goldSprite = g;
    };
    img.src = "assets/pig.png";
  }

  function drawPigSprite(x, feetY, t) {
    if (!sprite) return;
    var img = golden && goldSprite ? goldSprite : sprite;
    var step = walking ? Math.floor(t / 120) % 2 : 0;
    var w = Math.round(img.width * (0.8 + 0.55 * fat));
    var h = Math.round(img.height * (0.88 + 0.18 * fat) - step * 2);
    var bob = walking ? step * 3 : Math.round(Math.sin(t / 500));
    // skygge
    mctx.globalAlpha = 0.25; mctx.fillStyle = C.ink;
    mctx.fillRect(Math.round(x - w * 0.42), Math.round(feetY - 3), Math.round(w * 0.84), 5);
    mctx.globalAlpha = 1;
    mctx.drawImage(img, Math.round(x - w / 2), Math.round(feetY - h - bob), w, h);
  }

  function init() {
    canvas = document.getElementById("scene");
    mctx = canvas.getContext("2d");
    lo = document.createElement("canvas");
    ctx = lo.getContext("2d");
    resize();
    loadSprite();
    loadImg("assets/cloud.png", function (i) { cloudImg = i; });
    [["pig0", "pig_walk_0"], ["pig1", "pig_walk_1"], ["pig2", "pig_walk_2"], ["pig3", "pig_walk_3"],
     ["barn", "barn"], ["appletree", "appletree"], ["beech", "beech"], ["sign", "sign"],
     ["truck", "truck"], ["slaughterhouse", "slaughterhouse"], ["fence", "fence"], ["signWide", "sign_wide"],
     ["mud", "mud"], ["wheat", "wheat"], ["potato", "potato"], ["cabbage", "cabbage"],
     ["g_yard", "ground_yard"], ["g_grass", "ground_grass"], ["g_wheat", "ground_wheat"], ["g_forest", "ground_forest"],
     ["g_field", "ground_field"], ["g_mud", "ground_mud"], ["bush", "bush"], ["tufts", "grasstufts"], ["g_concrete", "ground_concrete"], ["hills", "hills"], ["sky", "sky"]].forEach(function (a) {
      loadImg("assets/" + a[1] + ".png", function (i) { IMG[a[0]] = i; });
    });
    loadImg("assets/sun.png", function (i) { sunImg = i; });
    window.addEventListener("resize", resize);
    requestAnimationFrame(loop);
  }

  // points: samlet score. Grisen går dertil og bliver tykkere undervejs.
  function walkTo(points, done, spd) {
    speed = spd || 1;
    targetX = START_X + Math.min(MAX_POINTS, points) * PX_PER_POINT;
    targetFat = Math.min(1, points / MAX_POINTS * 1.6);
    if (targetX <= pigX) { if (done) done(); return; }
    onArrive = done || null;
  }
  function jumpTo(points) {
    targetX = pigX = START_X + Math.min(MAX_POINTS, points) * PX_PER_POINT;
    targetFat = fat = Math.min(1, points / MAX_POINTS * 1.6);
    onArrive = null; walking = false; ending = null;
    camX = Math.max(0, pigX - W * 0.38);
  }
  function endRun(done) {
    var twW = IMG.truck ? IMG.truck.width * 0.62 / SCALE : 200;
    snd("engine", 2.5);
    ending = { phase: "arrive", time: 0, tx: camX - 20, stopX: pigX + 50 + twW, done: done };
  }
  // springer lastbilturen over: lastbilen står ved slagteriet, og vejningen vises med det samme
  function skipEnd() {
    var e = ending;
    if (!e || e.phase === "done") return;
    camX = SLAUGHTER_X - W * 0.62; e.tx = SLAUGHTER_X + 20; e.jumped = true;
    e.phase = "done"; e.time = 0;
    var cb = e.done; e.done = null; if (cb) cb();
  }
  function areaFor(points) { return BIOMES[biomeIndex(START_X + points * PX_PER_POINT)].name; }
  function setGolden(on) { golden = !!on; }
  function hitPig(clientX, clientY) {
    if (!pigBox) return false;
    var r = canvas.getBoundingClientRect(), x = (clientX - r.left) * canvas.width / r.width, y = (clientY - r.top) * canvas.height / r.height;
    return x >= pigBox.x && x <= pigBox.x + pigBox.w && y >= pigBox.y && y <= pigBox.y + pigBox.h;
  }
  function say(text, ms) { bubble = { text: text, until: performance.now() + (ms || 1200) }; }

  return { init: init, walkTo: walkTo, jumpTo: jumpTo, endRun: endRun, skipEnd: skipEnd, goHome: goHome, hitPig: hitPig, say: say,
    poke: function () { poke = 1; }, shakeHead: function () { headShake = 1; },
    setExtras: function (o) { for (var k in o) extras[k] = o[k]; }, setLowPower: function (v) { lowPower = v; }, areaFor: areaFor, setGolden: setGolden, setSkin: setSkin, preview: preview, BIOMES: BIOMES };
})();
