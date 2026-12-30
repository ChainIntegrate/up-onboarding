// The app's signing window (SignerActivity.kt), as the extension's confirm.js: the request of a project's site is
// described again from the catalog (shared/catalog.js) with the extension's words, checked on the network (the
// registry made by the project, the car is yours, the 10-car limit, a project's administrator-only requests read from
// the account), and only after "Confirm" and the fingerprint, face or PIN signed by the phone's key (native code,
// "signDigest": the key never reaches this page). The account's own changes are confirmed here too, asked by the home
// only: its deletion, a new recovery file's key, a device revoked, this phone's name, the profile. An operation goes through ChainIntegrate's relay, the service paying.
// This page has no network of its own: the service and the readings through the native side (Bridge).
"use strict";
(function () {
  const $ = (id) => document.getElementById(id);
  let LANG = /^it\b/i.test(navigator.language || "") ? "it" : "en";
  const I18N = {
    it: {
      lang: "EN", cancel: "Annulla", ok: "Conferma",
      site: "Richiesto da", account: "Account", copy: "Copia", copied: "Copiato",
      noteSign: "È una conferma: il tuo account non cambia.",
      noteCall: "L'operazione viene registrata a nome del tuo account.",
      checking: "Controllo la richiesta…", sending: "Invio in corso: può richiedere qualche secondo…",
      writingTitle: "Sto registrando la modifica nel tuo account…",
      writingText: "Ci vuole circa mezzo minuto. Non chiudere l'app.",
      done: "✅ Fatto. Torno al sito.",
      promptTitle: "Conferma con ChainIntegrate Account",
      wrongAccount: "❌ Il sito chiede un account diverso da quello di questo telefono.",
      notAllowed: "❌ Questa richiesta non è tra le operazioni previste per questo sito: non la confermare. ({r})",
      notProject: "❌ Il registro indicato non risulta creato da questo progetto: richiesta rifiutata.",
      car_limit: "❌ Hai raggiunto il limite di 10 auto del libretto gratuito.",
      car_not_yours: "❌ Quest'auto non è nel tuo libretto: richiesta rifiutata.",
      car_not_offered: "❌ Quest'auto non ti è stata offerta: richiesta rifiutata.",
      adminOnly: "❌ Le richieste di {p} si confermano solo da un dispositivo amministratore del tuo account. Questo telefono ha un accesso.",
      network_unreadable: "❌ Non riesco a leggere la rete per controllare la richiesta. Riprova tra poco.",
      closeTitle: "Eliminare il tuo account?", closeSite: "Lo hai chiesto tu, da questa app",
      closeLines: ["Questo telefono, il file di recupero e ogni altro dispositivo non potranno più usare l'account. Non si torna indietro: nessuno potrà riaprirlo, nemmeno ChainIntegrate.",
        "Il nome, la descrizione e l'immagine del profilo vengono tolti.", "Quello che hai già registrato nei servizi resta nei loro registri pubblici."],
      closeOk: "Elimina l'account", closePrompt: "Elimina per sempre il tuo account ChainIntegrate.",
      renewTitle: "Collegare il nuovo file di recupero?", fileName: "File di recupero", renewPrompt: "Collega il nuovo file di recupero al tuo account.", renewed: "✅ File collegato.",
      renewLines: ["Con il file che hai appena salvato e la sua password si potrà rientrare nel tuo account da un telefono nuovo, con tutti i permessi.", "Conferma solo se il file lo hai appena salvato tu, da questa app."],
      closingTitle: "Sto eliminando il tuo account…", closed: "✅ Account eliminato.",
      own_done: "✅ Fatto.", noName: "Senza nome", roleAdmin: "amministratore", roleAccess: "accesso",
      removeDevice_title: "Revocare questo dispositivo?", removeDevice_ok: "Revoca", removeDevice_prompt: "Revoca {n} dal tuo account.",
      removeDevice_line: "Dispositivo: {n} ({r})", removeDevice_line2: "Non potrà più usare il tuo account. Per usarlo di nuovo dovrai autorizzarlo da capo.",
      removeDevice_last: "Dopo, l'unico amministratore del tuo account sarà questo telefono: se lo perdi, nessuno può restituirti l'account.",
      setName_title: "Cambiare il nome di questo telefono?", setName_prompt: "Il nuovo nome di questo telefono è {n}.", setName_line: "Nuovo nome: {n}", publicLine: "È pubblico: chiunque può vederlo.",
      setProfile_title: "Aggiornare il tuo profilo?", setProfile_name: "Nome: {n}", setProfile_desc: "Descrizione: {n}", setProfile_noDesc: "Nessuna descrizione",
      setProfile_pic: "Nuova immagine:", setProfile_keep: "L'immagine resta quella di adesso.", setProfile_two: "Ti chiediamo l'impronta due volte: per preparare il profilo e per registrarlo.",
      setProfile_prompt1: "1 di 2: prepara il nuovo profilo.", setProfile_prompt2: "2 di 2: registra il nuovo profilo.",
      gone: "❌ Questo dispositivo non è più nel tuo account.", err_rate_limited: "troppe richieste, riprova tra un minuto", err_unavailable: "il servizio non è disponibile, riprova tra qualche minuto", err_bad_request: "alcuni dati non vanno bene",
      err_not_allowed: "la richiesta è stata rifiutata",
      cancelled: "Conferma annullata.", failed: "❌ Non è andata a buon fine: {e}",
      err_network: "ChainIntegrate non è raggiungibile.", err_refused: "l'operazione è stata rifiutata", err_daily_limit: "troppe operazioni oggi, riprova domani",
      err_no_lock: "il telefono non ha un blocco schermo", err_invalidated: "Android ha disattivato la chiave di questo telefono", err_keystore: "il telefono non ha potuto usare la chiave",
    },
    en: {
      lang: "IT", cancel: "Cancel", ok: "Confirm",
      site: "Asked by", account: "Account", copy: "Copy", copied: "Copied",
      noteSign: "It is a confirmation: your account does not change.",
      noteCall: "The operation is recorded in your account's name.",
      checking: "Checking the request…", sending: "Sending: it may take a few seconds…",
      writingTitle: "Recording the change into your account…",
      writingText: "It takes about half a minute. Do not close the app.",
      done: "✅ Done. Back to the site.",
      promptTitle: "Confirm with ChainIntegrate Account",
      wrongAccount: "❌ The site asks for an account other than this phone's.",
      notAllowed: "❌ This request is not among the operations foreseen for this site: do not confirm it. ({r})",
      notProject: "❌ The registry given was not created by this project: request refused.",
      car_limit: "❌ You reached the free logbook's limit of 10 cars.",
      car_not_yours: "❌ This car is not in your logbook: request refused.",
      car_not_offered: "❌ This car was not offered to you: request refused.",
      adminOnly: "❌ {p}'s requests are confirmed only from an administrator device of your account. This phone has an access.",
      network_unreadable: "❌ The network cannot be read to check the request. Try again shortly.",
      closeTitle: "Delete your account?", closeSite: "Asked by you, from this app",
      closeLines: ["This phone, the recovery file and every other device will no longer be able to use the account. There is no way back: nobody can open it again, not even ChainIntegrate.",
        "The profile's name, description and picture are removed.", "What you already recorded in the services stays in their public registries."],
      closeOk: "Delete the account", closePrompt: "Delete your ChainIntegrate account for ever.",
      renewTitle: "Link the new recovery file?", fileName: "Recovery file", renewPrompt: "Link the new recovery file to your account.", renewed: "✅ File linked.",
      renewLines: ["With the file you just saved and its password one can get back into your account from a new phone, with every permission.", "Confirm only if you have just saved the file yourself, from this app."],
      closingTitle: "Deleting your account…", closed: "✅ Account deleted.",
      own_done: "✅ Done.", noName: "No name", roleAdmin: "administrator", roleAccess: "access",
      removeDevice_title: "Revoke this device?", removeDevice_ok: "Revoke", removeDevice_prompt: "Revoke {n} from your account.",
      removeDevice_line: "Device: {n} ({r})", removeDevice_line2: "It will no longer be able to use your account. To use it again you will have to authorize it from the start.",
      removeDevice_last: "Afterwards this phone will be your account's only administrator: if you lose it, nobody can give you the account back.",
      setName_title: "Change this phone's name?", setName_prompt: "This phone's new name is {n}.", setName_line: "New name: {n}", publicLine: "It is public: anyone can see it.",
      setProfile_title: "Update your profile?", setProfile_name: "Name: {n}", setProfile_desc: "Description: {n}", setProfile_noDesc: "No description",
      setProfile_pic: "New picture:", setProfile_keep: "The picture stays as it is.", setProfile_two: "We ask for your fingerprint twice: to prepare the profile and to record it.",
      setProfile_prompt1: "1 of 2: prepare the new profile.", setProfile_prompt2: "2 of 2: record the new profile.",
      gone: "❌ This device is no longer on your account.", err_rate_limited: "too many requests, try again in a minute", err_unavailable: "the service is not available, try again in a few minutes", err_bad_request: "some details are not right",
      err_not_allowed: "the request was refused",
      cancelled: "Confirmation cancelled.", failed: "❌ It did not work: {e}",
      err_network: "ChainIntegrate cannot be reached.", err_refused: "the operation was refused", err_daily_limit: "too many operations today, try again tomorrow",
      err_no_lock: "the phone has no screen lock", err_invalidated: "Android disabled this phone's key", err_keystore: "the phone could not use the key",
    },
  };
  const t = (k, v = {}) => String(I18N[LANG][k] || k).replace(/\{(\w+)\}/g, (_, x) => (x in v ? v[x] : ""));
  const say = (text, cls) => { $("msg").textContent = text; $("msg").className = "msg " + (cls || ""); };

  let req = null, said = null, phone = null, answered = false, card = null;

  async function answer(payload) {
    if (answered) return;
    answered = true;
    await App.call("answer", payload);
  }
  const close = () => App.call("close");
  const cancel = async () => { await answer({ error: { code: 4001, message: "The request was cancelled." } }); close(); };

  // The network as ethers needs it for the catalog's checks: readings through the native side (the service's
  // /api/rpc, LUKSO's public node when it does not answer). A refused call is CALL_EXCEPTION, as ethers' own.
  const network = {
    async call(tx) {
      const r = await App.call("rpc", { method: "eth_call", params: [{ to: tx.to, data: tx.data }, "latest"] });
      if (r && r.error) throw Object.assign(new Error(r.error.message || "call"), { code: "CALL_EXCEPTION", data: r.error.data });
      return r.result;
    },
  };

  // The account's deletion, asked by the home of this app (MainActivity "closeAccount"; a site cannot): the relay's
  // closeAccount built from the account's keys as they are now.
  const closing = () => !!req && req.internal === "closeAccount";
  async function closePayload() {
    const p = await service("/api/profile/read", { account: req.account, signer: phone });
    if (p.role !== "admin" || !Array.isArray(p.keys)) throw Object.assign(new Error(t("err_not_allowed")), { shown: true });
    return UPRelay.closeAccount({ list: p.keys });
  }

  // A new recovery file's key, asked by the home (MainActivity "addRecovery"): one more administrator of the account.
  const renewing = () => !!req && req.internal === "addRecovery";
  async function recoveryPayload() {
    const p = await service("/api/profile/read", { account: req.account, signer: phone });
    if (p.role !== "admin" || !Array.isArray(p.keys)) throw Object.assign(new Error(t("err_not_allowed")), { shown: true });
    return UPRelay.addDevice({ length: p.keys.length, address: req.address, role: "admin", name: t("fileName"), chainId: req.chainId });
  }

  // The account's other changes asked by the home (MainActivity). Each: `read` what it needs, or a refusal's text;
  // `lines` what it says; `send` the change, after "Confirm".
  let own = null, about = null;
  const refusedNow = () => Object.assign(new Error(t("err_not_allowed")), { shown: true });
  const readAccount = async () => {
    const p = await service("/api/profile/read", { account: req.account, signer: phone });
    if (!Array.isArray(p.keys) || !Array.isArray(p.devices)) throw Object.assign(new Error(t("err_unavailable")), { shown: true });
    return p;
  };
  const promptOf = (text) => ({ title: t(req.internal + "_title"), text });
  const OWN = {
    // A device revoked: named as the account names it now, not as the home does.
    removeDevice: {
      async read() {
        const p = await readAccount(), d = p.devices.find((x) => ethers.getAddress(x.address) === ethers.getAddress(req.address));
        if (p.role !== "admin" || ethers.getAddress(req.address) === phone) return t("notAllowed", { r: "device" });
        if (!d) return t("gone");
        about = { name: d.name, role: d.role, last: p.devices.filter((x) => x.role === "admin" && x !== d).length === 1 };
      },
      lines: () => [[t("removeDevice_line", { n: about.name || t("noName"), r: t(about.role === "admin" ? "roleAdmin" : "roleAccess") }), true], [t("removeDevice_line2")], ...(about.last ? [[t("removeDevice_last"), true]] : [])],
      async send() {
        const p = await readAccount();
        if (p.role !== "admin") throw refusedNow();
        return relaySend(UPRelay.removeDevice({ list: p.keys, address: req.address }), promptOf(t("removeDevice_prompt", { n: about.name || t("noName") })));
      },
    },
    setName: {
      async read() { if (!req.name || UPRequest.oneLine(req.name, 64) !== req.name) return t("notAllowed", { r: "name" }); },
      lines: () => [[t("setName_line", { n: req.name })], [t("publicLine")]],
      send: () => relaySend(UPRelay.setName(phone, req.name), promptOf(t("setName_prompt", { n: req.name }))),
    },
    // The profile: the service stores it (asked by this phone's key), then the key writes its value on the account.
    setProfile: {
      async read() {
        const e = await App.store.get("profileEdit");
        const r = UPRequest.profileUpdate({ account: req.account, profile: { name: e && e.name, description: e && e.description, tags: [], links: [] }, images: { avatar: (e && e.picture) || null, cover: null }, keepPicture: !(e && e.picture) });
        if (!e || r.errors.length) return t("notAllowed", { r: "profile" });
        about = { ...r.update.profile, picture: r.update.images.avatar };
      },
      lines: () => [[t("setProfile_name", { n: about.name })], [about.description ? t("setProfile_desc", { n: about.description }) : t("setProfile_noDesc")], [t("publicLine")], [t("setProfile_two")], [t(about.picture ? "setProfile_pic" : "setProfile_keep")]],
      async send() {
        // Stored already, and only the second fingerprint missing: not stored again.
        if (!about.value) {
          const n = await service("/api/relay/nonce", { account: req.account, signer: phone });
          const { update } = UPRequest.profileUpdate({ account: req.account, profile: { name: about.name, description: about.description, tags: [], links: [] }, images: { avatar: about.picture, cover: null }, keepPicture: !about.picture,
            at: Number.isInteger(n.time) && n.time > 0 ? n.time : Math.floor(Date.now() / 1000) });
          const signature = await App.call("signDigest", { digest: ethers.hashMessage(UPRequest.updateMessage(update)), ...promptOf(t("setProfile_prompt1")) });
          $("writing").hidden = false;
          try { about.value = (await service("/api/profile", { update, signature })).value; } finally { $("writing").hidden = true; }
        }
        return relaySend(UPRelay.setProfile(about.value), promptOf(t("setProfile_prompt2")));
      },
    },
  };

  // What the request is, from the catalog: { title, lines, kind, digest, needs, call }.
  function describe(current) {
    const project = UPCatalog.projectForOrigin(req.origin);
    if (!project || project.id !== req.project) return { error: "site" };
    const ctx = { origin: req.origin, account: req.account, chainId: req.chainId };
    const p = req.params || [];
    const same = (a) => typeof a === "string" && ethers.isAddress(a) && ethers.getAddress(a) === req.account;
    if (req.method === "personal_sign") {
      if (!same(p[1])) return { error: "other_account" };
      let text;
      try { text = ethers.isHexString(p[0]) ? ethers.toUtf8String(p[0]) : String(p[0]); } catch (e) { return { error: "not_text" }; }
      return { ...UPCatalog.message(project, text, ctx), projectName: project.name };
    }
    if (req.method === "eth_signTypedData_v4") {
      if (!same(p[0])) return { error: "other_account" };
      let typed = p[1];
      try { if (typeof typed === "string") typed = JSON.parse(typed); } catch (e) { return { error: "typed" }; }
      return { ...UPCatalog.typedData(project, typed, { ...ctx, current }), projectName: project.name };
    }
    if (req.method === "eth_sendTransaction") {
      const tx = p[0] || {};
      if (!same(tx.from)) return { error: "other_account" };
      const data = tx.data !== undefined ? tx.data : tx.input;
      let value;
      try { value = BigInt(tx.value || 0); } catch (e) { return { error: "value" }; }
      const r = UPCatalog.call({ chainId: req.chainId, to: tx.to, data, value, account: req.account }, project);
      return r.ok ? { ...r, call: { to: ethers.getAddress(tx.to), data }, projectName: project.name } : r;
    }
    return { error: "method" };
  }

  function render() {
    document.documentElement.lang = LANG;
    $("langToggle").textContent = t("lang");
    $("cancel").textContent = t("cancel");
    $("ok").textContent = t("ok");
    if (!req) return;
    UPCard.render($("acct"), card || { address: ethers.getAddress(req.account), name: "" }, { copy: t("copy"), copied: t("copied"), account: t("account") });
    if (closing()) {
      $("site").textContent = t("closeSite"); $("title").textContent = t("closeTitle"); $("ok").textContent = t("closeOk"); $("note").textContent = "";
      $("writingTitle").textContent = t("closingTitle"); $("writingText").textContent = t("writingText");
      $("what").textContent = "";
      I18N[LANG].closeLines.forEach((l, i) => $("what").appendChild(Object.assign(document.createElement("li"), { textContent: l, className: i ? "" : "sensitive" })));
      return;
    }
    if (renewing()) {
      $("site").textContent = t("closeSite"); $("title").textContent = t("renewTitle"); $("note").textContent = "";
      $("writingTitle").textContent = t("writingTitle"); $("writingText").textContent = t("writingText");
      $("what").textContent = "";
      for (const l of I18N[LANG].renewLines) $("what").appendChild(Object.assign(document.createElement("li"), { textContent: l }));
      return;
    }
    if (req.internal) {
      if (!own || !said) return;
      $("site").textContent = t("closeSite"); $("title").textContent = t(req.internal + "_title"); $("note").textContent = "";
      if (I18N[LANG][req.internal + "_ok"]) $("ok").textContent = t(req.internal + "_ok");
      $("writingTitle").textContent = t("writingTitle"); $("writingText").textContent = t("writingText");
      $("what").textContent = "";
      for (const [l, sensitive] of own.lines()) $("what").appendChild(Object.assign(document.createElement("li"), { textContent: l, className: sensitive ? "sensitive" : "" }));
      $("newPic").hidden = !(about && about.picture); if (about && about.picture) $("newPic").src = about.picture.dataUrl;
      return;
    }
    $("site").textContent = `${t("site")} ${new URL(req.origin).host}`;
    $("writingTitle").textContent = t("writingTitle"); $("writingText").textContent = t("writingText");
    if (!said || !said.ok) return;
    $("title").textContent = said.title[LANG];
    const ul = $("what"); ul.innerHTML = "";
    for (const l of said.lines) ul.appendChild(Object.assign(document.createElement("li"), { textContent: l[LANG], className: l.sensitive ? "sensitive" : "" }));
    $("note").textContent = said.note ? said.note[LANG] : said.kind === "call" ? t("noteCall") : t("noteSign");
  }
  $("langToggle").addEventListener("click", () => { LANG = LANG === "it" ? "en" : "it"; render(); });

  const service = async (path, body) => {
    let r;
    try { r = await App.post(path, body); } catch (e) { throw Object.assign(new Error(t("err_network")), { shown: true }); }
    if (r.status !== 200) throw Object.assign(new Error(I18N[LANG]["err_" + (r.body && r.body.error)] || (r.body && (r.body.reason || r.body.error)) || String(r.status)), { shown: true });
    return r.body;
  };
  // The card's reading through the native side; any failure is "no card".
  const cardPost = async (path, body) => {
    const r = await App.post(path, body);
    if (r.status !== 200) throw new Error(String(r.status));
    return r.body;
  };
  // The operation through ChainIntegrate's relay: the nonce from the service, the LSP25 digest signed by the phone's key.
  async function relaySend(payload, prompt) {
    const n = await service("/api/relay/nonce", { account: req.account, signer: phone });
    if (Number(n.chainId) !== Number(req.chainId)) throw Object.assign(new Error(t("err_refused")), { shown: true });
    const base = Number.isInteger(n.time) && n.time > 0 ? n.time : Math.floor(Date.now() / 1000);
    const validity = UPRelay.validity(0, base + 600);
    const digest = UPRelay.digest({ chainId: n.chainId, keyManager: n.keyManager, nonce: BigInt(n.nonce), validity, payload });
    const signature = await App.call("signDigest", { digest, ...prompt });
    $("writing").hidden = false;
    try { return await service("/api/relay", { account: req.account, nonce: n.nonce, validity: validity.toString(), payload, signature }); }
    finally { $("writing").hidden = true; }
  }

  $("ok").addEventListener("click", async () => {
    if (!said || !said.ok || answered) return;
    $("ok").disabled = true; $("cancel").disabled = true;
    try {
      if (said.needs && said.needs.length) {
        say(t("checking"), "dim");
        let met;
        try { met = await UPCatalog.checkNeeds(network, said.needs); } catch (e) { met = { ok: false, reason: "network_unreadable" }; }
        if (!met.ok) {
          say(t(I18N[LANG][met.reason] ? met.reason : "notProject"), "err");
          if (met.reason !== "network_unreadable") { await answer({ error: { code: 4100, message: "Not allowed by ChainIntegrate Account (" + met.reason + ")." } }); }
          else $("ok").disabled = false;
          return;
        }
      }
      // The fingerprint prompt says what is confirmed (the request's first line).
      const prompt = own ? null : closing() ? { title: t("closeTitle"), text: t("closePrompt") } : renewing() ? { title: t("renewTitle"), text: t("renewPrompt") } : { title: t("promptTitle"), text: `${said.projectName}: ${said.lines[0] ? said.lines[0][LANG] : said.title[LANG]}` };
      let result;
      if (own) { say(t("checking"), "dim"); result = (await own.send()).tx; }
      else if (closing()) { say(t("checking"), "dim"); result = (await relaySend(await closePayload(), prompt)).tx; }
      else if (renewing()) { say(t("checking"), "dim"); result = (await relaySend(await recoveryPayload(), prompt)).tx; }
      else if (said.kind === "call") { say(t("sending"), "dim"); result = (await relaySend(UPRelay.projectCall(said.call.to, said.call.data), prompt)).tx; }
      else result = await App.call("signDigest", { digest: said.digest, ...prompt });
      await answer({ result });
      say(t(own ? "own_done" : closing() ? "closed" : renewing() ? "renewed" : "done"), "ok");
      setTimeout(close, 900);
    } catch (e) {
      if (e && e.code === "cancelled") { say(t("cancelled")); $("ok").disabled = false; }
      else {
        const why = e && e.shown ? e.message : e && e.code && I18N[LANG]["err_" + e.code] ? t("err_" + e.code) : String(e && e.message || e).slice(0, 120);
        say(t("failed", { e: why }), "err");
        await answer({ error: { code: -32603, message: "The operation did not complete." } });
      }
    } finally { $("cancel").disabled = false; }
  });
  $("cancel").addEventListener("click", cancel);

  function refuse(text, reason) {
    render(); $("box").classList.add("warn"); $("title").textContent = text; $("ok").hidden = true; $("cancel").textContent = t("cancel");
    return answer({ error: { code: 4100, message: `Not allowed by ChainIntegrate Account (${reason}).` } });
  }

  (async () => {
    render();
    req = await App.call("request");
    const st = await App.call("status");
    phone = st && st.address ? ethers.getAddress(st.address) : null;
    const acc = await App.store.get("account");
    if (!req || !req.account || !phone || !acc || !acc.up || ethers.getAddress(acc.up) !== ethers.getAddress(req.account)) {
      if (req && req.account) return refuse(t("wrongAccount"), "other_account");
      return cancel();
    }
    req.account = ethers.getAddress(req.account);
    // The account's card: the last one kept at once, read again in the background; nothing here waits for it.
    const kept = await App.store.get("card");
    card = kept && kept.address === req.account ? kept : { address: req.account, name: "" };
    render();
    UPCard.refresh(cardPost, req.account, kept).then(async (c) => {
      if (!c) return;
      card = c; render();
      try { await App.store.set("card", c); } catch (e) { /* shown anyway */ }
    });
    if (closing()) {
      if (req.lang === "it" || req.lang === "en") LANG = req.lang;
      said = { ok: true }; render(); $("ok").classList.add("danger"); $("ok").hidden = false;
      return;
    }
    if (renewing()) {
      if (req.lang === "it" || req.lang === "en") LANG = req.lang;
      if (!ethers.isAddress(req.address)) return refuse(t("notAllowed", { r: "address" }), "address");
      said = { ok: true }; render(); $("ok").hidden = false;
      return;
    }
    if (req.internal) {
      if (req.lang === "it" || req.lang === "en") LANG = req.lang;
      if (!Object.prototype.hasOwnProperty.call(OWN, req.internal)) return refuse(t("notAllowed", { r: "request" }), "request");
      let no;
      try { no = await OWN[req.internal].read(); } catch (e) { no = t("failed", { e: e && e.shown ? e.message : t("err_network") }); }
      if (no) return refuse(no, "refused");
      own = OWN[req.internal]; said = { ok: true }; render();
      if (req.internal === "removeDevice") $("ok").classList.add("danger");
      $("ok").hidden = false;
      return;
    }
    said = describe();
    // A request described from the registry's current values (GasTrace's SetData): read them, describe it again.
    if (said.ok && said.reads && said.reads.length) {
      try { said = describe(await UPCatalog.readCurrent(network, said.reads)); } catch (e) { said = { ok: false, error: "network_unreadable" }; }
    }
    // A project whose requests only an administrator device may confirm: this phone's permissions read from the account.
    if (said.ok && said.signer === "admin") {
      try {
        const perms = await new ethers.Contract(req.account, ["function getData(bytes32) view returns (bytes)"], network).getData(UPRelay.permKey(phone));
        if (!perms || perms === "0x" || (BigInt(perms) & 0x4n) === 0n) said = { ok: false, error: "admin_only", projectName: said.projectName };
      } catch (e) { said = { ok: false, error: "network_unreadable" }; }
    }
    if (said.error === "admin_only") return refuse(t("adminOnly", { p: said.projectName }), "admin_only");
    if (said.error === "network_unreadable") { render(); $("title").textContent = t("network_unreadable"); $("ok").hidden = true; return answer({ error: { code: -32603, message: "The network cannot be read now." } }); }
    if (!said.ok) return refuse(t("notAllowed", { r: said.error }), said.error);
    render();
    $("ok").hidden = false;
  })();
})();
