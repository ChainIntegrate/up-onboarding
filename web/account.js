// The client's page (index.html): how to create a ChainIntegrate account. The account is created in the
// extension (extension/), with an invitation code; this page only explains the steps and links the extension.
// An invitation link (creator.js invite) carries the code after "#": #invito=XXXX-XXXX-XXXX (or #invite=). The
// part after "#" is never sent to the server, so the code is in no server log; the page shows it with "Copy".
// Wording: no crypto term, in either language (test/e2e.js checks it).
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  // "Install": the extension's page on the Chrome Web Store (from 0.7.0; Chrome checks and updates it). For a browser
  // without the store, the zip of the latest released version (web/extension/latest.txt; test/unit checks they agree,
  // so each release changes both). Not releases/latest: that is the Android app's.
  const INSTALL_URL = "https://chromewebstore.google.com/detail/djmmccacningahefoaepjgefdojohmbj";
  const ZIP_URL = "https://github.com/ChainIntegrate/up-onboarding/releases/download/extension-v0.7.1/chainintegrate-account.zip";

  let LANG = SiteUI.initialLang();
  const I18N = {
    it: {
      pageTitle: "Crea il tuo account ChainIntegrate",
      h1: "Crea il tuo account ChainIntegrate",
      subtitle: "Il tuo account per usare i servizi di ChainIntegrate, pronto in pochi minuti.",
      langToggleBtn: "English",
      howTitle: "Dal computer",
      s1: "Installa l'estensione ChainIntegrate Account",
      s1p: "Sul computer, in Chrome, Edge o Brave. È il tuo accesso all'account: non servono altri programmi né altre registrazioni.",
      s2: "Proteggi l'accesso e crea la copia di backup",
      s2p: "Scegli se sbloccare l'accesso con il blocco del computer (impronta, volto o PIN) o con una password. Poi l'estensione ti fa scaricare e controllare la <b>copia di backup</b>: senza, non si va avanti.",
      s3: "Scrivi il codice di invito",
      s3p: "Con il codice che ti ha dato ChainIntegrate, il nome e, se vuoi, una descrizione e un'immagine. L'account è pronto in circa un minuto.",
      installBtn: "Installa l'estensione",
      installSoon: "Il link per installare l'estensione te lo manda ChainIntegrate, insieme al codice di invito.",
      installHow: "<ol class=\"steps\"><li>Si apre la pagina dell'estensione sul <b>Chrome Web Store</b>: premi <b>Aggiungi a Chrome</b> e poi <b>Aggiungi estensione</b>. In <b>Edge</b> premi <b>Scarica</b> o <b>Installa estensione</b>; se in alto compare la barra «Consenti estensioni da altri store», premila prima.</li><li>Si apre la pagina dell'estensione: segui i passi qui sopra.</li></ol>Chrome controlla i file dell'estensione e la aggiorna da solo. Hai ancora l'estensione installata da una cartella? Passa a quella dello store con la copia di backup: <a href=\"guida.html#aggiorna\">guida, sezione 11</a>. Senza Chrome Web Store, <a href=\"{zip}\">la versione da cartella</a> (per i browser che non lo usano).",
      phTitle: "Dal telefono Android",
      p1: "Installa l'app ChainIntegrate Account",
      p1p: "Serve un telefono con Android 11 o più recente e il blocco schermo attivo (impronta, volto o PIN). Per iPhone l'app non c'è: usa il computer.",
      p2: "Scrivi il codice di invito",
      p2p: "Apri l'app, premi <b>Ho un invito: crea il mio account</b> e scrivi il codice, il nome del profilo e, se vuoi, una descrizione e un'immagine.",
      p3: "Salva il file di recupero",
      p3p: "È la tua copia di sicurezza, protetta da una password che scegli tu: salvala fuori dal telefono. Senza, non si va avanti. Poi confermi con l'impronta, il volto o il PIN.",
      apkBtn: "Scarica l'app",
      apkNote: "Apri il file scaricato. La prima volta Android chiede di consentire l'installazione dal browser: è normale per un'app scaricata da un sito. ChainIntegrate ti ha invitato al test su Google Play? <a href=\"https://play.google.com/apps/testing/it.chainintegrate.account\" target=\"_blank\" rel=\"noopener\">Installala dal Play Store</a>. I passi nel dettaglio: <a href=\"guida.html#solo-telefono\">guida, sezione 16</a>.",
      faqTitle: "Da sapere",
      q1: "Il profilo è pubblico?",
      a1: "Sì: nome, descrizione e immagine sono visibili a chiunque. Non inserire dati che vuoi tenere riservati (indirizzo di casa, telefono personale, documenti). Potrai modificarli in seguito, ma le versioni precedenti restano consultabili.",
      q2: "Cos'è la copia di backup?",
      a2: "Un file, protetto da una password che scegli tu, che contiene il tuo accesso. Salvalo fuori dal computer (una chiavetta USB, l'archivio documenti dell'azienda) e tieni la password in un posto separato. <b>Non mandarli mai a nessuno</b>, nemmeno a ChainIntegrate: chi ha il file e la password può usare il tuo account. Nell'app per il telefono si chiama <b>file di recupero</b> e vale lo stesso.",
      q3: "Se perdo il computer o il telefono?",
      a3: "Sul telefono nuovo installi l'app, scegli \"Ho già un account\" e poi \"Ho il file di recupero\". Sul computer installi l'estensione sul computer nuovo, scegli \"ripristina dalla copia di backup\" e ritrovi il tuo account. Per usare l'account da due computer insieme, invece, aggiungi il secondo con \"Aggiungi questo computer a un account esistente\" (vedi la guida). Il tuo account è solo tuo: <b>senza la copia di backup o il file di recupero nessuno può recuperarlo, nemmeno ChainIntegrate</b>.",
      guideBtn: "Leggi la guida completa",
      inviteTitle: "Il tuo codice di invito",
      inviteCopy: "Copia il codice",
      inviteCopied: "✅ Copiato",
      inviteNote: "Ti servirà nell'estensione o nell'app. Vale per <b>un solo account</b> e scade dopo qualche settimana: non condividerlo.",
      q4: "Dove trovo il codice di invito?",
      a4: "Te lo dà ChainIntegrate. Vale per un solo account e scade dopo qualche settimana: se è scaduto, chiedine uno nuovo.",
      footerHtml: `ChainIntegrate · Servizi di integrazione dati per le aziende · Assistenza: <a href="mailto:info@chainintegrate.it">info@chainintegrate.it</a> o <a href="https://t.me/Simone_1977_2" target="_blank" rel="noopener">Telegram</a> · <a href="guida.html">Guida</a> · <a href="termini.html">Termini</a> · <a href="privacy.html">Privacy</a> · <a href="https://github.com/ChainIntegrate/up-onboarding" target="_blank" rel="noopener">Codice sorgente</a>`,
    },
    en: {
      pageTitle: "Create your ChainIntegrate account",
      h1: "Create your ChainIntegrate account",
      subtitle: "Your account for ChainIntegrate's services, ready in a few minutes.",
      langToggleBtn: "Italiano",
      howTitle: "On a computer",
      s1: "Install the ChainIntegrate Account extension",
      s1p: "On your computer, in Chrome, Edge or Brave. It is your access to the account: no other programs or sign-ups needed.",
      s2: "Protect the access and create the backup copy",
      s2p: "Choose whether to unlock the access with the computer's lock (fingerprint, face or PIN) or with a password. Then the extension has you download and check the <b>backup copy</b>: without it, you cannot go on.",
      s3: "Type the invitation code",
      s3p: "With the code ChainIntegrate gave you, the name and, if you like, a description and a picture. The account is ready in about a minute.",
      installBtn: "Install the extension",
      installSoon: "ChainIntegrate sends you the link to install the extension, together with the invitation code.",
      installHow: "<ol class=\"steps\"><li>The extension's page on the <b>Chrome Web Store</b> opens: press <b>Add to Chrome</b>, then <b>Add extension</b>. In <b>Edge</b> press <b>Get</b> or <b>Install extension</b>; if the bar “Allow extensions from other stores” appears at the top, press it first.</li><li>The extension's page opens: follow the steps above.</li></ol>Chrome checks the extension's files and updates it by itself. Still have the extension installed from a folder? Move to the store's with the backup copy: <a href=\"guida.html#aggiorna\">guide, section 11</a>. Without the Chrome Web Store, <a href=\"{zip}\">the folder version</a>.",
      phTitle: "On an Android phone",
      p1: "Install the ChainIntegrate Account app",
      p1p: "You need a phone with Android 11 or later and its screen lock on (fingerprint, face or PIN). There is no app for iPhone: use a computer.",
      p2: "Type the invitation code",
      p2p: "Open the app, press <b>I have an invitation: create my account</b> and type the code, the profile's name and, if you like, a description and a picture.",
      p3: "Save the recovery file",
      p3p: "It is your safety copy, protected by a password you choose: save it outside the phone. Without it, you cannot go on. Then you confirm with your fingerprint, face or PIN.",
      apkBtn: "Download the app",
      apkNote: "Open the downloaded file. The first time Android asks to allow installing from the browser: that is normal for an app downloaded from a site. Did ChainIntegrate invite you to the test on Google Play? <a href=\"https://play.google.com/apps/testing/it.chainintegrate.account\" target=\"_blank\" rel=\"noopener\">Install it from the Play Store</a>. The steps in detail: <a href=\"guida.html#solo-telefono\">guide, section 16</a>.",
      faqTitle: "Good to know",
      q1: "Is the profile public?",
      a1: "Yes: name, description and picture can be seen by anyone. Do not enter anything you want to keep private (home address, personal phone, documents). You can change them later, but earlier versions remain viewable.",
      q2: "What is the backup copy?",
      a2: "A file, protected by a password you choose, holding your access. Save it outside the computer (a USB stick, the company's document archive) and keep the password somewhere else. <b>Never send them to anyone</b>, not even to ChainIntegrate: whoever has the file and the password can use your account. In the phone's app it is called <b>recovery file</b>, and the same applies.",
      q3: "What if I lose my computer or phone?",
      a3: "On the new phone install the app, choose \"I already have an account\" and then \"I have the recovery file\". On a new computer install the extension, choose \"restore from the backup copy\" and you get your account back. To use the account from two computers at the same time, instead, add the second one with \"Add this computer to an existing account\" (see the guide). Your account is yours alone: <b>without the backup copy or the recovery file no one can recover it, not even ChainIntegrate</b>.",
      guideBtn: "Read the full guide",
      inviteTitle: "Your invitation code",
      inviteCopy: "Copy the code",
      inviteCopied: "✅ Copied",
      inviteNote: "You will need it in the extension or in the app. It is good for <b>one account</b> and expires after a few weeks: do not share it.",
      q4: "Where do I get the invitation code?",
      a4: "ChainIntegrate gives it to you. It is good for one account and expires after a few weeks: if it has expired, ask for a new one.",
      footerHtml: `ChainIntegrate · Data integration services for companies · Support: <a href="mailto:info@chainintegrate.it">info@chainintegrate.it</a> or <a href="https://t.me/Simone_1977_2" target="_blank" rel="noopener">Telegram</a> · <a href="guida.html">Guide</a> · <a href="termini.html">Terms</a> · <a href="privacy.html">Privacy</a> · <a href="https://github.com/ChainIntegrate/up-onboarding" target="_blank" rel="noopener">Source code</a>`,
    },
  };
  const t = (k) => String(I18N[LANG][k] ?? I18N.it[k]).replace("{zip}", ZIP_URL);

  function applyI18n() {
    document.documentElement.lang = LANG;
    document.title = t("pageTitle");
    document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.getAttribute("data-i18n")); });
    document.querySelectorAll("[data-i18n-html]").forEach((el) => { el.innerHTML = t(el.getAttribute("data-i18n-html")); });
    $("langToggle").textContent = t("langToggleBtn");
  }
  $("langToggle").addEventListener("click", () => { LANG = LANG === "it" ? "en" : "it"; SiteUI.saveLang(LANG); applyI18n(); });
  // The invitation code from the link, shown as XXXX-XXXX-XXXX; anything else is ignored.
  const inviteFromLink = () => {
    const m = /(?:^|[#&])invit[oe]=([^&]*)/i.exec(location.hash || "");
    if (!m) return null;
    let raw = "";
    try { raw = decodeURIComponent(m[1]); } catch (e) { return null; }
    const c = raw.toUpperCase().replace(/[\s-]/g, "");
    return /^[0-9A-Z]{12}$/.test(c) ? `${c.slice(0, 4)}-${c.slice(4, 8)}-${c.slice(8)}` : null;
  };
  const invite = inviteFromLink();
  if (invite) {
    $("inviteCode").textContent = invite; $("invitePanel").hidden = false;
    $("inviteCopy").addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(invite); $("inviteCopy").textContent = t("inviteCopied"); setTimeout(() => { $("inviteCopy").textContent = t("inviteCopy"); }, 2000); } catch (e) { /* select by hand */ }
    });
  }
  if (INSTALL_URL) { $("installLink").href = INSTALL_URL; $("installLink").hidden = false; $("installSoon").hidden = true; $("installHow").hidden = false; }
  // On an Android phone the app's steps come first: the extension does not work there.
  if (/Android/i.test(navigator.userAgent)) $("computerPanel").before($("phonePanel"));
  applyI18n();
})();
