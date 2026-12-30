// An account made, recovered and deleted on the phone (docs/mobile-onboarding.md): the Android app's screens in
// Chromium, with the native side (MainActivity.kt) and the account service answered here. The service's own side, on a
// local chain, is in test/creator.js.
//   SHOTS=<folder>   the screens as pictures
"use strict";
const path = require("path");
const fs = require("fs");
const { chromium, devices } = require("playwright");
const { ethers } = require("ethers");
const UPRequest = require("../shared/request.js");
const UPRelay = require("../shared/relay.js");
const K = require("../shared/keystore.js");

const WWW = path.join(__dirname, "..", "android", "app", "src", "main", "assets", "www");
const ORIGIN = "https://appassets.androidplatform.net";
const PNG = "data:image/png;base64," + fs.readFileSync(path.join(__dirname, "..", "web", "icon-192.png")).toString("base64");
const UP = ethers.Wallet.createRandom().address, KM = ethers.Wallet.createRandom().address, URD = "0x7870C5B8BC9572A8001C3f96f7ff59961B23500D";
const PASSWORD = "il gatto dorme sul divano rosso", CODE = "7K3M-9QXT-2B4C";
let failures = 0;
const check = (ok, label) => { console.log(`${ok ? "ok  " : "FAIL"} ${label}`); if (!ok) failures++; };

(async () => {
  const browser = await chromium.launch();
  // The service: one account, its keys, one invitation.
  const world = { created: null, keys: [], nonce: new Map(), requests: [], relays: [], updates: [], company: false, createAnswer: null, saved: null, saveAs: null };
  const lookup = (a) => (world.keys.some((k) => k.address === ethers.getAddress(a)) ? UP : null);
  function answer(p, body) {
    if (p === "/api/create") {
      world.requests.push(body);
      if (world.createAnswer) { const a = world.createAnswer; world.createAnswer = null; if (a !== "lost") return a; }
      const { request, errors } = UPRequest.parse(body.request);
      if (errors.length || !request.controllers.some((c) => c.role === "admin" && c.address === ethers.verifyMessage(UPRequest.signingMessage(request), body.signature))) return [400, { error: "bad_signature" }];
      world.created = request; world.keys = request.controllers.map((c) => ({ address: c.address, name: c.name, role: "admin" }));
      return [200, { up: UP, network: "lukso", tx: "0x" + "ab".repeat(32) }];
    }
    if (p === "/api/lookup") { const up = lookup(body.address); return up ? [200, { up, network: "lukso" }] : [404, { error: "not_found" }]; }
    if (p === "/api/profile/read") {
      if (!world.keys.length) return [403, { error: "unknown_account" }];
      if (body.card) { const pic = world.created.images.avatar; return [200, { account: UP, readable: true, name: world.created.profile.name, picture: pic ? "ipfs://" + ethers.id(pic.dataUrl).slice(2) : null, pictureData: pic ? pic.dataUrl : null }]; }
      const me = world.keys.find((k) => k.address === ethers.getAddress(body.signer));
      return [200, { account: UP, name: world.unread ? "" : world.created.profile.name, description: world.created.profile.description, company: world.company, role: me ? me.role : null, keys: [URD, ...world.keys.map((k) => k.address)], devices: world.keys, projects: ["cartrace"] }];
    }
    if (p === "/api/profile") {
      const { update, errors } = UPRequest.profileUpdate(body.update);
      const me = world.keys.find((k) => k.address === ethers.verifyMessage(UPRequest.updateMessage(update), body.signature));
      if (errors.length || !me || me.role !== "admin" || Math.abs(Date.now() / 1000 - update.at) > 3600) return [400, { error: "bad_request" }];
      world.updates.push(update);
      const cid = "b" + ethers.id(JSON.stringify(update)).slice(2);
      return [200, { value: ethers.concat(["0x00006f357c6a0020", ethers.id(cid), ethers.toUtf8Bytes("ipfs://" + cid)]), url: "ipfs://" + cid }];
    }
    if (p === "/api/relay/nonce") return [200, { account: UP, keyManager: KM, chainId: 42, nonce: String(world.nonce.get(ethers.getAddress(body.signer)) || 0), time: Math.floor(Date.now() / 1000) }];
    if (p === "/api/relay") {
      const signer = ethers.recoverAddress(UPRelay.digest({ chainId: 42, keyManager: KM, nonce: BigInt(body.nonce), validity: BigInt(body.validity), payload: body.payload }), body.signature);
      const c = UPRelay.check(body.payload, { signer, chainId: 42, account: UP });
      if (!c.ok || !lookup(signer) || BigInt(body.nonce) !== BigInt(world.nonce.get(signer) || 0)) return [400, { error: "not_allowed", reason: c.error }];
      const i = c.items[0]; world.relays.push([signer, i]); world.nonce.set(signer, (world.nonce.get(signer) || 0) + 1);
      if (i.op === "addDevice") world.keys.push({ address: i.address, name: i.name, role: i.role });
      if (i.op === "removeDevice") world.keys = world.keys.filter((k) => k.address !== i.address);
      if (i.op === "closeAccount") world.keys = [];
      if (i.op === "deviceName") world.keys.find((k) => k.address === signer).name = i.name;
      if (i.op === "profile") { const u = world.updates.at(-1); world.created = { ...world.created, profile: u.profile, images: u.keepPicture ? world.created.images : u.images }; }
      return [200, { tx: "0x" + "cd".repeat(32) }];
    }
    return [404, { error: "not_found" }];
  }

  const errors = [];
  // A phone: its own key and store. `page` reopened with phone.open().
  async function makePhone() {
    const { defaultBrowserType, ...pixel } = devices["Pixel 7"]; void defaultBrowserType;
    const ctx = await browser.newContext({ ...pixel, locale: "it-IT" });
    const phone = { key: null, store: {}, prompts: [], cancel: false, page: null, request: null, signed: null, calls: [] };
    await ctx.route(ORIGIN + "/assets/www/**", (r) => {
      const file = path.join(WWW, new URL(r.request().url()).pathname.replace("/assets/www/", ""));
      if (!file.startsWith(WWW) || !fs.existsSync(file)) return r.fulfill({ status: 404, body: "" });
      r.fulfill({ status: 200, contentType: { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml" }[path.extname(file)], body: fs.readFileSync(file) });
    });
    const ok = (result) => ({ ok: true, result }), no = (error) => ({ ok: false, error });
    await ctx.exposeBinding("__native", async (_s, method, a) => {
      phone.calls.push([method, a]);
      if (["create", "signCreate", "signDigest"].includes(method)) { phone.prompts.push([method, a]); if (phone.cancel) { phone.cancel = false; return no("cancelled"); } }
      switch (method) {
        case "status": return ok({ exists: !!phone.key, address: phone.key ? phone.key.address : null });
        case "create": phone.key = ethers.Wallet.createRandom(); return ok(phone.key.address);
        case "signCreate": return ok(await phone.key.signMessage("ChainIntegrate account request\n" + a.hash)); // PhoneKey.createMessage
        case "signDigest": return ok(phone.key.signingKey.sign(a.digest).serialized);
        case "info": return ok({ version: "0.3.0", store: true, model: "Pixel 7" });
        case "health": return ok({ ok: true, network: "lukso", android: null });
        case "get": return ok(phone.store[a.key] ?? null);
        case "set": if (a.value == null) delete phone.store[a.key]; else phone.store[a.key] = a.value; return ok(true);
        case "pickImage": return ok({ dataUrl: phone.pick || PNG, w: 192, h: 192 });
        case "saveFile": if (world.saveAs === "cancel") return no("cancelled"); world.saved = { name: a.name, text: a.text }; return ok(world.saveAs === "broken" ? a.text.slice(0, 40) : a.text);
        case "openFile": return ok(phone.file || world.saved.text);
        case "openUrl": phone.url = a.url; return ok(true);
        case "rpc": return ok({ result: ethers.AbiCoder.defaultAbiCoder().encode(["bytes"], [world.keys.length ? "0x01" : "0x"]) });
        case "post": { const [status, b] = answer(a.path, JSON.parse(a.body)); if (phone.dropAnswer === a.path) { phone.dropAnswer = null; return no("network"); } return ok({ status, body: JSON.stringify(b) }); }
        // the signing window, in a page of its own
        case "closeAccount": case "addRecovery": case "removeDevice": case "setName": case "setProfile": {
          phone.request = { internal: method, ...a }; phone.signed = null;
          const w = await ctx.newPage(); w.on("pageerror", (e) => errors.push("signer: " + e.message));
          await w.goto(ORIGIN + "/assets/www/signer.html"); phone.window = w;
          for (let i = 0; i < 300 && !phone.signed; i++) await new Promise((r) => setTimeout(r, 50));
          await w.close(); return phone.signed ? ok(phone.signed) : no("cancelled");
        }
        case "request": return ok(phone.request);
        case "answer": phone.signed = a; return ok(true);
        case "close": return ok(true);
        default: return no("unknown_method");
      }
    });
    await ctx.addInitScript(() => {
      const port = { onmessage: null, postMessage(json) { const m = JSON.parse(json); window.__native(m.method, m.args).then((r) => setTimeout(() => port.onmessage && port.onmessage({ data: JSON.stringify({ id: m.id, ...r }) }), 0)); } };
      window.Native = port;
    });
    phone.open = async () => {
      if (phone.page) await phone.page.close();
      const p = phone.page = await ctx.newPage();
      p.on("pageerror", (e) => errors.push(e.message)); p.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
      p.setDefaultTimeout(15000);
      await p.goto(ORIGIN + "/assets/www/index.html"); await p.waitForSelector("main > section:not([hidden]):not(#sLoading)");
    };
    phone.at = (id) => phone.page.waitForSelector(`#${id}:not([hidden])`);
    phone.says = (re) => phone.page.waitForFunction((s) => new RegExp(s).test(document.querySelector("#msg").textContent), re.source);
    phone.back = () => phone.page.evaluate(() => window.appBack());
    phone.shot = async (name) => { if (!process.env.SHOTS) return; await phone.page.evaluate(() => { const m = document.querySelector("#msg"); if (/^❌/.test(m.textContent)) m.textContent = ""; }); await phone.page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true }); };
    await phone.open();
    return phone;
  }

  // The signing window opened by a phone, ready to be answered.
  const windowOf = (ph) => async () => { for (let i = 0; i < 200 && (!ph.window || ph.window.isClosed()); i++) await new Promise((r) => setTimeout(r, 50)); await ph.window.waitForSelector("#ok:not([hidden])"); return ph.window; };

  // ---- a new account
  const a = await makePhone(); let p = a.page;
  await a.shot("1-inizio");
  a.cancel = true; await p.click("#newBtn"); await a.says(/annullata/);
  check(!a.key && await p.isVisible("#sStart"), "a cancelled fingerprint makes no key");
  await p.click("#newBtn"); await a.at("sNew");
  check((await p.inputValue("#nPhone")) === "Telefono Pixel 7", "the phone's name is proposed from its model");
  await p.click("#newNext"); await a.says(/codice di invito/);
  await p.fill("#nInvite", CODE.toLowerCase()); await p.fill("#nName", "Maria Verdi"); await p.click("#newNext"); await a.says(/Solo lettere minuscole/);
  await p.fill("#nName", "maria-verdi"); await p.click("#picBtn"); await p.waitForSelector("#nPic:not([hidden])");
  await a.shot("2-profilo");
  await p.click("#newNext"); await a.at("sFile");
  await p.fill("#fPw", "corta"); await p.click("#fileSave"); await a.says(/almeno 20 caratteri/);
  check((await p.$$('input[type="password"]')).length === (await p.$$(".pwbox > button.eye")).length, "an eye in every password box");
  await p.click("#fPw ~ .eye"); check((await p.getAttribute("#fPw", "type")) === "text" && (await p.getAttribute("#fPw2", "type")) === "password" && /Nascondi/.test(await p.getAttribute("#fPw ~ .eye", "aria-label")), "the eye shows its own box's password");
  await p.click("#fPw ~ .eye"); check((await p.getAttribute("#fPw", "type")) === "password", "and hides it again");
  await p.fill("#fPw", PASSWORD); await p.fill("#fPw2", PASSWORD + "!"); await p.click("#fileSave"); await a.says(/non sono uguali/);
  await p.fill("#fPw2", PASSWORD); await a.shot("3-file");
  world.saveAs = "cancel"; await p.click("#fileSave"); await a.says(/annullata/);
  world.saveAs = "broken"; await p.click("#fileSave"); await a.says(/non si rilegge/);
  check(!JSON.parse(a.store.draft).recovery && await p.isVisible("#sFile"), "a file not saved, or that does not read back, does not go on");
  world.saveAs = null; await p.click("#fileSave"); await a.at("sTerms");
  const info = K.readBackupInfo(JSON.parse(world.saved.text)), rec = JSON.parse(a.store.draft).recovery.address;
  const recKey = ethers.hexlify(await K.open(info.record, { password: PASSWORD }));
  check(info.purpose === "recovery" && info.record.address === rec && /^ChainIntegrate-recupero-maria-verdi-\d{4}-\d\d-\d\d-ore-\d\d-\d\d\.json$/.test(world.saved.name), "the recovery file is the extension's recovery stick's format, named after the profile");
  const everything = JSON.stringify([a.store, a.calls]);
  check(!everything.includes(recKey.slice(2)) && !everything.includes(PASSWORD) && !world.saved.text.includes(recKey.slice(2)), "neither the recovery key nor its password leaves the page: not to the app, the store or the service");
  check((await p.inputValue("#fPw")) === "", "the password's fields are emptied");
  await p.click("#makeBtn"); await a.says(/accetta i termini/);
  await p.check("#termsAck"); await a.shot("4-termini");
  // the app closed here: it goes on from what was done, without the password
  await a.open(); p = a.page; await a.at("sStart"); await p.click("#newBtn"); await a.at("sNew");
  check((await p.inputValue("#nName")) === "maria-verdi", "the app closed and opened again: the profile is still written");
  await p.click("#picBtn"); await p.waitForSelector("#nPic:not([hidden])");
  await p.click("#newNext"); await a.at("sTerms"); await p.check("#termsAck");
  // a refused code: back to the first screen, the file stays valid
  world.createAnswer = [410, { error: "invite_expired" }];
  await p.click("#makeBtn"); await a.at("sNew"); await a.says(/scaduto/);
  check(world.requests.length === 1 && JSON.parse(a.store.draft).recovery.address === rec, "an expired code: said, and the recovery file need not be made again");
  await p.click("#newNext"); await a.at("sTerms");
  // created, but the answer is lost: the account is found by the phone's key
  a.dropAnswer = "/api/create";
  await p.click("#makeBtn"); await a.at("sMain"); await a.says(/account è pronto/);
  const q = world.requests.at(-1);
  check(a.prompts.at(-1)[0] === "signCreate" && a.prompts.at(-1)[1].name === "maria-verdi", "the request is signed by the phone's key after a prompt naming the account");
  check(q.invite.toUpperCase() === CODE && world.created.controllers.length === 2 && world.created.controllers.every((c) => c.role === "admin") && world.created.controllers[0].address === a.key.address && world.created.controllers[1].address === rec
    && world.created.terms === UPRequest.TERMS && !!world.created.images.avatar, "the account: the phone and the recovery key as administrators, the picture, the terms accepted");
  check(JSON.parse(a.store.account).up === UP && !a.store.draft && !a.store.creating, "the answer lost on the way: the account is found all the same");
  await p.waitForSelector("#notice:not([hidden])");
  check(/solo su questo telefono/.test(await p.textContent("#noticeText")), "the home says the account is only on this phone");
  await a.shot("5-home");
  // the recovery file checked again
  await p.click("#noticeGo"); await a.at("sAccount");
  await p.fill("#cPw", "una password sbagliata qualsiasi"); await p.click("#recCheck"); await a.says(/non apre questo file/);
  await p.fill("#cPw", PASSWORD); await p.click("#recCheck"); await a.says(/chiave del tuo account/);
  check(true, "the recovery file can be checked again from the account's page"); await a.shot("6-account");
  check(!/\b(blockchain|cripto\w*|crypto\w*|wallet|token\w*|gas|lyx|ethereum|transazion[ei])\b/i.test((await p.textContent("main")).replace(/GasTrace/g, "")), "no crypto word on the app's screens");

  // ---- the phone lost: a new one, with the file
  const b = await makePhone(); p = b.page;
  await p.click("#createBtn"); await b.at("sPair"); await b.shot("7-ho-gia-un-account");
  await p.click("#recBtn"); await b.at("sRecover");
  b.file = JSON.stringify({ kind: "altro" }); await p.fill("#rPw", PASSWORD); await p.click("#recOpen"); await b.says(/non è un file di recupero/);
  const copy = K.backupFile(info.record, { name: "copia" }); b.file = JSON.stringify(copy); await p.click("#recOpen"); await b.says(/non è un file di recupero/);
  b.file = null; await p.fill("#rPw", "sbagliata"); await p.click("#recOpen"); await b.says(/non apre questo file/);
  await p.fill("#rPw", PASSWORD); await b.shot("8-recupero"); await p.click("#recOpen"); await b.at("sLost");
  const lost = await p.textContent("#lostList");
  check(/Telefono Pixel 7/.test(lost) && !/File di recupero/.test(lost) && /maria-verdi/.test(await p.textContent("#lostTitle")), "the account found from the file, its other devices listed (not the file itself)");
  await p.check("#lostList input"); await b.shot("9-dispositivi");
  await p.click("#recGo"); await b.at("sMain"); await b.says(/Account recuperato/);
  check(world.relays.map(([s, i]) => (s === rec ? "" : "?") + i.op).join() === "addDevice,removeDevice" && lookup(b.key.address) && !lookup(a.key.address) && lookup(rec), "the recovery key adds the new phone and removes the lost one; the file stays valid");
  check(!JSON.stringify([b.store, b.calls.filter((c) => c[0] !== "openFile")]).includes(recKey.slice(2)), "the recovery key is not kept on the new phone");
  await a.open(); await a.at("sPair");
  check(/revocato/.test(await a.page.textContent("#msg")) && !a.store.account, "the lost phone no longer opens the account");

  // ---- the file lost, the phone at hand: a new one, with one fingerprint; the old one stops working
  const oldFile = world.saved.text, PW2 = "la barca bianca torna a casa";
  await p.click("#tiles .tile:last-child"); await b.at("sAccount"); await p.waitForSelector("#recBox:not([hidden])"); await b.shot("6b-file-perso");
  await p.click("#renewBtn"); await b.at("sRenew");
  await p.fill("#wPw", PW2); await p.fill("#wPw2", PW2); await b.shot("6c-nuovo-file");
  await p.click("#renewSave"); let rw = await windowOf(b)(); 
  check(/nuovo file di recupero/.test(await rw.textContent("#title")), "a new recovery file: confirmed in the signing window");
  await rw.click("#cancel"); await b.says(/annullata: il file appena salvato non è valido/);
  check(world.keys.length === 2 && lookup(rec) && JSON.parse(b.store.recovery).address === rec, "cancelled: the old file is still the valid one");
  const before = b.prompts.length, relays = world.relays.length;
  await p.click("#renewSave"); rw = await windowOf(b)(); await rw.click("#ok"); await b.at("sAccount"); await b.says(/Nuovo file di recupero pronto/);
  const rec2 = K.readBackupInfo(JSON.parse(world.saved.text)).record.address;
  check(world.relays.slice(relays).map(([s, i]) => `${s === b.key.address ? "phone" : s === rec2 ? "new" : "?"}:${i.op}`).join() === "phone:addDevice,new:removeDevice" && b.prompts.length === before + 1, "the phone authorizes the new file's key, which removes the old one: a single fingerprint");
  check(!lookup(rec) && lookup(rec2) && JSON.parse(b.store.recovery).address === rec2, "the old file no longer opens the account, the new one does");
  const c = await makePhone(); c.file = oldFile;
  await c.page.click("#createBtn"); await c.at("sPair"); await c.page.click("#recBtn"); await c.at("sRecover"); await c.page.fill("#rPw", PASSWORD); await c.page.click("#recOpen"); await c.says(/non è collegato a nessun account/);
  c.file = null; await c.page.fill("#rPw", PW2); await c.page.click("#recOpen"); await c.at("sLost");
  check(true, "on another phone: the old file refused, the new one accepted");
  await p.click("#accBack"); await b.at("sMain");

  // ---- the devices, the phone's name and the profile, from the account's page
  const PC = ethers.Wallet.createRandom(), LOGO = "data:image/png;base64," + fs.readFileSync(path.join(__dirname, "..", "web", "logo.png")).toString("base64");
  world.keys.push({ address: PC.address, name: "PC <b>vecchio</b>", role: "admin" }, { address: ethers.Wallet.createRandom().address, name: "", role: "access" });
  await b.open(); p = b.page; await b.at("sMain");
  await p.waitForFunction((s) => document.querySelector("#homePic").getAttribute("src") === s && !document.querySelector("#homePic").hidden, PNG);
  check(true, "the home shows the profile's picture"); await b.shot("12-home-foto");
  await p.click("#tiles .tile:last-child"); await b.at("sAccount"); await p.waitForFunction(() => document.querySelectorAll("#devList .site").length === 4);
  const rows = await p.$$eval("#devList .site", (x) => x.map((r) => [r.querySelector("b").textContent, r.querySelector("small").textContent, !!r.querySelector("button")]));
  const row = (n) => rows.find((r) => r[0] === n);
  check(/questo telefono/.test(row("Telefono Pixel 7")[1]) && !row("Telefono Pixel 7")[2] && !row("File di recupero")[2] && /si gestisce qui sotto/.test(row("File di recupero")[1]) && row("PC <b>vecchio</b>")[2] && row("Senza nome")[1] === "accesso" && row("Senza nome")[2],
    "every device listed with its role; the others can be revoked, not this phone nor its recovery file");
  await b.shot("13-dispositivi");
  const revoke = () => p.click('#devList button[aria-label="Revoca PC <b>vecchio</b>"]');
  await revoke(); let ow = await windowOf(b)();
  check(/Revocare questo dispositivo/.test(await ow.textContent("#title")) && /PC <b>vecchio<\/b> \(amministratore\)/.test(await ow.textContent("#what")) && !/unico amministratore/.test(await ow.textContent("#what")), "revoking: the window names the device as the account does");
  if (process.env.SHOTS) await ow.screenshot({ path: process.env.SHOTS + "/14-revoca.png", fullPage: true });
  await ow.click("#cancel"); await b.says(/nulla|non è cambiato/); check(!!lookup(PC.address), "cancelled: the device stays");
  b.dropAnswer = "/api/relay"; await revoke(); ow = await windowOf(b)(); await ow.click("#ok"); await b.says(/non può più usare/);
  check(!lookup(PC.address) && world.keys.length === 3 && (await p.$$("#devList .site")).length === 3, "revoked, also when the answer is lost on the way: the account read again says so");
  // the phone's name
  await p.click("#editBtn"); await b.at("sEdit");
  check((await p.inputValue("#eName")) === "maria-verdi" && (await p.inputValue("#ePhone")) === "Telefono Pixel 7" && (await p.getAttribute("#ePic", "src")) === PNG, "editing starts from the profile as it is");
  await b.shot("15-modifica");
  await p.click("#eSave"); await b.says(/Non hai cambiato nulla/);
  await p.fill("#ePhone", "  Tablet   di casa "); await p.click("#ePhoneSave"); ow = await windowOf(b)();
  check(/Nuovo nome: Tablet di casa/.test(await ow.textContent("#what")), "the phone's new name, on one line, said before confirming");
  await ow.click("#ok"); await b.says(/ora si chiama Tablet di casa/); await b.at("sAccount");
  check(world.keys.find((k) => k.address === b.key.address).name === "Tablet di casa" && /Tablet di casa/.test(await p.textContent("#devList")), "the phone's name changed, in the list too");
  // the profile: the name and the description, the picture kept; then the picture
  await p.click("#editBtn"); await b.at("sEdit");
  await p.fill("#eName", "Maria"); await p.click("#eSave"); await b.says(/Solo lettere minuscole/);
  await p.fill("#eName", "maria-neri"); await p.fill("#eDesc", "Ciao <i>a tutti</i>"); await p.click("#eSave"); ow = await windowOf(b)();
  check(/Nome: maria-neri/.test(await ow.textContent("#what")) && /<i>a tutti<\/i>/.test(await ow.textContent("#what")) && /resta quella di adesso/.test(await ow.textContent("#what")) && await ow.isHidden("#newPic"), "the new profile described in the window, as text");
  const pr0 = b.prompts.length, up0 = world.updates.length;
  await ow.click("#ok"); await b.says(/Profilo aggiornato/); await b.at("sAccount");
  check(b.prompts.length === pr0 + 2 && /1 di 2/.test(b.prompts[pr0][1].text) && /2 di 2/.test(b.prompts[pr0 + 1][1].text) && world.updates.at(-1).keepPicture === true && world.relays.at(-1)[1].op === "profile" && /maria-neri/.test(await p.textContent("#accName")),
    "the profile stored by the service, then written on the account: two fingerprints, the picture kept");
  b.pick = LOGO; await p.click("#editBtn"); await b.at("sEdit"); await p.click("#ePicBtn"); await p.waitForSelector("#ePicKeep:not([hidden])");
  await p.click("#eSave"); ow = await windowOf(b)(); await ow.waitForSelector("#newPic:not([hidden])");
  check((await ow.getAttribute("#newPic", "src")) === LOGO, "a new picture shown before confirming");
  if (process.env.SHOTS) await ow.screenshot({ path: process.env.SHOTS + "/16-profilo.png", fullPage: true });
  // the second fingerprint cancelled, then given: the profile is not stored twice
  const up1 = world.updates.length;
  await ow.evaluate(() => { const c = App.call; let n = 0; App.call = (m, a) => (m === "signDigest" && ++n === 2 ? Promise.reject(Object.assign(new Error("cancelled"), { code: "cancelled" })) : c(m, a)); });
  await ow.click("#ok"); await ow.waitForFunction(() => /annullata/.test(document.querySelector("#msg").textContent)); await ow.click("#ok");
  await b.says(/Profilo aggiornato/); await p.waitForFunction((s) => document.querySelector("#homePic").getAttribute("src") === s, LOGO);
  check(world.updates.length === up1 + 1 && up1 === up0 + 1 && world.created.images.avatar.dataUrl === LOGO && !b.store.profileEdit, "the picture changed, on the home too; stored once even with a fingerprint cancelled in between");
  // the profile not readable: no edit that would write over it
  world.unread = true; await p.click("#editBtn"); await b.says(/non si può leggere/); check(await p.isVisible("#sAccount"), "a profile that cannot be read is not edited"); world.unread = false;
  // an access phone: its own name only, no revoking; a company's account: no deletion from here
  const mine = world.keys.find((k) => k.address === b.key.address);
  mine.role = "access"; await b.open(); p = b.page; await b.at("sMain"); await p.waitForFunction(() => /maria-neri/.test(document.querySelector("#homeName").textContent)); await p.click("#tiles .tile:last-child"); await b.at("sAccount");
  check((await p.$$("#devList button")).length === 0 && (await p.$$("#devList .site")).length === 3 && /Cambia il nome/.test(await p.textContent("#editBtn")) && await p.isHidden("#closeCompany"), "an access phone sees the devices and revokes none");
  await p.click("#editBtn"); await b.at("sEdit"); check(await p.isHidden("#eProfileBox") && await p.isVisible("#ePhoneSave"), "… and changes only its own name");
  mine.role = "admin"; world.company = true; await b.open(); p = b.page; await b.at("sMain"); await p.waitForFunction(() => /maria-neri/.test(document.querySelector("#homeName").textContent)); await p.click("#tiles .tile:last-child"); await b.at("sAccount");
  check(await p.isHidden("#closeBtn") && /account di un'azienda/.test(await p.textContent("#closeCompany")) && await p.isVisible("#closeCompany"), "a company's account: not deleted from the phone, who to write to");
  await b.shot("17-azienda");
  world.company = false; world.keys = world.keys.filter((k) => k.name); await b.open(); p = b.page; await b.at("sMain"); await p.waitForFunction(() => /maria-neri/.test(document.querySelector("#homeName").textContent));

  // ---- the account deleted
  await p.click("#tiles .tile:last-child"); await b.at("sAccount"); await p.waitForSelector("#closeBtn:not([hidden])");
  await p.click("#closeBtn"); await b.at("sClose");
  check(await p.isDisabled("#closeGo"), "deleting asks for the account's name");
  await p.fill("#closeName", "Maria-Neri"); await b.shot("10-elimina");
  const windowUp = windowOf(b);
  await p.click("#closeGo"); let w = await windowUp();
  check(/Eliminare il tuo account/.test(await w.textContent("#title")) && /nemmeno ChainIntegrate/.test(await w.textContent("#what")), "the signing window says what the deletion does");
  if (process.env.SHOTS) await w.screenshot({ path: process.env.SHOTS + "/11-conferma.png", fullPage: true });
  await w.click("#cancel"); await b.says(/annullata/);
  check(world.keys.length === 2 && !!b.store.account, "cancelled: nothing changes");
  await p.click("#closeGo"); w = await windowUp(); await w.click("#ok"); await b.at("sStart"); await b.says(/Account eliminato/);
  check(world.relays.at(-1)[1].op === "closeAccount" && world.relays.at(-1)[1].addresses.length === 3 && !world.keys.length, "confirmed: every key leaves the account, LUKSO's delegate too");
  check(b.prompts.at(-1)[0] === "signDigest" && /Elimina per sempre/.test(b.prompts.at(-1)[1].text) && ["account", "recovery", "card", "projects"].every((k) => !b.store[k]), "signed by the phone after the prompt; the phone forgets the account");

  // Android's back button: a screen back, then out
  await p.click("#newBtn"); await b.at("sNew");
  check((await b.back()) === true && await p.isVisible("#sStart") && (await b.back()) === false, "the back button goes back a screen, then leaves the app");
  await p.click("#langToggle"); await p.click("#newBtn"); await b.at("sNew");
  check(/Create your account/.test(await p.textContent("#sNew")), "in English too");

  check(!errors.length, "no page errors" + (errors.length ? ": " + errors.join(" | ") : ""));
  await browser.close();
  console.log(failures ? `${failures} check(s) failed` : "all checks passed");
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
