// Tjek af de næste dages spørgsmål: node sporgsmaal/tjek_dage.js [antal dage]
// Hvert spørgsmål skal have mindst 1000 godkendte svar, og krøllion-svaret skal kunne findes i listen.
global.window = {};
require("../questions.js"); require("../packs.js");
var LUKKET = /Pokémon|et land|EU-land|hovedstad|amerikansk stat|italiensk region/;   // lukkede kategorier må have færre, andre lukkede har lukket: true i packs.js
var P = window.KROLLION_PACKS, antal = +process.argv[2] || 7, fejl = 0;
var nu = new Date(), idag = Math.round((new Date(nu.getFullYear(), nu.getMonth(), nu.getDate()) - new Date(2026, 11, 18)) / 864e5) + 1;
for (var dag = idag; dag < idag + antal; dag++) {
  var pakke = P[dag <= 30 ? 30 - dag : dag + 23], tynde = [];   // dag 31 er pakke 55, samme regel som dailyPackIndex i game.js
  if (!pakke) { console.log("Dag " + dag + ": INGEN PAKKE, spillet bruger den gamle pulje"); fejl++; continue; }
  if (pakke.length !== 7) { console.log("Dag " + dag + ": " + pakke.length + " spørgsmål"); fejl++; }
  pakke.forEach(function (q) {
    var stjerner = q.a.filter(function (s) { return s.charAt(0) === "*"; }).length;
    if (q.a.length < 1000 && !q.lukket && !LUKKET.test(q.q)) tynde.push(q.q + " (" + q.a.length + ")");
    if (q.b && stjerner !== 1) { console.log("Dag " + dag + ": krøllion-svar mangler: " + q.q); fejl++; }
  });
  console.log("Dag " + dag + ": " + (tynde.length ? tynde.length + " under 1000 svar: " + tynde.join(", ") : "ok"));
  fejl += tynde.length;
}
process.exit(fejl ? 1 : 0);
