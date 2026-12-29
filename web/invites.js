// The invitations page (invites.html), for ChainIntegrate only: makes an invitation code and the message to send the
// client, lists the codes and revokes an open one. The account service (tools/creator, /api/admin/*) accepts it only
// from a key in its configuration (`operators`): the page connects a wallet (EIP-6963), asks a sign-in message for
// its address, has it signed (personal_sign; an account's signature is checked with ERC-1271) and keeps the session
// token in this tab only (sessionStorage), for 2 hours. The code is answered once and stored nowhere but as a hash:
// copy the message before leaving the page. No private key here, no other site contacted.
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const API = "/api/admin/";
  const SITE = "account.chainintegrate.it";
  let LANG = SiteUI.initialLang();
  const I18N = {
    it: {
      langToggleBtn: "English",
      h1: "Inviti",
      subtitle: "Riservata a ChainIntegrate: crea i codici di invito e il messaggio da mandare ai clienti.",
      signInTitle: "Accedi",
      signInNote: "Collega il wallet con un account di ChainIntegrate abilitato (<b>operators</b> nella configurazione del servizio) e firma il messaggio di accesso: non è una transazione. Firma qualsiasi chiave dell'account con il permesso di firmare (anche UP Wallet). L'accesso dura 2 ore, in questa scheda e solo da questo browser; ogni accesso arriva per e-mail.",
      signInBtn: "Collega il wallet e accedi",
      pickWallet: "Scegli il wallet:",
      noWallet: "❌ Nessun wallet trovato nel browser (estensione LUKSO, UP Wallet o un altro EIP-6963). Dal telefono usa «Accedi con UP Wallet sul telefono».",
      phoneBtn: "Accedi con UP Wallet sul telefono",
      phoneOpen: "Apri UP Wallet",
      phoneCopy: "Copia il link",
      phoneCancel: "Annulla",
      phonePair: "1 di 2 · Collega UP Wallet: approva il collegamento con l'account di ChainIntegrate su LUKSO. Dal telefono premi «Apri UP Wallet»; dal computer inquadra il QR con l'app.",
      phoneSign: "2 di 2 · Firma il messaggio di accesso in UP Wallet, poi torna qui. Se la richiesta non è già comparsa, riapri l'app.",
      phoneLoading: "Preparo il collegamento…",
      phoneFail: "❌ Il collegamento con UP Wallet non è riuscito: controlla la connessione e riprova.",
      phoneNet: "❌ UP Wallet non ha collegato un account su LUKSO: scegli la rete LUKSO nell'app e riprova.",
      signing: "Firma il messaggio nel wallet…",
      err_not_an_operator: "❌ Questo account non è abilitato agli inviti (operators nella configurazione del servizio).",
      err_bad_signature: "❌ La firma non corrisponde all'account.",
      err_challenge_expired: "❌ Il messaggio è scaduto: riprova.",
      err_disabled: "❌ Gli inviti dalla pagina non sono attivi sul servizio (operators vuoto).",
      err_signed_out: "Sessione scaduta: accedi di nuovo.",
      err_daily_limit: "❌ Raggiunto il limite di inviti per oggi (maxInvitesPerDay).",
      err_rate_limited: "❌ Troppe richieste: riprova tra un minuto.",
      err_not_open: "❌ Questo codice non è più aperto.",
      err_bad_request: "❌ Controlla i giorni (da 1 a 90).",
      err_other: "❌ Il servizio non risponde: riprova.",
      rejected: "Firma annullata.",
      projectsLabel: "Progetti che vedrà nell'app",
      projectsNote: "Con tutti spuntati l'account vede tutti i progetti, anche quelli che arriveranno. I progetti si cambiano quando vuoi, nella sezione «Account e progetti».",
      projectsNone: "❌ Scegli almeno un progetto.",
      company: "Account aziendale",
      companyNote: "Un account aziendale non può essere eliminato da un amministratore da solo: chi lo chiede deve contattare ChainIntegrate. Per permetterlo, togli la spunta in «Account e progetti».",
      thProjects: "Progetti",
      allProjects: "tutti",
      accountsTitle: "Account e progetti",
      accountsNote: "I progetti che ogni account vede nell'app ChainIntegrate Account e può usare: le operazioni di un progetto non assegnato vengono rifiutate dal servizio. Un account creato prima vede tutto. Il cambiamento vale alla prossima apertura dell'app.",
      saveProjects: "Salva",
      savedProjects: "✅ Progetti salvati.",
      noAccounts: "Nessun account.",
      newTitle: "Nuovo invito",
      noteLabel: "Nota (per te: l'azienda, la persona)",
      daysLabel: "Valido per (giorni)",
      langLabel: "Lingua del messaggio",
      createBtn: "Crea l'invito",
      creating: "Creo l'invito…",
      onceNote: "⚠️ Il codice si vede <b>solo adesso</b>: il servizio ne conserva solo l'impronta. Copia il messaggio prima di uscire.",
      textLabel: "Messaggio da mandare al cliente",
      copyText: "Copia il messaggio",
      copyLink: "Copia solo il link",
      copied: "✅ Copiato",
      listTitle: "Inviti",
      thNote: "Nota", thState: "Stato", thDates: "Creato · scade", thAccount: "Account",
      st_open: "aperto", st_used: "usato", st_revoked: "revocato", st_expired: "scaduto", st_review: "da controllare", st_creating: "in creazione",
      revoke: "Revoca",
      revokeAsk: (v) => `Revocare il codice "${v}"? Non potrà più creare un account.`,
      revoked: "✅ Codice revocato.",
      empty: "Nessun invito.",
      who: (v) => `Accesso come ${v.op}, fino alle ${v.until}.`,
      signOut: "Esci",
      // The message for the client: no crypto term (they do not use crypto).
      text: (v) => `Buongiorno,\n\necco il suo invito per creare l'account ChainIntegrate:\n${v.link}\n\nPuò crearlo in due modi, come preferisce:\n- dal computer, in Chrome, Edge o Brave, con l'estensione ChainIntegrate Account;\n- dal telefono Android (versione 11 o successiva), con l'app ChainIntegrate Account.\n\nApra il link dal dispositivo che vuole usare: la pagina spiega come installare, inserire il codice di invito e salvare la copia di sicurezza.\n\nCodice di invito: ${v.code}\nVale per un solo account, fino al ${v.date}.\n\nLa guida passo per passo: ${v.guide}\n\nPer qualsiasi dubbio risponda pure a questo messaggio.`,
    },
    en: {
      langToggleBtn: "Italiano",
      h1: "Invitations",
      subtitle: "ChainIntegrate only: makes invitation codes and the message to send clients.",
      signInTitle: "Sign in",
      signInNote: "Connect the wallet with a ChainIntegrate account allowed by the service (<b>operators</b> in its configuration) and sign the sign-in message: it is not a transaction. Any key of the account allowed to sign will do (UP Wallet too). The session lasts 2 hours, in this tab and from this browser only; each sign-in is e-mailed.",
      signInBtn: "Connect the wallet and sign in",
      pickWallet: "Choose the wallet:",
      noWallet: "❌ No wallet found in the browser (LUKSO's extension, UP Wallet or another EIP-6963 one). On a phone use \"Sign in with UP Wallet on the phone\".",
      phoneBtn: "Sign in with UP Wallet on the phone",
      phoneOpen: "Open UP Wallet",
      phoneCopy: "Copy the link",
      phoneCancel: "Cancel",
      phonePair: "1 of 2 · Connect UP Wallet: approve the connection with ChainIntegrate's account on LUKSO. On the phone press \"Open UP Wallet\"; on a computer scan the QR code with the app.",
      phoneSign: "2 of 2 · Sign the sign-in message in UP Wallet, then come back here. If the request is not there yet, open the app again.",
      phoneLoading: "Preparing the connection…",
      phoneFail: "❌ The connection with UP Wallet failed: check the network and try again.",
      phoneNet: "❌ UP Wallet connected no account on LUKSO: choose LUKSO in the app and try again.",
      signing: "Sign the message in the wallet…",
      err_not_an_operator: "❌ This account may not make invitations (operators in the service's configuration).",
      err_bad_signature: "❌ The signature does not match the account.",
      err_challenge_expired: "❌ The message expired: try again.",
      err_disabled: "❌ Invitations from the page are off on the service (operators empty).",
      err_signed_out: "Session expired: sign in again.",
      err_daily_limit: "❌ Today's limit of invitations reached (maxInvitesPerDay).",
      err_rate_limited: "❌ Too many requests: try again in a minute.",
      err_not_open: "❌ This code is no longer open.",
      err_bad_request: "❌ Check the days (1 to 90).",
      err_other: "❌ The service does not answer: try again.",
      rejected: "Signature cancelled.",
      projectsLabel: "Projects it will see in the app",
      projectsNote: "With all ticked the account sees every project, the future ones too. The projects can be changed at any time, in \"Accounts and projects\".",
      projectsNone: "❌ Choose at least one project.",
      company: "Company account",
      companyNote: "A company account cannot be deleted by one administrator alone: whoever asks must contact ChainIntegrate. To allow it, untick the box in \"Accounts and projects\".",
      thProjects: "Projects",
      allProjects: "all",
      accountsTitle: "Accounts and projects",
      accountsNote: "The projects each account sees in the ChainIntegrate Account app and may use: the operations of a project not assigned are refused by the service. An account made before sees everything. A change applies the next time the app opens.",
      saveProjects: "Save",
      savedProjects: "✅ Projects saved.",
      noAccounts: "No account.",
      newTitle: "New invitation",
      noteLabel: "Note (for you: the company, the person)",
      daysLabel: "Valid for (days)",
      langLabel: "Language of the message",
      createBtn: "Make the invitation",
      creating: "Making the invitation…",
      onceNote: "⚠️ The code is shown <b>only now</b>: the service keeps only its fingerprint. Copy the message before leaving.",
      textLabel: "Message to send the client",
      copyText: "Copy the message",
      copyLink: "Copy the link only",
      copied: "✅ Copied",
      listTitle: "Invitations",
      thNote: "Note", thState: "State", thDates: "Made · expires", thAccount: "Account",
      st_open: "open", st_used: "used", st_revoked: "revoked", st_expired: "expired", st_review: "to check", st_creating: "creating",
      revoke: "Revoke",
      revokeAsk: (v) => `Revoke the code "${v}"? It will no longer create an account.`,
      revoked: "✅ Code revoked.",
      empty: "No invitations.",
      who: (v) => `Signed in as ${v.op}, until ${v.until}.`,
      signOut: "Sign out",
      text: (v) => `Hello,\n\nhere is your invitation to create your ChainIntegrate account:\n${v.link}\n\nYou can create it in two ways, as you prefer:\n- on a computer, in Chrome, Edge or Brave, with the ChainIntegrate Account extension;\n- on an Android phone (version 11 or later), with the ChainIntegrate Account app.\n\nOpen the link on the device you want to use: the page explains how to install, type the invitation code and save the safety copy.\n\nInvitation code: ${v.code}\nGood for one account, until ${v.date}.\n\nThe step-by-step guide: ${v.guide}\n\nIf anything is unclear, just reply to this message.`,
    },
  };
  const t = (k, v) => { const x = I18N[LANG][k]; return typeof x === "function" ? x(v || {}) : x; };
  const say = (id, text, cls) => { $(id).textContent = text; $(id).className = "msg " + (cls || ""); };
  const store = {
    get: () => { try { return JSON.parse(sessionStorage.getItem("ci.invites.session") || "null"); } catch (e) { return null; } },
    set: (v) => { try { if (v) sessionStorage.setItem("ci.invites.session", JSON.stringify(v)); else sessionStorage.removeItem("ci.invites.session"); } catch (e) { /* this page only */ } },
  };
  let session = store.get();
  let last = null; // the invitation just made: { code, link, expires }
  let invites = [], accounts = [], projects = []; // projects: the catalog's { id, name }, from the service

  function applyI18n() {
    document.documentElement.lang = LANG;
    document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.getAttribute("data-i18n")); });
    document.querySelectorAll("[data-i18n-html]").forEach((el) => { el.innerHTML = t(el.getAttribute("data-i18n-html")); });
    $("langToggle").textContent = t("langToggleBtn");
    phoneTexts();
    render();
  }
  $("langToggle").addEventListener("click", () => { LANG = LANG === "it" ? "en" : "it"; SiteUI.saveLang(LANG); applyI18n(); });

  async function api(route, body) {
    let res, b;
    try { res = await fetch(API + route, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); b = await res.json().catch(() => ({})); }
    catch (e) { throw Object.assign(new Error(t("err_other")), { shown: true }); }
    if (!res.ok) {
      if (b.error === "signed_out") { session = null; store.set(null); render(); }
      throw Object.assign(new Error(I18N[LANG]["err_" + b.error] ? t("err_" + b.error) : t("err_other")), { shown: true });
    }
    return b;
  }

  // ---- sign in: a wallet (EIP-6963), a sign-in message for its address, signed, a session
  const announced = new Map();
  window.addEventListener("eip6963:announceProvider", (ev) => { const d = ev.detail; if (d && d.info && d.provider) announced.set(d.info.uuid || d.info.name, d); });
  window.dispatchEvent(new Event("eip6963:requestProvider"));
  const hexUtf8 = (s) => "0x" + [...new TextEncoder().encode(s)].map((b) => b.toString(16).padStart(2, "0")).join("");
  async function signIn(eip1193) {
    $("walletPick").innerHTML = "";
    $("signInBtn").disabled = $("phoneBtn").disabled = true;
    try {
      const accounts = await eip1193.request({ method: "eth_requestAccounts" });
      const address = accounts && accounts[0];
      if (!address) throw new Error("no account");
      const ch = await api("challenge", { address });
      say("signInMsg", t("signing"), "line-dim");
      const signature = await eip1193.request({ method: "personal_sign", params: [hexUtf8(ch.message), address] });
      const s = await api("session", { nonce: ch.nonce, signature });
      session = { token: s.token, operator: s.operator, until: s.until };
      store.set(session);
      say("signInMsg", "", "");
      render();
      await refresh();
    } catch (e) {
      say("signInMsg", e && e.shown ? e.message : e && (e.code === 4001 || e.code === "ACTION_REJECTED") ? t("rejected") : t("err_other"), "line-err");
    } finally { $("signInBtn").disabled = $("phoneBtn").disabled = false; }
  }
  // UP Wallet on the phone (lib/wc.js): the pairing (a link, or a QR code), then the same sign-in; the connection is
  // closed as soon as the message is signed or refused.
  let phone = null; // { cancel, uri, step }
  function phoneTexts() {
    $("phoneBox").hidden = !phone;
    if (!phone) return;
    const pairing = phone.step === "pair";
    $("phoneNote").textContent = t(phone.step === "sign" ? "phoneSign" : pairing ? "phonePair" : "phoneLoading");
    $("phoneOpen").hidden = phone.step === "load"; $("phoneQr").hidden = $("phoneCopy").hidden = !pairing;
    if (phone.step !== "load") $("phoneOpen").href = pairing ? phone.uri : PhoneWallet.APP;
  }
  $("phoneBtn").addEventListener("click", async () => {
    if (phone) return;
    $("walletPick").innerHTML = ""; say("signInMsg", "", "");
    $("signInBtn").disabled = $("phoneBtn").disabled = true;
    const me = phone = { step: "load", uri: "" };
    const link = PhoneWallet.connect({ onLink: (uri) => {
      me.uri = uri; me.step = "pair";
      const qr = qrcode(0, "M"); qr.addData(uri); qr.make();
      $("phoneQr").innerHTML = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
      phoneTexts();
    } });
    me.cancel = link.cancel;
    phoneTexts();
    let wallet = null;
    try {
      wallet = await link.ready;
      me.step = "sign"; phoneTexts();
      await signIn(wallet);
    } catch (e) {
      say("signInMsg", e && e.code === 4001 ? t("rejected") : t(e && e.notOnLukso ? "phoneNet" : "phoneFail"), "line-err");
    } finally {
      if (wallet) wallet.close();
      phone = null; phoneTexts();
      $("signInBtn").disabled = $("phoneBtn").disabled = false;
    }
  });
  $("phoneCancel").addEventListener("click", () => { if (phone) phone.cancel(); });
  $("phoneCopy").addEventListener("click", () => { if (phone) copy(phone.uri, $("phoneCopy")); });
  $("signInBtn").addEventListener("click", () => {
    const list = [...announced.values()];
    if (!list.length && window.ethereum) list.push({ info: { name: "Browser wallet" }, provider: window.ethereum });
    if (!list.length) { say("signInMsg", t("noWallet"), "line-err"); return; }
    if (list.length === 1) { signIn(list[0].provider); return; }
    const box = $("walletPick"); box.innerHTML = "";
    const lbl = document.createElement("div"); lbl.className = "note"; lbl.textContent = t("pickWallet"); box.appendChild(lbl);
    for (const d of list) {
      const b = document.createElement("button"); b.type = "button"; b.className = "secondary"; b.textContent = d.info.name;
      b.addEventListener("click", () => signIn(d.provider)); box.appendChild(b);
    }
  });
  $("signOut").addEventListener("click", () => { session = null; store.set(null); last = null; invites = []; accounts = []; render(); });
  // A row of the projects' boxes; `chosen` null: all ticked, but the ones given by name only (optIn).
  function boxes(chosen) {
    const box = document.createElement("div"); box.className = "projects";
    for (const p of projects) {
      const l = document.createElement("label"), c = Object.assign(document.createElement("input"), { type: "checkbox", value: p.id, checked: chosen ? chosen.includes(p.id) : !p.optIn });
      l.append(c, document.createTextNode(p.name)); box.appendChild(l);
    }
    return box;
  }
  // The boxes ticked: null when all are (every project, the future ones too) and no optIn one is, else the ids.
  const ticked = (box) => { const all = [...box.querySelectorAll("input")], on = all.filter((c) => c.checked).map((c) => c.value);
    const usual = projects.filter((p) => !p.optIn).map((p) => p.id);
    return on.length === usual.length && usual.every((id) => on.includes(id)) ? null : on; };
  const names = (list) => (list ? list.map((id) => (projects.find((p) => p.id === id) || { name: id }).name).join(", ") : t("allProjects"));
  function take(b) { if (b.invites) invites = b.invites; if (b.accounts) accounts = b.accounts; if (b.projects) projects = b.projects; }

  // ---- an invitation and its message
  const fmtDate = (iso, lang) => new Date(iso).toLocaleDateString(lang === "en" ? "en-GB" : "it-IT", { day: "numeric", month: "long", year: "numeric" });
  function message() {
    if (!last) return "";
    const lang = $("lang").value === "en" ? "en" : "it";
    const guide = `https://${SITE}/guida.html${lang === "en" ? "?lang=en" : ""}`;
    return I18N[lang].text({ link: last.link, code: last.code, date: fmtDate(last.expires, lang), guide });
  }
  $("lang").addEventListener("change", () => { $("rText").value = message(); });
  $("createBtn").addEventListener("click", async () => {
    $("createBtn").disabled = true; say("createMsg", t("creating"), "line-dim");
    try {
      const chosen = $("newProjects").firstChild ? ticked($("newProjects").firstChild) : null;
      if (chosen && !chosen.length) throw Object.assign(new Error(t("projectsNone")), { shown: true });
      const b = await api("invites", { token: session && session.token, action: "create", note: $("note").value, days: Number($("days").value), projects: chosen, company: $("newCompany").checked });
      if (!new RegExp(`^https://${SITE.replace(/\./g, "\\.")}/#invito=[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$`).test(b.link)) throw Object.assign(new Error(t("err_other")), { shown: true });
      last = { code: b.code, link: b.link, expires: b.expires };
      take(b);
      $("note").value = "";
      $("newProjects").innerHTML = ""; $("newCompany").checked = false;
      say("createMsg", "", "");
      render();
    } catch (e) { say("createMsg", e.shown ? e.message : t("err_other"), "line-err"); } finally { $("createBtn").disabled = false; }
  });
  async function copy(text, btn) {
    try { await navigator.clipboard.writeText(text); const was = btn.textContent; btn.textContent = t("copied"); setTimeout(() => { btn.textContent = was; }, 1500); } catch (e) { /* select by hand */ }
  }
  $("copyText").addEventListener("click", () => copy($("rText").value, $("copyText")));
  $("copyLink").addEventListener("click", () => { if (last) copy(last.link, $("copyLink")); });

  // ---- the list
  async function refresh() {
    try { take(await api("invites", { token: session && session.token, action: "list" })); say("listMsg", "", ""); }
    catch (e) { say("listMsg", e.shown ? e.message : t("err_other"), "line-err"); }
    render();
  }
  async function revoke(i) {
    if (!window.confirm(t("revokeAsk", i.note || i.id))) return;
    try { take(await api("invites", { token: session && session.token, action: "revoke", id: i.id })); say("listMsg", t("revoked"), "line-ok"); }
    catch (e) { say("listMsg", e.shown ? e.message : t("err_other"), "line-err"); }
    render();
  }
  const short = (a) => (a ? a.slice(0, 6) + "…" + a.slice(-4) : "");
  function render() {
    const on = !!(session && session.token && Date.parse(session.until) > Date.now());
    $("pSignIn").hidden = on; $("pWork").hidden = !on;
    if (!on) return;
    $("who").textContent = t("who", { op: session.operator, until: new Date(session.until).toLocaleTimeString(LANG === "en" ? "en-GB" : "it-IT", { hour: "2-digit", minute: "2-digit" }) });
    $("result").hidden = !last;
    if (last) { $("rCode").textContent = last.code; $("rLink").textContent = last.link; $("rText").value = message(); }
    if (!$("newProjects").firstChild && projects.length) $("newProjects").appendChild(boxes(null));
    renderAccounts();
    const body = $("list"); body.innerHTML = "";
    if (!invites.length) { const tr = document.createElement("tr"); const td = document.createElement("td"); td.colSpan = 6; td.className = "note"; td.textContent = t("empty"); tr.appendChild(td); body.appendChild(tr); return; }
    for (const i of invites) {
      const tr = document.createElement("tr");
      const cell = (text, cls) => { const td = document.createElement("td"); td.textContent = text; if (cls) td.className = cls; tr.appendChild(td); return td; };
      cell(i.note || "—").dataset.label = t("thNote");
      cell(t("st_" + i.state) || i.state, "st-" + i.state).dataset.label = t("thState");
      cell(`${fmtDate(i.created, LANG)} · ${fmtDate(i.expires, LANG)}`).dataset.label = t("thDates");
      const now = i.up ? accounts.find((a) => a.up === i.up) : null;
      cell(names(now ? now.projects : i.projects)).dataset.label = t("thProjects");
      const acc = cell("");
      if (i.up) { acc.dataset.label = t("thAccount"); const a = document.createElement("a"); a.href = "https://universaleverything.io/" + i.up; a.target = "_blank"; a.rel = "noopener"; a.textContent = short(i.up); acc.appendChild(a); }
      const act = cell("");
      if (i.state === "open") { const b = document.createElement("button"); b.type = "button"; b.className = "secondary small"; b.textContent = t("revoke"); b.addEventListener("click", () => revoke(i)); act.appendChild(b); }
      body.appendChild(tr);
    }
  }

  // ---- the accounts and their projects (the app's icons, the relay's operations)
  function renderAccounts() {
    const body = $("accounts"); body.innerHTML = "";
    if (!accounts.length) { const tr = document.createElement("tr"); const td = document.createElement("td"); td.colSpan = 4; td.className = "note"; td.textContent = t("noAccounts"); tr.appendChild(td); body.appendChild(tr); return; }
    for (const a of accounts) {
      const tr = document.createElement("tr");
      const cell = (label) => { const td = document.createElement("td"); if (label) td.dataset.label = t(label); tr.appendChild(td); return td; };
      cell("thAccount").appendChild(Object.assign(document.createElement("a"), { href: "https://universaleverything.io/" + a.up, target: "_blank", rel: "noopener", textContent: short(a.up) }));
      cell("thNote").textContent = a.note || "—";
      const box = boxes(a.projects), td = cell("thProjects"); td.appendChild(box);
      // A company's account: outside the projects' boxes, saved with them.
      const mark = document.createElement("div"); mark.className = "projects company";
      const l = document.createElement("label"), company = Object.assign(document.createElement("input"), { type: "checkbox", checked: a.company === true });
      l.append(company, document.createTextNode(t("company"))); mark.appendChild(l); td.appendChild(mark);
      const btn = Object.assign(document.createElement("button"), { type: "button", className: "secondary small", textContent: t("saveProjects") });
      btn.addEventListener("click", () => saveProjects(a, box, company, btn));
      cell().appendChild(btn);
      body.appendChild(tr);
    }
  }
  async function saveProjects(a, box, company, btn) {
    const chosen = ticked(box);
    if (chosen && !chosen.length) { say("accountsMsg", t("projectsNone"), "line-err"); return; }
    btn.disabled = true;
    try { take(await api("invites", { token: session && session.token, action: "projects", account: a.up, projects: chosen, company: company.checked })); say("accountsMsg", t("savedProjects"), "line-ok"); }
    catch (e) { say("accountsMsg", e.shown ? e.message : t("err_other"), "line-err"); }
    finally { btn.disabled = false; render(); }
  }

  applyI18n();
  if (session) refresh();
})();
