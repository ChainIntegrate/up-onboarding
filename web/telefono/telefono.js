// The page of the extension's "Add a phone" QR (shared/pair.js: https://account.chainintegrate.it/telefono#pair=…)
// opened with the phone's camera instead of the app: it says to open the app, or how to get it. The pairing after
// "#" is neither read nor sent: it is dropped from the address at once, the app scans the QR itself.
// The APK's link (index.html) names the released version, as web/android/latest.txt (test/unit/download-link.test.js).
(function () {
  "use strict";
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  const I18N = {
    it: {
      lang: "English", title: "Questo codice si inquadra dall'app",
      lead: "Il QR che hai inquadrato collega il telefono al tuo account ChainIntegrate. Lo legge l'app ChainIntegrate Account, non la fotocamera.",
      haveTitle: "Hai già l'app?", have: "Aprila, premi «Inquadra il QR» e inquadra di nuovo il codice sul computer.",
      getTitle: "Non hai ancora l'app?", get: "Serve un telefono con Android 11 o più recente e il blocco schermo attivo. Per iPhone l'app non c'è.",
      apk: "Scarica l'app", apkNote: "Apri il file scaricato. La prima volta Android chiede di consentire l'installazione dal browser: è normale per un'app scaricata da un sito.",
      play: "ChainIntegrate ti ha invitato al test su Google Play?", playLink: "Installala dal Play Store",
      thenTitle: "Poi, per collegare il telefono",
      steps: ["Apri l'app e premi «Crea la chiave di questo telefono».", "Sul computer, nell'estensione, premi di nuovo «Mostra il QR»: ogni codice vale 5 minuti.",
        "Nell'app premi «Inquadra il QR» e inquadralo.", "Controlla che le 4 cifre siano uguali sul telefono e sul computer, poi conferma sul computer."],
      notYou: "Non stavi collegando un telefono? Chiudi questa pagina: non è stato collegato nulla.", guide: "Guida completa",
    },
    en: {
      lang: "Italiano", title: "This code is scanned from the app",
      lead: "The QR you scanned links the phone to your ChainIntegrate account. The ChainIntegrate Account app reads it, not the camera.",
      haveTitle: "Do you have the app?", have: "Open it, press «Scan the QR» and scan the code on the computer again.",
      getTitle: "Not yet?", get: "You need a phone with Android 11 or later and its screen lock on. There is no app for iPhone.",
      apk: "Download the app", apkNote: "Open the downloaded file. The first time Android asks to allow installing from the browser: that is normal for an app downloaded from a site.",
      play: "Did ChainIntegrate invite you to the test on Google Play?", playLink: "Install it from the Play Store",
      thenTitle: "Then, to link the phone",
      steps: ["Open the app and press «Create this phone's key».", "On the computer, in the extension, press «Show the QR» again: each code is valid for 5 minutes.",
        "In the app press «Scan the QR» and scan it.", "Check that the 4 digits are the same on the phone and on the computer, then confirm on the computer."],
      notYou: "Were you not linking a phone? Close this page: nothing was linked.", guide: "Full guide",
    },
  };
  let LANG = SiteUI.initialLang();
  function render() {
    const T = I18N[LANG];
    document.documentElement.lang = LANG;
    document.getElementById("langToggle").textContent = T.lang;
    for (const el of document.querySelectorAll("[data-t]")) el.textContent = T[el.dataset.t];
    const ol = document.getElementById("steps"); ol.textContent = "";
    for (const s of T.steps) ol.appendChild(Object.assign(document.createElement("li"), { textContent: s }));
    document.getElementById("guide").href = "../guida.html?lang=" + LANG;
  }
  document.getElementById("langToggle").addEventListener("click", () => { LANG = LANG === "it" ? "en" : "it"; SiteUI.saveLang(LANG); render(); });
  render();
})();
