// Bygger dagsarkivet (arkiv/), sitemap.xml og robots.txt. Kør: node byg-sider.js
// Kører hver nat i GitHub (.github/workflows/arkiv.yml). Kun afsluttede dage (dansk tid) kommer med.
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const ROD = __dirname, URL_ROD = "https://xn--krllion-r1a.dk/";
global.window = {};
require("./packs.js"); require("./config.js");
const PACKS = window.KROLLION_PACKS, CFG = window.KROLLION_CONFIG;

// Samme regler som game.js. Stopper, hvis de er ændret dér, så arkivet aldrig viser forkerte niveauer eller en kommende dag.
const spil = fs.readFileSync(path.join(ROD, "game.js"), "utf8");
["new Date(2026, 11, 18)", "PRIOR_N = 40", "CUM = [50, 80, 93]", "DAILY_START = 29", "DAG31 = 54",
  "START_KG = 30", "Math.round(points / 5)"].forEach(s => assert(spil.includes(s), "game.js har ændret: " + s));
const pakke = dag => PACKS[dag <= 30 ? 30 - dag : 54 + dag - 31];
const kg = p => 30 + Math.round(p / 5);
const dato = dag => new Date(Date.UTC(2026, 11, 17 + dag));
const datoTekst = dag => dato(dag).toLocaleDateString("da-DK", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const idag = Math.round((Date.parse(new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Copenhagen" })) - Date.UTC(2026, 11, 17)) / 864e5);

const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const antal = (n, en, flere) => n + " " + (n === 1 ? en : flere);

async function hent(sti) {   // Supabase giver højst 1000 rækker ad gangen
  const ud = [];
  for (;;) {
    const r = await fetch(CFG.SUPABASE_URL + "/rest/v1/" + sti + "&limit=1000&offset=" + ud.length,
      { headers: { apikey: CFG.SUPABASE_KEY, Authorization: "Bearer " + CFG.SUPABASE_KEY } });
    if (!r.ok) throw new Error(sti + ": " + r.status);
    const d = await r.json();
    if (!d.length) return ud;
    ud.push(...d);
  }
}

// Grove, seksuelle og stødende svar kommer ikke i arkivet: Google AdSense afviser sider med dem. Hellere et for meget end et for lidt.
// shortcut: en ordliste, læs nye arkivsider igennem, hvis Google klager over indholdet.
const GROFT = new RegExp("sex|porn|dildo|onan|kondom|vibrator|glidecreme|prostitu|bordel|orgas|orgie|penis|vagina|sperm|erot|fetich|gynæk|stripp|onlyfans|escort|luder|fisse|kuss|knep|knald|nøgen|røv|" +
  "skid|lort|piss|prut|tisse|afføring|narko|heroin|kokain|hash|cannab|amfetamin|snus|fuck|voldt|selvmord|dræb|myrd|terror|pædo|incest|" +
  "adolf|hitler|nazi|muham|moham|allah|jesus|jød|islam|muslim|homoseks|lesbisk|transkøn|transseks|spast|handicap|retard|mongol|" +
  "(^|[^a-zæøå])(pik|bolle|pule|fiste|slikke|sutte|patter|bryster|anal|neger|bøsse|joint|mord)($|[^a-zæøå])", "i");
const LUKKET = ["skaeld"];   // skældsord: spørgsmålet vises uden svar

// Svar, som mindst to har givet. Guldgris og krøllion-svaret holdes skjult, fordi dagen kan spilles igen med Unlimited.
function almindelige(q, talt) {
  const total = Object.values(talt).reduce((a, b) => a + b, 0);
  const svar = q.a.map(s => {
    const i = s.lastIndexOf(":"), navn = s.slice(s[0] === "*" ? 1 : 0, i).split("|")[0];
    return { navn, top: s[0] === "*", start: +s.slice(i + 1), n: talt[navn] || 0 };
  });
  if (!svar.some(a => a.top)) svar.reduce((a, b) => b.start < a.start ? b : a).top = true;
  svar.forEach(a => { a.pct = (a.start / 100 * 40 + a.n) / (40 + total) * 100; });
  const niveau = a => {
    const over = svar.reduce((s, x) => x.pct > a.pct ? s + x.pct : s, 0);
    return over < 50 ? "Regnorm" : over < 80 ? "Pattegris" : over < 93 ? "Sjælden" : "Guldgris";
  };
  const vis = svar.filter(a => a.n > 1 && !a.top).map(a => ({ navn: a.navn, n: a.n, niveau: niveau(a) }))
    .filter(a => a.niveau !== "Guldgris" && !GROFT.test(a.navn) && !LUKKET.includes(q.b)).sort((a, b) => b.n - a.n).slice(0, 5);
  const oplagte = LUKKET.includes(q.b) ? [] : svar.filter(a => !a.top && !GROFT.test(a.navn)).sort((a, b) => b.start - a.start).slice(0, 5).map(a => a.navn);
  return { total, vis, oplagte, godkendte: svar.length };
}

const side = (titel, beskr, sti, krop) => `<!DOCTYPE html>
<html lang="da">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titel)} · Krøllion</title>
<meta name="description" content="${esc(beskr)}">
<link rel="canonical" href="${URL_ROD + sti}">
<link rel="icon" type="image/png" sizes="32x32" href="/brand/icon-32.png">
<link rel="stylesheet" href="/legal.css">
</head>
<body>
<main>
<a class="back" href="/">Tilbage til spillet</a>
${krop}
<nav class="sider" aria-label="Sider"><a href="/">Spil dagens tur</a><a href="/regler.html">Regler</a><a href="/om.html">Om spillet</a><a href="/arkiv/">Dagsarkiv</a><a href="/betingelser.html">Betingelser</a><a href="/privatliv.html">Privatliv</a></nav>
</main>
</body>
</html>
`;

function dagSide(d, sidste) {
  const enig = d.q.filter(x => x.vis.length).sort((a, b) => b.vis[0].n / b.total - a.vis[0].n / a.total)[0];
  const pct = (n, t) => Math.round(n / t * 100) + " %";
  return side(`Dag ${d.dag}, ${datoTekst(d.dag)}`, `De 7 spørgsmål fra dag ${d.dag} i Krøllion med spillernes mest almindelige svar og grisenes vægt.`, `arkiv/dag-${d.dag}.html`,
`<h1>Dag ${d.dag}</h1>
<p class="updated">${datoTekst(d.dag)}</p>
<p>${d.vaegt.length ? `${antal(d.vaegt.length, "gris blev", "grise blev")} vejet på dag ${d.dag}. Gennemsnittet var ${d.snit} kg, og den tungeste vejede ${d.max} kg.` : `Ingen grise blev vejet på dag ${d.dag}.`}${enig ? ` Blandt svarene herunder var flest enige om ${esc(enig.vis[0].navn)}, som var ${pct(enig.vis[0].n, enig.total)} af svarene til "${esc(enig.tekst)}".` : ""}</p>
<p class="note">Svartallene omfatter også ture spillet senere med Unlimited. Listen viser svar, som mindst to har givet. Guldgrise og krøllion-svaret er skjult, så dagen stadig kan spilles. Grove svar er også udeladt. <a href="/regler.html">Se reglerne</a>.</p>
${d.q.map((x, i) => `<h2>${i + 1}. ${esc(x.tekst)}</h2>
<p class="note">${antal(x.total, "rigtigt svar", "rigtige svar")} fra spillere. Listen har ${x.godkendte.toLocaleString("da-DK")} godkendte svar.</p>
${x.oplagte.length ? `<p>Oplagte svar, der giver få kilo: ${esc(x.oplagte.join(", "))}.</p>` : "<p>Svarene er grove, så de vises ikke her.</p>"}
${x.vis.length ? `<table>
<thead><tr><th>Spillerne svarede</th><th class="tal">Andel</th></tr></thead>
<tbody>
${x.vis.map(a => `<tr><td>${esc(a.navn)}</td><td class="tal">${pct(a.n, x.total)}</td></tr>`).join("\n")}
</tbody>
</table>` : ""}`).join("\n")}
<p>${d.dag > 1 ? `<a href="/arkiv/dag-${d.dag - 1}.html">Dag ${d.dag - 1}</a>` : ""}${d.dag > 1 && d.dag < sidste ? " · " : ""}${d.dag < sidste ? `<a href="/arkiv/dag-${d.dag + 1}.html">Dag ${d.dag + 1}</a>` : ""}</p>`);
}

["Dildo", "Have sex", "Bolle", "Muhammed"].forEach(x => assert(GROFT.test(x), x));
["Boller i karry", "Gaver", "Drikke vand", "Spise"].forEach(x => assert(!GROFT.test(x), x));

(async () => {
  const [svar, vaegte] = await Promise.all([
    hent("answer_counts?select=qk,ans,n&order=qk,ans"), hent("scores?select=day,points&day=lte.-100001&order=id")]);
  const talt = {}; svar.forEach(x => { (talt[x.qk] = talt[x.qk] || {})[x.ans] = x.n; });
  const dage = [];
  for (let dag = 1; dag < idag && pakke(dag); dag++) {
    const vaegt = vaegte.filter(x => x.day === -100000 - dag).map(x => kg(x.points));
    dage.push({ dag, vaegt, snit: Math.round(vaegt.reduce((a, b) => a + b, 0) / vaegt.length), max: Math.max(...vaegt),
      q: pakke(dag).map(q => ({ tekst: q.q, ...almindelige(q, talt[q.q] || {}) })) });
  }
  const skriv = (f, s) => fs.writeFileSync(path.join(ROD, f), s);
  fs.mkdirSync(path.join(ROD, "arkiv"), { recursive: true });
  dage.forEach(d => skriv(`arkiv/dag-${d.dag}.html`, dagSide(d, dage.length)));
  skriv("arkiv/index.html", side("Dagsarkiv", "Alle afsluttede dage i Krøllion med spørgsmål, mest almindelige svar og grisenes vægt.", "arkiv/",
`<h1>Dagsarkiv</h1>
<p class="updated">Afsluttede dage med spørgsmål, svar og vægt</p>
<p>Hver nat bliver dagens tur lukket og lagt her. Du kan se de 7 spørgsmål, hvad andre oftest svarede, og hvor tunge grisene blev.</p>
<table>
<thead><tr><th>Dag</th><th>Dato</th><th class="tal">Grise</th><th class="tal">Snit</th><th class="tal">Tungest</th></tr></thead>
<tbody>
${dage.slice().reverse().map(d => `<tr><td><a href="/arkiv/dag-${d.dag}.html">Dag ${d.dag}</a></td><td>${datoTekst(d.dag)}</td><td class="tal">${d.vaegt.length}</td><td class="tal">${d.vaegt.length ? d.snit + " kg" : "Ingen"}</td><td class="tal">${d.vaegt.length ? d.max + " kg" : "Ingen"}</td></tr>`).join("\n")}
</tbody>
</table>`));
  const stier = ["", "regler.html", "om.html", "arkiv/", ...dage.map(d => `arkiv/dag-${d.dag}.html`), "betingelser.html", "privatliv.html"];
  skriv("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${stier.map(s => `<url><loc>${URL_ROD + s}</loc></url>`).join("\n")}\n</urlset>\n`);
  skriv("robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${URL_ROD}sitemap.xml\n`);
  console.log("Dage i arkivet: " + dage.length);
})().catch(e => { console.error(e); process.exit(1); });
