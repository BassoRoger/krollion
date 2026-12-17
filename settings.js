// Indstillinger, gemt i browseren.
window.KrollionSettings = (function () {
  "use strict";
  var DEFAULTS = { lowPower: false, colorblind: false, corrections: true, clearWrong: true, shareLink: true };
  var s;
  try { s = Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem("krollion-settings") || "{}")); } catch (e) { s = Object.assign({}, DEFAULTS); }
  function apply() {
    document.body.classList.toggle("low-power", !!s.lowPower);
    document.body.classList.toggle("colorblind", !!s.colorblind);
    if (window.KrollionScene && KrollionScene.setLowPower) KrollionScene.setLowPower(!!s.lowPower);
  }
  return {
    get: function (k) { return s[k]; },
    set: function (k, v) { s[k] = v; localStorage.setItem("krollion-settings", JSON.stringify(s)); apply(); },
    apply: apply,
    LIST: [
      ["lowPower", "Strømsparetilstand", "Færre animationer: ingen fluer, støv eller flimmer, og skyerne står stille."],
      ["colorblind", "Farveblind-tilstand", "Tydeligere tekst og niveaufarver, der er lettere at skelne."],
      ["corrections", "Vis rettelser", "Viser ”Mente du ...?” før et næsten rigtigt svar tæller. Slået fra godkendes det med det samme."],
      ["clearWrong", "Ryd forkerte svar", "Tømmer svarfeltet efter et forkert gæt."],
      ["shareLink", "Link ved deling", "Sætter et link til Krøllion under det delte resultat."]
    ]
  };
})();
