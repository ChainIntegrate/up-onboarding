// ChainIntegrate Account on the phone (android/README.md). This first version: the phone's key, sealed by the
// Keystore's secret (KeyVault.kt, shared/keystore.js method "secret"); joining an account by scanning the QR an
// administrator's extension shows (shared/pair.js, the service's /api/pair), comparing the 4-digit code; the
// account, found by the service from the phone's key (/api/lookup). The projects' sites come next.
"use strict";
(function () {
  const K = UPKeystore, $ = (id) => document.getElementById(id);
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
      accAddrLabel: "Indirizzo dell'account:",
      profileBtn: "Vedi il profilo pubblico",
      roleAdmin: "Questo telefono è un amministratore dell'account.",
      roleAccess: "Questo telefono ha l'accesso all'account.",
      nextVersion: "Nella prossima versione: i siti di ChainIntegrate (GasTrace, CarTrace, …) direttamente da qui.",
      created: "✅ Chiave creata.",
      notYet: "Il telefono non è ancora autorizzato: conferma sul computer, poi riprova.",
      badQr: "❌ Questo QR non è quello dell'estensione ChainIntegrate Account.",
      pairGone: "❌ Il QR è scaduto o è già stato usato: sul computer premi di nuovo «Mostra il QR».",
      joined: "✅ Il telefono è collegato al tuo account.",
      err_cancelled: "Operazione annullata.",
      err_no_lock: "❌ Il telefono non ha un blocco schermo: impostane uno (PIN, sequenza o impronta) nelle impostazioni di Android, poi riprova.",
      err_no_key: "❌ La chiave di questo telefono non c'è più: reinstalla l'app.",
      err_keystore: "❌ Il telefono non ha potuto aprire la chiave. Riprova.",
      err_network: "❌ Nessuna connessione con ChainIntegrate: controlla internet e riprova.",
      err_other: "❌ Qualcosa non ha funzionato. Riprova.",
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
      accAddrLabel: "The account's address:",
      profileBtn: "See the public profile",
      roleAdmin: "This phone is an administrator of the account.",
      roleAccess: "This phone has access to the account.",
      nextVersion: "In the next version: ChainIntegrate's sites (GasTrace, CarTrace, …) right from here.",
      created: "✅ Key created.",
      notYet: "The phone is not authorized yet: confirm on the computer, then try again.",
      badQr: "❌ This QR is not the ChainIntegrate Account extension's.",
      pairGone: "❌ The QR has expired or was already used: on the computer press «Show the QR» again.",
      joined: "✅ The phone is linked to your account.",
      err_cancelled: "Cancelled.",
      err_no_lock: "❌ The phone has no screen lock: set one (PIN, pattern or fingerprint) in Android's settings, then try again.",
      err_no_key: "❌ This phone's key is gone: reinstall the app.",
      err_keystore: "❌ The phone could not open the key. Try again.",
      err_network: "❌ No connection with ChainIntegrate: check the internet and try again.",
      err_other: "❌ Something did not work. Try again.",
    },
  };
  let LANG = /^it\b/i.test(navigator.language || "") ? "it" : "en";
  const t = (k) => I18N[LANG][k] || I18N.it[k] || k;
  function applyI18n() {
    document.documentElement.lang = LANG;
    for (const el of document.querySelectorAll("[data-i18n]")) el.textContent = t(el.dataset.i18n);
    for (const el of document.querySelectorAll("[data-i18n-html]")) el.innerHTML = t(el.dataset.i18nHtml);
    $("langToggle").textContent = LANG === "it" ? "EN" : "IT";
  }
  const say = (text, cls = "") => { $("msg").textContent = text || ""; $("msg").className = "msg " + cls; };
  const explain = (e) => (e && e.code && I18N[LANG]["err_" + e.code] ? t("err_" + e.code) : t("err_other"));
  const grouped = (a) => a.slice(2).match(/.{4}/g).join(" ");
  function show(id) { for (const s of document.querySelectorAll("main > section")) s.hidden = s.id !== id; }

  let state = { record: null, account: null };
  let pollTimer = null;
  const stopPoll = () => { if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; } };

  async function withSecret(create, fn) {
    const b64 = await App.call("unlock", { create });
    const secret = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    try { return await fn(secret); } finally { K.wipe(secret); }
  }

  // ---- the phone's key
  $("createBtn").addEventListener("click", async () => {
    $("createBtn").disabled = true; say("");
    try {
      const record = await withSecret(true, async (secret) => {
        const g = K.generate();
        try { return await K.sealWithSecret(g.privateKey, secret, { kind: "android-keystore" }); } finally { K.wipe(g.privateKey); }
      });
      await App.store.set("record", record);
      state.record = record;
      say(t("created"), "ok"); showPair();
    } catch (e) { say(explain(e), e.code === "cancelled" ? "" : "err"); }
    finally { $("createBtn").disabled = false; }
  });

  // ---- joining an account: the QR, the phone's answer signed with its key, the code to compare
  function showPair() { stopPoll(); $("phoneCode").textContent = grouped(state.record.address); show("sPair"); }
  $("scanBtn").addEventListener("click", async () => {
    say("");
    let text;
    try { text = await App.call("scan"); } catch (e) { if (e.code !== "cancelled") say(explain(e), "err"); return; }
    const p = UPPair.parse(text);
    if (!p || p.origin !== SERVICE) { say(t("badQr"), "err"); return; }
    $("scanBtn").disabled = true;
    try {
      const address = state.record.address;
      const signature = await withSecret(false, (secret) => K.withKey(state.record, { secret }, (sk) => new ethers.Wallet(sk).signMessage(UPPair.answerMessage(p.id, address))));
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
    const r = await App.post("/api/lookup", { address: state.record.address });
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

  // ---- the account
  async function showMain() {
    $("accAddr").textContent = state.account.up; $("accName").textContent = ""; $("accRole").textContent = "";
    show("sMain");
    try {
      const r = await App.post("/api/profile/read", { account: state.account.up, signer: state.record.address });
      if (r.status !== 200 || !r.body) return;
      $("accName").textContent = r.body.name || "";
      $("accRole").textContent = r.body.role === "admin" ? t("roleAdmin") : r.body.role === "access" ? t("roleAccess") : "";
    } catch (e) { /* the address is enough */ }
  }
  $("profileBtn").addEventListener("click", () => App.call("openUrl", { url: "https://universaleverything.io/" + state.account.up }));

  $("langToggle").addEventListener("click", () => { LANG = LANG === "it" ? "en" : "it"; applyI18n(); });

  (async () => {
    applyI18n();
    try {
      state.record = await App.store.get("record");
      state.account = await App.store.get("account");
      const hasKey = await App.call("hasKey");
      if (!state.record || !hasKey) { state.record = null; show("sStart"); return; }
      if (state.account) { await showMain(); return; }
      showPair();
      const pending = await App.store.get("pending");
      if (pending && Date.now() < pending.until) { say(t("waiting")); poll(); }
    } catch (e) { show("sStart"); say(explain(e), "err"); }
  })();
})();
