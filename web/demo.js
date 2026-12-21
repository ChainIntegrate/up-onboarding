// The demo account's page, for Google's reviewers (docs/store/google-play.md): a fresh pairing QR for the demo
// account (/api/pair, op "demo"); the phone that scans it with the app is linked by the account service itself, as an
// access, never an administrator, and removed after some days. Static text only; nothing is kept in this browser.
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  let LANG = new URLSearchParams(location.search).get("lang") === "it" ? "it" : "en";
  const I18N = {
    en: {
      lang: "Italiano", title: "ChainIntegrate Account: demo account",
      lead: "For reviewing the ChainIntegrate Account app without a ChainIntegrate account of your own: this page links your phone to a demo account.",
      steps: ["Install the ChainIntegrate Account app on the phone and open it.", "Press \"Create this phone's key\" and confirm with the phone's screen lock (fingerprint, face or PIN).",
        "Press \"Scan the QR\" and scan the code below.", "Wait about a minute: the app opens the demo account's home, with the projects' sites and the confirmation window."],
      waiting: "Scan this code with the app. It is valid for 5 minutes; a new one appears by itself.", linking: "Phone linked to the code: authorizing it on the demo account (about a minute)…",
      linked: "✅ Done: the phone is in the demo account. The app opens it by itself.", failed: "❌ The phone could not be authorized now. Press \"New code\" and try again.",
      off: "The demo account is not available at the moment.", error: "The service cannot be reached. Press \"New code\" to try again.", again: "New code",
      note: "The demo account holds only test data. A phone linked here is an access (it confirms requests, it cannot change the account) and is removed after 30 days.",
    },
    it: {
      lang: "English", title: "ChainIntegrate Account: account dimostrativo",
      lead: "Per provare l'app ChainIntegrate Account senza un account ChainIntegrate tuo: questa pagina collega il telefono a un account dimostrativo.",
      steps: ["Installa l'app ChainIntegrate Account sul telefono e aprila.", "Premi \"Crea la chiave di questo telefono\" e conferma con il blocco schermo (impronta, volto o PIN).",
        "Premi \"Inquadra il QR\" e inquadra il codice qui sotto.", "Aspetta circa un minuto: l'app apre la home dell'account dimostrativo, con i siti dei progetti e la finestra di conferma."],
      waiting: "Inquadra questo codice con l'app. Vale 5 minuti; poi ne compare uno nuovo da solo.", linking: "Telefono collegato al codice: lo autorizzo sull'account dimostrativo (circa un minuto)…",
      linked: "✅ Fatto: il telefono è nell'account dimostrativo. L'app lo apre da sola.", failed: "❌ Non è stato possibile autorizzare il telefono ora. Premi \"Nuovo codice\" e riprova.",
      off: "L'account dimostrativo non è disponibile in questo momento.", error: "Il servizio non risponde. Premi \"Nuovo codice\" per riprovare.", again: "Nuovo codice",
      note: "L'account dimostrativo contiene solo dati di prova. Un telefono collegato qui è un accesso (conferma le richieste, non può cambiare l'account) e viene tolto dopo 30 giorni.",
    },
  };
  const t = (k) => I18N[LANG][k];
  let pair = null, timer = null, last = "waiting";
  const say = (key, cls) => { last = key; $("state").textContent = t(key); $("state").className = cls || ""; };
  function render() {
    document.documentElement.lang = LANG;
    $("langToggle").textContent = t("lang"); $("title").textContent = t("title"); $("lead").textContent = t("lead"); $("note").textContent = t("note");
    $("again").textContent = t("again");
    const ol = $("steps"); ol.textContent = "";
    for (const s of t("steps")) ol.appendChild(Object.assign(document.createElement("li"), { textContent: s }));
    say(last, $("state").className);
  }
  const post = async (body) => {
    const res = await fetch("/api/pair", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const b = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(b.error || String(res.status)), { code: b.error });
    return b;
  };
  async function open() {
    clearTimeout(timer); $("again").hidden = true;
    try { pair = await post({ op: "demo" }); }
    catch (e) { pair = null; $("qr").hidden = true; say(e.code === "demo_off" ? "off" : "error", "err"); $("again").hidden = e.code === "demo_off"; return; }
    if (!/^https:\/\/account\.chainintegrate\.it\/telefono#pair=0x[0-9a-f]{64}&account=0x[0-9a-fA-F]{40}$/.test(pair.link) && location.hostname === "account.chainintegrate.it") { say("error", "err"); return; }
    const qr = qrcode(0, "M"); qr.addData(pair.link); qr.make();
    $("qr").src = qr.createDataURL(6, 2); $("qr").alt = pair.link; $("qr").hidden = false;
    say("waiting", "dim");
    pair.until = Date.parse(pair.expires) || Date.now() + 5 * 60000;
    timer = setTimeout(poll, 3000);
  }
  async function poll() {
    if (!pair) return;
    let w;
    try { w = await post({ op: "wait", id: pair.id, token: pair.token }); }
    catch (e) { if (e.code === "pair_unknown" || Date.now() > pair.until) return open(); timer = setTimeout(poll, 5000); return; }
    if (w.state === "linked") { $("qr").hidden = true; say("linked", "ok"); $("again").hidden = false; return; }
    if (w.state === "failed") { $("qr").hidden = true; say("failed", "err"); $("again").hidden = false; return; }
    if (w.state === "linking") { $("qr").hidden = true; say("linking", "dim"); }
    else if (Date.now() > pair.until) return open();
    timer = setTimeout(poll, 3000);
  }
  $("langToggle").addEventListener("click", () => { LANG = LANG === "it" ? "en" : "it"; render(); });
  $("again").addEventListener("click", open);
  render();
  open();
})();
