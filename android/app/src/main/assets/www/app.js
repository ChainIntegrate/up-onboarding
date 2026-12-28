// ChainIntegrate Account on the phone (android/README.md). This first version: the phone's key, made and kept by
// the app's native code (PhoneKey.kt: the page only gets its address and the signatures it builds); joining an
// account by scanning the QR an administrator's extension shows (shared/pair.js, the service's /api/pair),
// comparing the 4-digit code; the account, found by the service from the phone's key (/api/lookup). The projects'
// sites come next.
"use strict";
(function () {
  const $ = (id) => document.getElementById(id);
  const SERVICE = "https://account.chainintegrate.it"; // the same as BuildConfig.SERVICE
  const I18N = {
    it: {
      loading: "Un momento…",
      startTitle: "Benvenuto",
      startText: "Questa app collega il telefono al tuo <b>account ChainIntegrate</b>. Prima crea la chiave di questo telefono: resta nel telefono, protetta dalla tua impronta, dal volto o dal PIN, e non si può copiare altrove.",
      createBtn: "Crea la chiave di questo telefono",
      pairTitle: "Collega il telefono al tuo account",
      pairStep1: "Sul computer, apri l'estensione <b>ChainIntegrate Account</b>.",
      pairStep2: "In <b>«Aggiungi un telefono»</b> scrivi un nome per il telefono e premi <b>«Mostra il QR»</b>.",
      pairStep3: "Qui premi <b>«Inquadra il QR»</b> e inquadralo.",
      scanBtn: "Inquadra il QR",
      byCodeTitle: "Non riesci a inquadrarlo?",
      byCodeText: "Sul computer, in «Autorizza un altro computer», scrivi questo codice; poi premi «Controlla».",
      checkBtn: "Controlla",
      codeTitle: "Confronta il codice",
      codeText: "Sul computer compare un codice di 4 cifre. Se è uguale a questo, conferma sul computer.",
      waiting: "In attesa della conferma sul computer…",
      codeBack: "Indietro",
      profileBtn: "Vedi il profilo pubblico",
      roleAdmin: "Questo telefono è un amministratore dell'account.",
      roleAccess: "Questo telefono ha l'accesso all'account.",
      accountTile: "Account", copy: "Copia", copied: "Copiato",
      cieTitle: "Identità",
      cieText: "Collega questo account alla tua carta d'identità elettronica. Ti servono la carta, il suo PIN e l'app CieSign. Vale per l'account di una persona, non di un'azienda.",
      cie_reading: "Un momento…",
      cie_none: "Identità non ancora verificata.",
      cie_valid: (d) => `✅ Identità verificata con la carta d'identità elettronica. Vale fino al ${d}.`,
      cie_ended: "La verifica dell'identità non è più valida.",
      cie_unknown: "Lo stato della verifica non si può leggere adesso.",
      cieStart: "Verifica la tua identità", cieAgain: "Verifica di nuovo la tua identità", cieManage: "Gestisci la verifica",
      sitesTitle: "Siti collegati",
      sitesText: "Vedono l'indirizzo del tuo account e possono chiederti conferme. Ogni richiesta la confermi tu, ogni volta.",
      sitesNone: "Nessun sito collegato.", siteRemove: "Scollega",
      siteRemoved: (h) => `Scollegato: ${h}. Se lo riapri, ti chiederà di nuovo di collegarlo.`,
      back: "← Indietro",
      created: "✅ Chiave creata.",
      notYet: "Il telefono non è ancora autorizzato: conferma sul computer, poi riprova.",
      badQr: "❌ Questo QR non è quello dell'estensione ChainIntegrate Account.",
      pairGone: "❌ Il QR è scaduto o è già stato usato: sul computer premi di nuovo «Mostra il QR».",
      joined: "✅ Il telefono è collegato al tuo account.",
      revoked: "Questo telefono non è più autorizzato sul tuo account (è stato revocato). Per usarlo di nuovo, collegalo con il QR.",
      err_cancelled: "Operazione annullata.",
      err_no_lock: "❌ Il telefono non ha un blocco schermo: impostane uno (PIN, sequenza o impronta) nelle impostazioni di Android, poi riprova.",
      err_no_key: "❌ La chiave di questo telefono non c'è più: reinstalla l'app.",
      err_keystore: "❌ Il telefono non ha potuto aprire la chiave. Riprova.",
      err_network: "❌ Nessuna connessione con ChainIntegrate: controlla internet e riprova.",
      err_other: "❌ Qualcosa non ha funzionato. Riprova.",
      err_invalidated: "❌ Android ha disattivato la chiave di questo telefono (per esempio è stato tolto il blocco schermo). Revocala dall'estensione sul computer, poi reinstalla l'app.",
      err_scanner_missing: "Il lettore di QR del telefono si sta scaricando: riprova tra qualche secondo. Intanto puoi usare il codice qui sotto.",
      err_scanner: "❌ Il lettore di QR non è disponibile su questo telefono: usa il codice qui sotto.",
      err_busy: "Un'altra conferma è già aperta.",
      appVersion: (v) => `App ChainIntegrate Account, versione ${v}`,
      privacyLink: "Privacy",
      noticesLink: "Licenze",
      updateText: (v) => `È disponibile la versione ${v} dell'app.`,
      updateBtn: "Aggiorna",
      updateReady: "Il browser scarica l'aggiornamento: aprilo dalla notifica o dai Download e installalo sopra questa app. La chiave del telefono resta. Non disinstallare l'app per aggiornarla.",
    },
    en: {
      loading: "One moment…",
      startTitle: "Welcome",
      startText: "This app links the phone to your <b>ChainIntegrate account</b>. First create this phone's key: it stays in the phone, guarded by your fingerprint, face or PIN, and cannot be copied elsewhere.",
      createBtn: "Create this phone's key",
      pairTitle: "Link the phone to your account",
      pairStep1: "On the computer, open the <b>ChainIntegrate Account</b> extension.",
      pairStep2: "In <b>«Add a phone»</b> write a name for the phone and press <b>«Show the QR»</b>.",
      pairStep3: "Here press <b>«Scan the QR»</b> and scan it.",
      scanBtn: "Scan the QR",
      byCodeTitle: "Cannot scan it?",
      byCodeText: "On the computer, in «Authorize another computer», type this code; then press «Check».",
      checkBtn: "Check",
      codeTitle: "Compare the code",
      codeText: "A 4-digit code appears on the computer. If it is the same as this one, confirm on the computer.",
      waiting: "Waiting for the confirmation on the computer…",
      codeBack: "Back",
      profileBtn: "See the public profile",
      roleAdmin: "This phone is an administrator of the account.",
      roleAccess: "This phone has access to the account.",
      accountTile: "Account", copy: "Copy", copied: "Copied",
      cieTitle: "Identity",
      cieText: "Link this account to your Italian electronic identity card. You need the card, its PIN and the CieSign app. It is for a person's account, not a company's.",
      cie_reading: "One moment…",
      cie_none: "Identity not verified yet.",
      cie_valid: (d) => `✅ Identity verified with the electronic identity card. Valid until ${d}.`,
      cie_ended: "The identity verification is no longer valid.",
      cie_unknown: "The verification's state cannot be read now.",
      cieStart: "Verify your identity", cieAgain: "Verify your identity again", cieManage: "Manage the verification",
      sitesTitle: "Connected sites",
      sitesText: "They see your account's address and may ask you for confirmations. You confirm every request yourself, each time.",
      sitesNone: "No site connected.", siteRemove: "Disconnect",
      siteRemoved: (h) => `Disconnected: ${h}. If you open it again, it will ask to connect again.`,
      back: "← Back",
      created: "✅ Key created.",
      notYet: "The phone is not authorized yet: confirm on the computer, then try again.",
      badQr: "❌ This QR is not the ChainIntegrate Account extension's.",
      pairGone: "❌ The QR has expired or was already used: on the computer press «Show the QR» again.",
      joined: "✅ The phone is linked to your account.",
      revoked: "This phone is no longer authorized on your account (it was revoked). To use it again, link it with the QR.",
      err_cancelled: "Cancelled.",
      err_no_lock: "❌ The phone has no screen lock: set one (PIN, pattern or fingerprint) in Android's settings, then try again.",
      err_no_key: "❌ This phone's key is gone: reinstall the app.",
      err_keystore: "❌ The phone could not open the key. Try again.",
      err_network: "❌ No connection with ChainIntegrate: check the internet and try again.",
      err_other: "❌ Something did not work. Try again.",
      err_invalidated: "❌ Android disabled this phone's key (for example the screen lock was removed). Revoke it from the extension on the computer, then reinstall the app.",
      err_scanner_missing: "The phone's QR reader is being downloaded: try again in a few seconds. Meanwhile you can use the code below.",
      err_scanner: "❌ The QR reader is not available on this phone: use the code below.",
      err_busy: "Another confirmation is already open.",
      appVersion: (v) => `ChainIntegrate Account app, version ${v}`,
      privacyLink: "Privacy",
      noticesLink: "Licenses",
      updateText: (v) => `Version ${v} of the app is available.`,
      updateBtn: "Update",
      updateReady: "The browser downloads the update: open it from the notification or Downloads and install it over this app. The phone's key stays. Do not uninstall the app to update it.",
    },
  };
  let LANG = /^it\b/i.test(navigator.language || "") ? "it" : "en";
  const t = (k, v) => { const x = I18N[LANG][k] || I18N.it[k] || k; return typeof x === "function" ? x(v) : x; };
  function applyI18n() {
    document.documentElement.lang = LANG;
    for (const el of document.querySelectorAll("[data-i18n]")) el.textContent = t(el.dataset.i18n);
    for (const el of document.querySelectorAll("[data-i18n-html]")) el.innerHTML = t(el.dataset.i18nHtml);
    $("langToggle").textContent = LANG === "it" ? "EN" : "IT";
    if (version) $("appVersion").textContent = t("appVersion", version);
    if (latest) $("updateText").textContent = t("updateText", latest.version);
    if (typeof state !== "undefined" && state.account && !$("sMain").hidden) renderTiles();
    if (typeof state !== "undefined" && state.card && !$("sAccount").hidden) { UPCard.render($("accCard"), state.card, cardLabels()); renderCie(); renderSites(); }
  }
  const say = (text, cls = "") => { $("msg").textContent = text || ""; $("msg").className = "msg " + cls; };
  const explain = (e) => (e && e.code && I18N[LANG]["err_" + e.code] ? t("err_" + e.code) : t("err_other"));
  const grouped = (a) => a.slice(2).match(/.{4}/g).join(" ");
  function show(id) { for (const s of document.querySelectorAll("main > section")) s.hidden = s.id !== id; }

  let state = { address: null, account: null }, version = null, latest = null;
  let pollTimer = null;
  const stopPoll = () => { if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; } };

  // ---- the phone's key: made by the native code, after the fingerprint, face or PIN
  $("createBtn").addEventListener("click", async () => {
    $("createBtn").disabled = true; say("");
    try {
      state.address = ethers.getAddress(await App.call("create", { lang: LANG }));
      say(t("created"), "ok"); showPair();
    } catch (e) { say(explain(e), e.code === "cancelled" ? "" : "err"); }
    finally { $("createBtn").disabled = false; }
  });

  // ---- joining an account: the QR, the phone's answer signed with its key, the code to compare
  function showPair() { stopPoll(); $("phoneCode").textContent = grouped(state.address); show("sPair"); }
  $("scanBtn").addEventListener("click", async () => {
    say("");
    let text;
    try { text = await App.call("scan"); } catch (e) { if (e.code !== "cancelled") say(explain(e), "err"); return; }
    const p = UPPair.parse(text);
    if (!p || p.origin !== SERVICE) { say(t("badQr"), "err"); return; }
    $("scanBtn").disabled = true;
    try {
      const address = state.address;
      // Built and signed by the native code, after the prompt that names the account; checked here too.
      const signature = await App.call("signPair", { id: p.id, account: p.account, lang: LANG });
      if (ethers.verifyMessage(UPPair.answerMessage(p.id, address), signature) !== address) throw Object.assign(new Error("keystore"), { code: "keystore" });
      const r = await App.post("/api/pair", { op: "answer", id: p.id, address, signature });
      if (r.status === 404 || r.status === 409) { say(t("pairGone"), "err"); return; }
      if (r.status !== 200 || !r.body || r.body.account !== p.account) { say(t("err_other"), "err"); return; }
      await App.store.set("pending", { account: p.account, until: Date.now() + 15 * 60000 });
      $("pin").textContent = UPPair.code(p.id, address);
      show("sCode"); say("");
      poll();
    } catch (e) { say(explain(e), e.code === "cancelled" ? "" : "err"); }
    finally { $("scanBtn").disabled = false; }
  });
  $("codeBack").addEventListener("click", () => showPair());

  // The service finds the account from the phone's key once the computer authorized it.
  async function lookup() {
    const r = await App.post("/api/lookup", { address: state.address });
    if (r.status === 200 && r.body && ethers.isAddress(r.body.up)) return { up: ethers.getAddress(r.body.up), network: r.body.network };
    if (r.status === 404) return null;
    throw Object.assign(new Error("network"), { code: "network" });
  }
  async function joined(account) {
    stopPoll();
    state.account = account;
    await App.store.set("account", account); await App.store.set("pending", null);
    say(t("joined"), "ok"); await showMain();
  }
  async function poll() {
    stopPoll();
    const pending = await App.store.get("pending");
    if (!pending || Date.now() > pending.until) { showPair(); say(t("notYet")); return; }
    try { const a = await lookup(); if (a) return joined(a); } catch (e) { /* try again */ }
    pollTimer = setTimeout(poll, 3000);
  }
  $("checkBtn").addEventListener("click", async () => {
    say("");
    try { const a = await lookup(); if (a) await joined(a); else say(t("notYet")); } catch (e) { say(explain(e), "err"); }
  });

  // ---- the home: an icon per project of the catalog (its site opens in the app, SiteActivity), and the account.
  // A project's icon is its logo from its own repository (projects/), else its initial on a colour of its own.
  const ICONS = { traceability: "projects/traceability.png", "supplier-trust": "projects/supplier-trust.png", "gas-cylinders": "projects/gas-cylinders.svg", cartrace: "projects/cartrace.svg" };
  // The page a project's icon opens, when it is not the site's root: CarTrace's app for private owners (its root is the
  // operator's page, ChainIntegrate's only).
  const START = { cartrace: "/app/" };
  const COLORS = ["#0b5cad", "#1b7a3d", "#a4501b", "#6b3fa0", "#0e7f8c", "#b3261e"];
  function tile(label, sub, icon, initialColor, onClick) {
    const b = Object.assign(document.createElement("button"), { type: "button", className: "tile" });
    if (icon) b.appendChild(Object.assign(document.createElement("img"), { src: icon, alt: "" }));
    else { const d = Object.assign(document.createElement("div"), { className: "initial", textContent: label.slice(0, 1).toUpperCase() }); d.style.background = initialColor; b.appendChild(d); }
    b.appendChild(Object.assign(document.createElement("span"), { textContent: label }));
    if (sub) b.appendChild(Object.assign(document.createElement("small"), { textContent: sub }));
    b.addEventListener("click", onClick);
    return b;
  }
  const openSite = (p, page, name) => App.call("openSite", { project: p.id, name: name || p.name, url: "https://" + p.sites[0] + page,
    origins: UPCatalog.PROJECTS.flatMap((x) => x.sites.map((h) => "https://" + h)) });
  function renderTiles() {
    const box = $("tiles"); box.innerHTML = "";
    // The projects ChainIntegrate assigned to the account (the service's answer, kept for the engine); all when none.
    // One that is a function of the account (`place`) is on the account's page instead.
    UPCatalog.PROJECTS.filter((p) => UPCatalog.mayUse(p, state.projects) && p.place !== "account").forEach((p, i) => {
      box.appendChild(tile(p.name, "", ICONS[p.id] || null, COLORS[i % COLORS.length], () => openSite(p, START[p.id] || "/")));
    });
    box.appendChild(tile(t("accountTile"), "", "icon.png", null, () => showAccount()));
  }
  async function showMain() {
    $("homeName").textContent = state.profileName || "";
    renderTiles(); show("sMain");
    await readProfile();
  }
  // The account's card (shared/card.js): its picture, @name#abcd and the address to copy; the last one kept at once,
  // read again through the service (the picture checked with its hash); without it, "#abcd" and the address.
  const cardLabels = () => ({ copy: t("copy"), copied: t("copied"), account: t("accountTile") });
  async function showAccount() {
    const up = ethers.getAddress(state.account.up);
    $("accName").textContent = state.profileName || ""; $("accRole").textContent = state.role ? t(state.role === "admin" ? "roleAdmin" : "roleAccess") : "";
    const kept = await App.store.get("card");
    state.card = kept && kept.address === up ? kept : { address: up, name: state.profileName || "" };
    UPCard.render($("accCard"), state.card, cardLabels());
    show("sAccount"); renderSites(); readCie();
    const c = await UPCard.refresh(async (path, body) => { const r = await App.post(path, body); if (r.status !== 200) throw new Error(String(r.status)); return r.body; }, up, kept);
    if (!c || !state.account || ethers.getAddress(state.account.up) !== up) return;
    try { await App.store.set("card", c); } catch (e) { /* shown anyway */ }
    state.card = c;
    if (!$("sAccount").hidden) UPCard.render($("accCard"), c, cardLabels());
  }
  $("accBack").addEventListener("click", () => { say(""); show("sMain"); });

  // ---- the projects' sites this phone connected to the account (engine.js keeps them); a site disconnected no longer
  // gets the address nor sends requests, until the owner connects it again.
  async function renderSites() {
    const sites = (await App.store.get("sites")) || {}, up = state.account && ethers.getAddress(state.account.up);
    const list = $("sitesList"); list.textContent = "";
    const mine = Object.keys(sites).filter((o) => sites[o] && sites[o].account === up).sort();
    $("sitesNone").hidden = mine.length > 0; $("sitesText").hidden = !mine.length;
    for (const origin of mine) {
      const host = new URL(origin).host, p = UPCatalog.projectForOrigin(origin);
      const row = Object.assign(document.createElement("div"), { className: "site" }), text = document.createElement("div");
      text.append(Object.assign(document.createElement("b"), { textContent: p ? p.name : host }), Object.assign(document.createElement("small"), { textContent: host }));
      const b = Object.assign(document.createElement("button"), { type: "button", className: "link", textContent: t("siteRemove") });
      b.setAttribute("aria-label", t("siteRemove") + " " + host);
      b.addEventListener("click", async () => {
        b.disabled = true;
        try {
          const all = (await App.store.get("sites")) || {};
          delete all[origin]; await App.store.set("sites", all);
          say(t("siteRemoved", host), "ok");
        } catch (e) { say(explain(e), "err"); }
        renderSites();
      });
      row.append(text, b); list.appendChild(row);
    }
  }

  // ---- the identity verified with the Italian identity card (UP CIE Link), on the account's page when ChainIntegrate
  // gave it to this account: its state, read from the network, and its site opened in the app.
  const CIE = UPCatalog.projectById("cie-link");
  const cieAbi = new ethers.Interface(["function getAttestation(address) view returns (tuple(bytes32 source, uint64 verifiedAt, uint64 expiresAt, uint8 status, bool primary))"]);
  let cie = null; // { state: "reading" | "none" | "valid" | "ended" | "unknown", until }
  function renderCie() {
    $("cieBox").hidden = !cie;
    if (!cie) return;
    $("cieState").textContent = t("cie_" + cie.state, cie.until ? new Date(cie.until).toLocaleDateString(LANG === "it" ? "it-IT" : "en-GB", { day: "numeric", month: "long", year: "numeric" }) : "");
    $("cieState").className = cie.state === "valid" ? "ok" : "dim";
    $("cieText").hidden = cie.state === "valid";
    $("cieBtn").textContent = t(cie.state === "valid" ? "cieManage" : cie.state === "ended" ? "cieAgain" : "cieStart");
  }
  async function readCie() {
    if (!state.account || !UPCatalog.mayUse(CIE, state.projects)) { cie = null; renderCie(); return; }
    const up = state.account.up;
    if (!cie || cie.up !== up) { cie = { up, state: "reading" }; renderCie(); }
    let now;
    try {
      const r = await App.call("rpc", { method: "eth_call", params: [{ to: CIE.badge, data: cieAbi.encodeFunctionData("getAttestation", [up]) }, "latest"] });
      const a = cieAbi.decodeFunctionResult("getAttestation", r.result)[0], until = Number(a.expiresAt) * 1000;
      // UpCieBadge.Status: None, Valid, Invalidated, Revoked
      now = a.status === 0n ? { state: "none" } : a.status === 1n && until > Date.now() ? { state: "valid", until } : { state: "ended" };
    } catch (e) { now = { state: "unknown" }; }
    if (!state.account || state.account.up !== up) return;
    cie = { up, ...now }; renderCie();
  }
  $("cieBtn").addEventListener("click", () => openSite(CIE, cie && cie.state === "valid" ? "/il-mio-bollino" : "/collega", t("cieTitle")));
  // Back from a site (another screen of the app): the state and the connected sites read again.
  document.addEventListener("visibilitychange", () => { if (!document.hidden && !$("sAccount").hidden) { readCie(); renderSites(); } });
  // The account's name, this phone's role; a phone revoked from a computer goes back to linking.
  async function readProfile() {
    try {
      const r = await App.post("/api/profile/read", { account: state.account.up, signer: state.address });
      if (r.status !== 200 || !r.body) return;
      // The account's keys read, and this phone's not among them: revoked from a computer.
      if (Array.isArray(r.body.keys) && !r.body.keys.some((k) => ethers.isAddress(k) && ethers.getAddress(k) === state.address)) {
        state.account = null; await App.store.set("account", null);
        showPair(); say(t("revoked")); return;
      }
      state.profileName = r.body.name || "";
      state.projects = Array.isArray(r.body.projects) ? r.body.projects : null;
      await App.store.set("projects", state.projects);
      if (!$("sMain").hidden) renderTiles();
      if (!$("sAccount").hidden) readCie();
      state.role = r.body.role === "admin" || r.body.role === "access" ? r.body.role : null;
      $("homeName").textContent = state.profileName;
    } catch (e) { /* the address is enough */ }
  }
  $("profileBtn").addEventListener("click", () => App.call("openUrl", { url: "https://universaleverything.io/" + state.account.up }));

  $("langToggle").addEventListener("click", () => { LANG = LANG === "it" ? "en" : "it"; applyI18n(); });
  $("privacyLink").addEventListener("click", () => App.call("openUrl", { url: SERVICE + "/privacy.html?lang=" + LANG }));
  $("noticesLink").addEventListener("click", () => App.call("openUrl", { url: "https://github.com/ChainIntegrate/up-onboarding/blob/main/THIRD_PARTY_NOTICES.md" }));

  // ---- the app's version, and a newer one announced by the service (/api/health: the latest released APK; only a
  // file of this repository's own releases is offered)
  const newer = (a, b) => { const x = a.split(".").map(Number), y = b.split(".").map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
  async function checkVersion() {
    let fromPlay = false;
    try { const i = await App.call("info"); version = i.version; fromPlay = i.store === true; } catch (e) { version = null; }
    try {
      const h = await App.call("health");
      const a = h && h.android;
      latest = a && /^\d+\.\d+\.\d+$/.test(a.version) && /^https:\/\/github\.com\/ChainIntegrate\/up-onboarding\/releases\/download\/android-v[0-9.]+\/[\w.-]+\.apk$/.test(a.download) && /^[0-9a-f]{64}$/.test(a.sha256 || "") && version && newer(a.version, version) ? { ...a, play: fromPlay } : null;
    } catch (e) { latest = null; }
    $("updateBox").hidden = !latest;
    applyI18n();
  }
  // The update: the APK of this repository's releases, downloaded by the phone's browser and installed over this
  // version by Android, which accepts it only if it is signed with the same key (the phone's key stays). The app does
  // not install apps itself: no permission to install packages (Play Protect blocks an unknown app that has it).
  // Installed from Google Play, the button opens the app's page in the Play Store instead, never the APK (as GasTrace's
  // app): the Play Store's own updates can come days later.
  const PLAY_URL = "https://play.google.com/store/apps/details?id=it.chainintegrate.account";
  $("updateLink").addEventListener("click", async () => {
    if (!latest) return;
    if (latest.play) { await App.call("openUrl", { url: PLAY_URL }); return; }
    await App.call("openUrl", { url: latest.download }); say(t("updateReady"));
  });

  (async () => {
    applyI18n();
    checkVersion();
    try {
      const st = await App.call("status");
      state.account = await App.store.get("account");
      state.projects = await App.store.get("projects");
      if (!st || !st.exists || !st.address) { show("sStart"); return; }
      state.address = ethers.getAddress(st.address);
      if (state.account) { await showMain(); return; }
      showPair();
      const pending = await App.store.get("pending");
      if (pending && Date.now() < pending.until) { say(t("waiting")); poll(); }
    } catch (e) { show("sStart"); say(explain(e), "err"); }
  })();
})();
