// End-to-end test of the extension (extension/), loaded in Chromium.
//
// - setup with a password: the backup is downloaded, a wrong password and another access's backup are refused,
//   the right one is accepted, and only then the access is stored (encrypted: the key never in clear);
// - removal and restore from the backup on a "new computer": the same code comes back;
// - setup with the computer's lock (a virtual authenticator with PRF), then a new backup copy unlocked with it;
// - no crypto term on any screen, in Italian or English.
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const { chromium } = require("playwright");
const { ethers } = require("ethers");
const K = require("../shared/keystore.js");
const UPRequest = require("../shared/request.js");
const UPRelay = require("../shared/relay.js");
const UPCatalog = require("../shared/catalog.js");
const UPPair = require("../shared/pair.js");

const EXT = path.join(__dirname, "..", "extension");
const OUT = path.join(__dirname, "out");
const PW = "una password lunga 1", BK = "backup password lunga 2";
const BANNED = /\b(blockchain|block chain|cripto\w*|crypto\w*|wallet|token\w*|gas|lyx\w*|lukso|ethereum|ether|eth|bitcoin|btc|nft\w*|ipfs|universal profile|up|web3|smart contract|chiav[ei] privat[ae]|private key|seed|mining|minare|transazion[ei]|transactions?|on-?chain|dapp|ledger|metamask)\b/i;
// The confirmation window says what the operation does: no crypto term, nor costs or payments.
const WINDOW_BANNED = new RegExp(BANNED.source.replace("metamask)", "metamask|cost[oai]?|costs?|pagament[oi]|payments?|paga|pays?|gratis|free|fee)"), "i");
async function plainWords(w, label) {
  for (let i = 0; i < 2; i++) {
    const txt = (await w.textContent("#box")) + " " + (await w.textContent(".top"));
    const hit = txt.match(WINDOW_BANNED);
    check(!hit, `the confirmation window (${label}, ${i ? "second language" : "first language"}) has no crypto term, cost or payment${hit ? ` (found "${hit[0]}")` : ""}`);
    await w.click("#langToggle");
  }
}
let failures = 0;
let recFile = null, recAddr = null;
const RECPW = "la chiavetta di recupero sta nel cassetto";
// The stick chosen in the system's window (showDirectoryPicker), simulated: a folder of the page's own storage.
const STICK = () => { window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle("stick", { create: true }); };
const check = (ok, label) => { console.log(`${ok ? "ok  " : "FAIL"} ${label}`); if (!ok) failures++; };

// The ID fixed by the manifest's key: the first 32 hex digits of SHA-256(public key), written with a-p.
const EXPECTED_ID = [...require("crypto").createHash("sha256").update(Buffer.from(JSON.parse(fs.readFileSync(path.join(EXT, "manifest.json"))).key, "base64")).digest("hex").slice(0, 32)]
  .map((c) => String.fromCharCode(97 + parseInt(c, 16))).join("");

async function launch(health, extDir = EXT, profile = null, sums = null) {
  const dir = profile || fs.mkdtempSync(path.join(os.tmpdir(), "ci-ext-"));
  const ctx = await chromium.launchPersistentContext(dir, { channel: "chromium", headless: true, acceptDownloads: true,
    args: [`--disable-extensions-except=${extDir}`, `--load-extension=${extDir}`] });
  let [sw] = ctx.serviceWorkers();
  if (!sw) sw = await ctx.waitForEvent("serviceworker");
  const id = new URL(sw.url()).host;
  // Nothing reaches the live service: what a test does not answer itself fails, as offline (the live service would
  // answer that it does not know the accounts made up here).
  await ctx.route("https://account.chainintegrate.it/**", (r) => r.abort());
  // The published list: the repository's own for this version unless the test gives one (never the live site's,
  // which may hold an earlier build of a version not released yet).
  const published = sums || fs.readFileSync(path.join(__dirname, "..", "web", "extension", JSON.parse(fs.readFileSync(path.join(extDir, "manifest.json"))).version, "SHA256SUMS"), "utf8");
  await ctx.route("https://account.chainintegrate.it/extension/**", (r) => r.fulfill({ status: 200, contentType: "text/plain", body: published }));
  if (health) await ctx.route("https://account.chainintegrate.it/api/health", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(health) }));
  const page = await ctx.newPage();
  page.on("pageerror", (e) => check(false, "page error: " + e.message));
  await page.goto(`chrome-extension://${id}/app.html?lang=it`);
  await page.waitForSelector(".screen:not([hidden])");
  return { ctx, page, id, dir };
}
const visible = (page, id) => page.waitForSelector(`#${id}:not([hidden])`, { timeout: 30000 });
const msg = (page, id) => page.textContent(`#${id}`);
async function downloadBackup(page, name) {
  await page.fill("#bkPw", BK); await page.fill("#bkPw2", BK);
  const [dl] = await Promise.all([page.waitForEvent("download"), page.click("#backupBtn")]);
  const file = path.join(OUT, name); await dl.saveAs(file);
  await visible(page, "sVerify");
  return file;
}
async function verify(page, file, pw) {
  await page.setInputFiles("#verifyFile", file); await page.fill("#verifyPw", pw);
  await page.click("#verifyBtn");
  await page.waitForFunction(() => !document.querySelector("#verifyBtn").disabled);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });

  // ---- 0. the ID does not depend on the folder; an access survives an update into another folder
  {
    const copy = fs.mkdtempSync(path.join(os.tmpdir(), "ci-ext-copy-"));
    fs.cpSync(EXT, copy, { recursive: true });
    let r = await launch(null, copy);
    check(r.id === EXPECTED_ID, `the extension's ID is fixed by its key (${r.id})`);
    await r.page.evaluate(() => chrome.storage.local.set({ account: { probe: true } }));
    await r.ctx.close();
    r = await launch(null, EXT, r.dir); // same browser profile, the extension from another folder (an update)
    check(r.id === EXPECTED_ID && (await r.page.evaluate(() => chrome.storage.local.get("account"))).account.probe === true, "what the extension keeps survives loading it from another folder");
    await r.page.evaluate(() => chrome.storage.local.remove("account"));
    await r.ctx.close();
  }

  // ---- integrity: the extension checks its own files against the published SHA-256 (EXT-06)
  {
    const crypto = require("crypto");
    const walk = (d, b = "") => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name), b + e.name + "/") : [b + e.name]));
    const good = walk(EXT).filter((f) => /\.(js|html|json)$/.test(f)).map((f) => `${crypto.createHash("sha256").update(fs.readFileSync(path.join(EXT, f))).digest("hex")}  chainintegrate-account/${f}`).join("\n") + "\n";
    let r = await launch(null, EXT, null, good);
    await r.page.waitForTimeout(800);
    await r.page.click("#startNew");
    check(await r.page.isVisible("#sProtect") && !(await r.page.isVisible("#integrityBox")), "integrity: the published files let the extension work");
    check((await r.page.evaluate(() => Integrity.fromStore())) === false, "loaded from a folder: not the Chrome Web Store's copy, its files are checked");
    // As Chrome shows a copy installed from the Chrome Web Store: installType "normal", update_url in the manifest.
    await r.page.addInitScript(() => {
      const m = chrome.runtime.getManifest();
      chrome.runtime.getManifest = () => ({ ...m, update_url: "https://clients2.google.com/service/update2/crx" });
      chrome.management = { getSelf: async () => ({ installType: "normal" }) };
    });
    await r.page.reload();
    const storeSt = await r.page.evaluate(() => Integrity.check());
    check(storeSt.state === "store" && (await r.page.evaluate(() => Integrity.fromStore())) === true, "from the Chrome Web Store: Chrome checks the files, the extension's own check is not made");
    await r.ctx.close();
    for (const [label, list] of [["an empty list", "\n"], ["a page that is not the list", "<html>not found</html>"], ["a list without manifest.json", good.split("\n").filter((l) => !/\/manifest\.json$/.test(l)).join("\n")]]) {
      r = await launch(null, EXT, null, list);
      const st = await r.page.evaluate(() => Integrity.check());
      check(st.state === "unknown", `integrity: ${label} is not a successful check (audit U-14 / A19) [${st.state}]`);
      await r.ctx.close();
    }
    const bad = good.replace(/^[0-9a-f]{64}(  chainintegrate-account\/passkey\.js)$/m, "0".repeat(64) + "$1");
    r = await launch(null, EXT, null, bad);
    await r.page.click("#startRestore");
    await visible(r.page, "integrityBox");
    check(!(await r.page.isVisible("#sRestore")) && /passkey\.js/.test(await r.page.textContent("#integrityFiles")), "integrity: a modified file is named and the access is not unlocked (restore refused)");
    await r.page.click("#startNew");
    check(!(await r.page.isVisible("#sProtect")), "integrity: a new access is refused too");
    await r.ctx.close();
  }

  // ---- 1. setup with a password
  let { ctx, page } = await launch();
  await page.waitForSelector("#sWelcome:not([hidden])");
  for (const lang of ["it", "en"]) {
    if ((await page.evaluate(() => document.documentElement.lang)) !== lang) await page.click("#langToggle");
    const words = await page.evaluate(() => { document.querySelectorAll(".screen, .screen .panel").forEach((s) => { s.hidden = false; }); const t = document.body.innerText + "\n" + [...document.querySelectorAll("[placeholder]")].map((e) => e.placeholder).join("\n"); document.querySelectorAll(".screen").forEach((s) => { s.hidden = s.id !== "sWelcome"; }); document.querySelectorAll(".screen .panel[id]").forEach((p) => { p.hidden = true; }); return t; });
    const manifest = JSON.parse(fs.readFileSync(path.join(EXT, "manifest.json"))).description;
    const hit = (words + "\n" + manifest).match(BANNED);
    check(!hit, `the extension in ${lang} has no crypto term${hit ? ` (found "${hit[0]}")` : ""}`);
  }
  await page.click("#langToggle"); // back to Italian
  await page.click("#startNew"); await visible(page, "sProtect");
  await page.check("input[name=how][value=password]");
  await page.fill("#devPw", "corta"); await page.fill("#devPw2", "corta"); await page.click("#protectBtn");
  check(/troppo corta/.test(await msg(page, "protectMsg")), "a short password is refused");
  await page.fill("#devPw", "aaaaaaaaaaaaaaaaaaaaaaaa"); await page.fill("#devPw2", "aaaaaaaaaaaaaaaaaaaaaaaa"); await page.click("#protectBtn");
  check(/troppo facile/.test(await msg(page, "protectMsg")), "a password made of repetitions is refused (audit A14)");
  // the password's rule checked while it is typed; its characters shown with the eye
  await page.fill("#devPw", "corta");
  check(/troppo corta/.test(await page.textContent("#devPwHint")), "the password's rule is checked while it is typed");
  await page.fill("#devPw", PW); await page.dispatchEvent("#devPw", "input");
  check(/va bene/.test(await page.textContent("#devPwHint")), "… ✅ once it is fine");
  await page.click("#devPw + .ui-pw-btn");
  check((await page.getAttribute("#devPw", "type")) === "text" && (await page.getAttribute("#devPw + .ui-pw-btn", "aria-pressed")) === "true", "the eye shows the password's characters");
  await page.click("#devPw + .ui-pw-btn");
  check((await page.getAttribute("#devPw", "type")) === "password", "… and hides them again");
  await page.fill("#devPw", PW); await page.fill("#devPw2", PW); await page.click("#protectBtn");
  // no backup copy before the account (0.7.1): the required one comes right after the creation, naming the account
  await visible(page, "sMain");
  const code = (await page.textContent("#code")).trim();
  const first = (await page.evaluate(() => chrome.storage.local.get("account"))).account;
  check(first && first.record.address === code && !first.backupCheckedAt && !first.up && await page.isHidden("#pBackupPanel"),
    "a new access goes straight to the creation of the account: no backup copy yet, nothing to check");
  check((await page.inputValue("#cName")) === "Computer" && !(await page.isVisible("#devNameLine")), "the computer's name is in the creation form, prefilled");
  await page.fill("#cName", "PC ufficio");

  // ---- the account, created by the service (answered here: the service itself is test/creator.js)
  check(await page.isVisible("#pCreate") && !(await page.isVisible("#pAccount")), "a new access offers to create the account");
  await ctx.route("https://account.chainintegrate.it/api/health", (r) => r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"network":"lukso-testnet"}' }));
  let seen = null, answer = { status: 409, body: { error: "invite_used" } };
  let createDelay = 0;
  await ctx.route("https://account.chainintegrate.it/api/create", async (r) => {
    seen = JSON.parse(r.request().postData());
    if (createDelay) await new Promise((x) => setTimeout(x, createDelay));
    await r.fulfill({ status: answer.status, contentType: "application/json", body: JSON.stringify(answer.body) });
  });
  // the name rule: lowercase as typed, the button off until the name is valid
  await page.fill("#invite", "ABCD-EFGH-JKMN");
  await page.type("#pName", "Rossi_Srl");
  check((await page.inputValue("#pName")) === "rossi_srl" && (await page.isDisabled("#createBtn")) && /❌/.test(await page.textContent("#nameHint")), "the name is lowercased as typed, and a name with an underscore keeps the button off");
  await page.fill("#pName", "-rossi"); await page.dispatchEvent("#pName", "input");
  check(await page.isDisabled("#createBtn"), "a name starting with a hyphen keeps the button off");
  await page.fill("#pName", "rossi-srl"); await page.dispatchEvent("#pName", "input");
  check(!(await page.isDisabled("#createBtn")) && /✅/.test(await page.textContent("#nameHint")), "a valid name turns the button on");
  await page.fill("#pDesc", "Vino toscano");
  check((await page.textContent("#pAvatar + .ui-file .ui-file-btn")) === "Scegli un'immagine" && (await page.textContent("#verifyFile + .ui-file .ui-file-btn")) === "Scegli il file",
    "the picture field has a button in the page's language (not the browser's \"Choose File\")");
  await page.setInputFiles("#pAvatar", path.join(__dirname, "..", "web", "icon-192.png"));
  await page.waitForSelector("#avatarPrev img");
  await page.fill("#createPw", PW); await page.click("#createBtn");
  check(/accetta i termini/.test(await msg(page, "createMsg")) && seen === null, "the account is created only once the terms of service are accepted (audit U-13)");
  await page.check("#termsAck");
  await page.fill("#createPw", PW + "x"); await page.click("#createBtn");
  await page.waitForFunction(() => !document.querySelector("#createBtn").disabled);
  check(/sbagliata/.test(await msg(page, "createMsg")) && seen === null, "a wrong password sends nothing" + ` [${await msg(page, "createMsg")}]`);
  await page.fill("#createPw", PW); await page.click("#createBtn");
  await page.waitForFunction(() => !document.querySelector("#createBtn").disabled);
  check(/già stato usato/.test(await msg(page, "createMsg")), "the service's refusal is told in plain words");
  const req = UPRequest.parse(seen.request);
  check(req.errors.length === 0 && req.request.controllers.length === 1 && req.request.controllers[0].address === code && req.request.controllers[0].role === "admin" &&
    req.request.controllers[0].name === "PC ufficio" && req.request.profile.name === "rossi-srl" && !!req.request.images.avatar && req.request.network === "lukso-testnet" && req.request.terms === UPRequest.TERMS,
    "the request names this computer's key as administrator, with the profile, the picture, the service's network and the terms accepted");
  check(ethers.verifyMessage(UPRequest.signingMessage(req.request), seen.signature) === code && seen.invite === "ABCD-EFGH-JKMN", "the request is signed with this computer's key");
  check(req.request.images.avatar.dataUrl.startsWith("data:image/jpeg;"), "a picture without transparency is sent as JPEG");
  // a logo with transparent pixels stays PNG
  const logo = Buffer.from(await page.evaluate(() => { const c = document.createElement("canvas"); c.width = 300; c.height = 300; const x = c.getContext("2d"); x.fillStyle = "#22b8c9"; x.fillRect(50, 50, 200, 200); return c.toDataURL("image/png").split(",")[1]; }), "base64");
  const logoPath = path.join(OUT, "logo-transparent.png"); fs.writeFileSync(logoPath, logo);
  await page.setInputFiles("#pAvatar", logoPath); await page.waitForSelector("#avatarPrev img");
  await page.fill("#createPw", PW); await page.click("#createBtn");
  await page.waitForFunction(() => !document.querySelector("#createBtn").disabled);
  check(UPRequest.parse(seen.request).request.images.avatar.dataUrl.startsWith("data:image/png;"), "a picture with transparent pixels is sent as PNG");
  const UP = ethers.Wallet.createRandom().address;
  answer = { status: 200, body: { up: UP, km: ethers.Wallet.createRandom().address, tx: "0x" + "ab".repeat(32), network: "lukso" } };
  createDelay = 1500;
  await page.fill("#createPw", PW); await page.click("#createBtn");
  await page.waitForSelector("#writing:not([hidden])", { timeout: 5000 });
  check(/Sto creando il tuo account/.test(await page.textContent("#writing")), "while the account is created, a window over the page says so");
  createDelay = 0;
  // the required backup copy that names the account, right after the creation
  await visible(page, "sBackup");
  check(await page.isVisible("#backupAccountNote"), "after the creation the backup copy is required, and the screen says why");
  const fileAcc = await downloadBackup(page, "backup-account.json");
  const bk = JSON.parse(fs.readFileSync(fileAcc));
  check(bk.kind === K.BACKUP_KIND && bk.key.method === "password" && K.readBackupInfo(bk).account.address === UP && bk.key.address === code,
    "the backup copy is a password-protected key that names the account");
  await verify(page, fileAcc, BK + "x");
  check(/sbagliata/.test(await msg(page, "verifyMsg")), "a wrong backup password is refused");
  const other = K.backupFile(await K.sealWithPassword(K.generate().privateKey, BK));
  const otherFile = path.join(OUT, "other.json"); fs.writeFileSync(otherFile, JSON.stringify(other));
  await verify(page, otherFile, BK);
  check(/altro accesso/.test(await msg(page, "verifyMsg")), "another access's backup is refused");
  // a copy of this key without the account (as 0.7.0 made before the creation)
  const file1 = path.join(OUT, "backup-1.json");
  fs.writeFileSync(file1, JSON.stringify(K.backupFile(await K.sealWithPassword(await K.open(first.record, { password: PW }), BK))));
  await verify(page, file1, BK);
  check(/senza il tuo account/.test(await msg(page, "verifyMsg")) && !(await page.isVisible("#sMain")), "a copy without the account is not accepted as the account's backup");
  await verify(page, fileAcc, BK);
  await visible(page, "pAccount");
  const acc = (await page.evaluate(() => chrome.storage.local.get("account"))).account;
  check(acc.backupHasAccount === true && (await page.textContent("#accountAddr")).trim() === UP, "then the account is ready, its address shown");
  check(acc.nameInAccount === "PC ufficio" && (await page.isVisible("#devNameLine")) && /PC ufficio/.test(await page.textContent("#devNameLine")), "after the creation the computer's name written in the account is shown");
  check(acc.up === UP && acc.profileName === "rossi-srl" && /^data:image\//.test(acc.picture) && !(await page.isVisible("#pCreate")), "the created account is shown and remembered");
  check(acc.termsAccepted === UPRequest.TERMS && await page.isHidden("#termsBox"), "the terms accepted at the creation are remembered: no notice");
  // a backup copy checked long ago: a reminder (audit U-11)
  await page.evaluate(() => chrome.storage.local.get("account").then((x) => chrome.storage.local.set({ account: { ...x.account, backupCheckedAt: "2026-01-02T10:00:00.000Z" } })));
  await page.reload(); await visible(page, "pAccount");
  check(/controllata l'ultima volta/.test(await page.textContent("#bkState")), "a backup copy checked more than six months ago: the page asks to check it again (audit U-11)");
  await page.evaluate((at) => chrome.storage.local.get("account").then((x) => chrome.storage.local.set({ account: { ...x.account, backupCheckedAt: at } })), acc.backupCheckedAt);
  await page.reload(); await visible(page, "pAccount");
  check((await page.getAttribute("#profileLink", "href")).endsWith(UP), "the public profile link points to the account");
  check((await page.inputValue("#pAvatar")) === "" && (await page.inputValue("#pName")) === "", "after the creation the form is empty, the picture field too (the same file can be chosen again)");

  // ---- changes to the account over the relay (the service answered here; the service itself: test/creator.js)
  const KMADDR = ethers.Wallet.createRandom().address;
  const sent = [];
  await ctx.route("https://account.chainintegrate.it/api/relay/nonce", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ account: UP, keyManager: KMADDR, nonce: "7", chainId: 42, time: Math.floor(Date.now() / 1000) - 12 }) }));
  let relayDelay = 0;
  await ctx.route("https://account.chainintegrate.it/api/relay", async (r) => { sent.push(["relay", JSON.parse(r.request().postData())]); if (relayDelay) await new Promise((x) => setTimeout(x, relayDelay)); r.fulfill({ status: 200, contentType: "application/json", body: '{"tx":"0x01"}' }); });
  await ctx.route("https://account.chainintegrate.it/api/profile", (r) => { sent.push(["profile", JSON.parse(r.request().postData())]); r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ value: "0x00006f357c6a0020" + "11".repeat(32) + Buffer.from("ipfs://bafkreigdyrztktx5b5m2y4sogf2hf5uq3k5knv5c5k2pvx7aq5ekhtest01").toString("hex"), url: "ipfs://x" }) }); });
  await page.click("#editBox summary");
  check((await page.inputValue("#eName")) === "rossi-srl" && (await page.inputValue("#eDesc")) === "Vino toscano" && (await page.inputValue("#rName")) === "PC ufficio", "the edit form is prefilled with the account's profile and this computer's name");
  await page.fill("#rName", "Portatile Simone"); await page.fill("#editPw", PW);
  relayDelay = 2500; await page.click("#rNameBtn");
  await page.waitForSelector("#writing:not([hidden])", { timeout: 20000 });
  check(/registrando la modifica nel tuo account/.test(await page.textContent("#writing")) && /Non chiudere/.test(await page.textContent("#writing")), "while a change is written into the account, a window over the page says so");
  await page.waitForSelector("#writing[hidden]", { state: "attached", timeout: 30000 }); relayDelay = 0;
  check(await page.isHidden("#writing"), "… and goes away when it is done");
  await page.waitForFunction(() => /✅/.test(document.querySelector("#editMsg").textContent), null, { timeout: 30000 });
  const rel = sent.find((x) => x[0] === "relay")[1];
  const relDigest = UPRelay.digest({ chainId: 42, keyManager: KMADDR, nonce: 7n, validity: BigInt(rel.validity), payload: rel.payload });
  check(ethers.recoverAddress(relDigest, rel.signature) === code && UPRelay.check(rel.payload, { signer: code }).items[0].name === "Portatile Simone" && rel.account === UP,
    "renaming this computer: the LSP25 request is signed by this computer's key for the account's Key Manager");
  const relV = UPRelay.splitValidity(BigInt(rel.validity));
  check(relV.start === 0n && Math.abs(Number(relV.end) - (Math.floor(Date.now() / 1000) - 12 + 600)) < 30, "the request is valid from the start until ten minutes after the network's time given by the service (not the computer's clock)");
  check((await page.evaluate(() => chrome.storage.local.get("account"))).account.nameInAccount === "Portatile Simone", "the new name is remembered");
  sent.length = 0;
  await page.fill("#eDesc", "Vino toscano, dal 1950"); await page.fill("#editPw", PW); await page.click("#eProfileBtn");
  await page.waitForFunction(() => /Profilo aggiornato/.test(document.querySelector("#editMsg").textContent), null, { timeout: 30000 });
  const prof = sent.find((x) => x[0] === "profile")[1];
  check(ethers.verifyMessage(UPRequest.updateMessage(prof.update), prof.signature) === code && prof.update.profile.description === "Vino toscano, dal 1950" && prof.update.keepPicture === true,
    "updating the profile: the request to store it is signed by this computer's key; no new picture keeps the current one");
  const rel2 = sent.find((x) => x[0] === "relay")[1];
  check(UPRelay.check(rel2.payload, { signer: code }).items[0].op === "profile", "then the new profile is written with the relay");
  // ---- the account's computers: listed, another one authorized and one revoked (the service answered here)
  const OTHER = ethers.Wallet.createRandom().address, NEWPC = ethers.Wallet.createRandom().address, URDA = "0x7870C5B8BC9572A8001C3f96f7ff59961B23500D";
  let devAnswer = { account: UP, name: "rossi-srl", description: "Vino toscano, dal 1950", picture: null, deviceName: "Portatile Simone", role: "admin",
    keys: [URDA, code, OTHER], devices: [{ address: code, name: "Portatile Simone", role: "admin" }, { address: OTHER, name: "Vecchio PC", role: "access" }] };
  await ctx.route("https://account.chainintegrate.it/api/profile/read", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(devAnswer) }));
  await page.reload(); await visible(page, "pDevices");
  await page.waitForFunction(() => /Vecchio PC/.test(document.querySelector("#devList").textContent));
  check((await page.locator("#devList button").count()) === 1 && /questo computer/.test(await page.textContent("#devList")) && await page.isVisible("#devAddBox"),
    "the account's computers are listed; an administrator can revoke the others, not this one");
  await page.waitForFunction(() => /Portatile Simone/.test(document.querySelector("#devNameLine").textContent), null, { timeout: 10000 }).catch(() => {});
  check(/Portatile Simone/.test(await page.textContent("#devNameLine")) && (await page.evaluate(() => chrome.storage.local.get("account"))).account.nameInAccount === "Portatile Simone",
    "this computer's name is the one written in the account, read at each opening");
  check(await page.isVisible("#secondAdmin") && /un solo computer amministratore/.test(await page.textContent("#secondAdmin")), "one administrator only: a second one is advised, without blocking anything (audit U-09)");
  await page.click("#secondAdminLater");
  check(await page.isHidden("#secondAdmin"), "… \"Later\" puts it off");
  await page.reload(); await visible(page, "pDevices"); await page.waitForFunction(() => /Vecchio PC/.test(document.querySelector("#devList").textContent));
  check(await page.isHidden("#secondAdmin"), "… also after reopening (30 days)");
  await page.click("#devAddBox summary");
  const spaced = NEWPC.toLowerCase().slice(2).match(/.{4}/g).join(" ");
  await page.fill("#devCode", spaced); await page.fill("#devName", "Computer ufficio");
  check(/ChainIntegrate non ti chiederà mai di autorizzare un computer/.test(await page.textContent("#devAddBox")), "authorizing: \"ChainIntegrate will never ask you to authorize a computer\" (audit U-10)");
  await page.check("input[name=devRole][value=admin]"); await page.click("#devAddBtn"); await visible(page, "devAddConfirm");
  check(await page.isVisible("#devAdminAckRow") && await page.isDisabled("#devAddYes"), "authorizing an administrator needs one more explicit confirmation");
  await page.check("#devAdminAck");
  check(!(await page.isDisabled("#devAddYes")), "… then it can be confirmed");
  await page.click("#devAddCancel");
  await page.check("input[name=devRole][value=access]");
  await page.click("#devAddBtn"); await visible(page, "devAddConfirm");
  check((await page.evaluate(() => document.activeElement.id)) === "devAddCancel" && /Computer ufficio/.test(await page.textContent("#devAddText")) && /accesso/.test(await page.textContent("#devAddText")),
    "authorizing a computer asks for a confirmation that names it and its role, with Cancel focused");
  check((await page.locator("#devAddConfirm #devKeyPw").count()) === 1, "the password field is inside the confirmation");
  sent.length = 0;
  await page.fill("#devKeyPw", PW); await page.click("#devAddYes");
  await page.waitForFunction(() => /autorizzato/.test(document.querySelector("#devMsg").textContent), null, { timeout: 30000 });
  const addOp = sent.find((x) => x[0] === "relay")[1];
  const addCheck = UPRelay.check(addOp.payload, { signer: code, chainId: 42 });
  check(addCheck.ok && addCheck.items[0].op === "addDevice" && addCheck.items[0].address === NEWPC && addCheck.items[0].role === "access" && addCheck.items[0].name === "Computer ufficio" && addCheck.items[0].length === 3 &&
    ethers.recoverAddress(UPRelay.digest({ chainId: 42, keyManager: KMADDR, nonce: 7n, validity: BigInt(addOp.validity), payload: addOp.payload }), addOp.signature) === code,
    "the new computer's code (typed in groups, lower case) is authorized as access, signed by this computer's key");
  page.once("dialog", (d) => d.dismiss());
  await page.click("#devList button"); await visible(page, "devRevokeConfirm");
  check(/Vecchio PC/.test(await page.textContent("#devRevokeText")) && (await page.evaluate(() => document.activeElement.id)) === "devRevokeCancel", "revoking asks for a confirmation that names the computer, with Cancel focused");
  sent.length = 0;
  await page.fill("#devKeyPw", PW); await page.click("#devRevokeYes");
  await page.waitForFunction(() => /non ha più accesso/.test(document.querySelector("#devMsg").textContent), null, { timeout: 30000 });
  const rmOp = sent.find((x) => x[0] === "relay")[1];
  check(rmOp.payload.toLowerCase() === UPRelay.removeDevice({ list: [URDA, code, OTHER], address: OTHER }).toLowerCase(), "revoking sends the removal of that computer from the account's list");
  check(await page.isHidden("#devChanges"), "the changes made from this computer are not shown as news");
  // ---- adding a phone: the pairing (answered here as the service does), the QR, the 4-digit code, the authorization
  const PHONE_KEY = ethers.Wallet.createRandom().address, PID = "0x" + "5a".repeat(32), PTOKEN = "ab".repeat(32);
  let phoneAnswered = false; const pairSeen = [];
  await ctx.route("https://account.chainintegrate.it/api/pair", (r) => {
    const b = JSON.parse(r.request().postData()); pairSeen.push(b);
    const body = b.op === "open" ? { id: PID, token: PTOKEN, account: UP, expires: new Date(Date.now() + 300000).toISOString() }
      : phoneAnswered ? { state: "answered", address: PHONE_KEY } : { state: "waiting" };
    r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  });
  check((await page.textContent("#extVersion")) === "Estensione ChainIntegrate Account, versione " + JSON.parse(fs.readFileSync(path.join(EXT, "manifest.json"))).version, "the footer shows the extension's version");
  check(await page.isVisible("#phoneAddBox") && (await page.textContent("#phoneAddBox summary")) === "Aggiungi un telefono" && await page.isHidden("#phoneGet"), "\"Add a phone\" is shown to administrators; no download link while the service names no app");
  const APK = "https://github.com/ChainIntegrate/up-onboarding/releases/download/android-v0.1.5/chainintegrate-account-0.1.5.apk";
  await ctx.route("https://account.chainintegrate.it/api/health", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, network: "lukso", android: { version: "0.1.5", download: APK, sha256: "ab".repeat(32) } }) }));
  await page.reload(); await visible(page, "pDevices"); await page.waitForFunction(() => !document.querySelector("#phoneGet").hidden, null, { timeout: 15000 });
  check((await page.getAttribute("#phoneGet a", "href")) === APK && /ChainIntegrate Account 0\.1\.5/.test(await page.textContent("#phoneGet")), "\"Add a phone\" links the Android app's latest APK, as the service names it");
  await ctx.unroute("https://account.chainintegrate.it/api/health");
  await page.click("#phoneAddBox summary");
  await page.click("#phoneQrBtn");
  check(/Scrivi un nome per il telefono/.test(await page.textContent("#devMsg")), "adding a phone: a name is needed");
  await page.fill("#phoneName", "Telefono Mario"); await page.click("#phoneQrBtn"); await visible(page, "phonePair");
  const qrSrc = await page.getAttribute("#phoneQr", "src");
  const qrWant = await page.evaluate(([id, up]) => { const q = qrcode(0, "M"); q.addData(UPPair.link({ base: "https://account.chainintegrate.it", id, account: up })); q.make(); return q.createDataURL(4, 2); }, [PID, UP]);
  check(pairSeen[0].op === "open" && pairSeen[0].account === UP && /^data:image\/gif;base64,/.test(qrSrc) && qrSrc === qrWant,
    "adding a phone: a pairing for the account, its link shown as a QR (https://account.chainintegrate.it/telefono#pair=…)");
  await new Promise((r) => setTimeout(r, 2500));
  check(pairSeen.some((b) => b.op === "wait" && b.id === PID && b.token === PTOKEN) && await page.isHidden("#devAddConfirm"), "… waiting for the phone, with the extension's token");
  phoneAnswered = true;
  await visible(page, "devAddConfirm");
  const pin = UPPair.code(PID, PHONE_KEY);
  check(await page.isHidden("#phonePair") && (await page.locator("#phoneAddBox #devAddConfirm").count()) === 1 && (await page.textContent("#devAddText")).includes(pin) &&
    /Telefono Mario/.test(await page.textContent("#devAddText")) && /accesso/.test(await page.textContent("#devAddText")), "the phone answered: the confirmation names it, with the 4-digit code to compare (" + pin + ")");
  check(await page.isVisible("#devPairAckRow") && await page.isDisabled("#devAddYes"), "… confirmed only after ticking \"the phone shows the same code\"");
  await page.check("#devPairAck");
  sent.length = 0;
  await page.fill("#devKeyPw", PW); await page.click("#devAddYes");
  await page.waitForFunction(() => /Telefono Mario è autorizzato/.test(document.querySelector("#devMsg").textContent), null, { timeout: 30000 });
  const phOp = sent.find((x) => x[0] === "relay")[1], phCheck = UPRelay.check(phOp.payload, { signer: code, chainId: 42 });
  check(phCheck.ok && phCheck.items[0].op === "addDevice" && phCheck.items[0].address === PHONE_KEY && phCheck.items[0].role === "access" && phCheck.items[0].name === "Telefono Mario",
    "the phone is authorized as access with its key's address from the pairing");
  // the QR can be cancelled, and the box's confirmation goes back for a computer
  phoneAnswered = false;
  await page.fill("#phoneName", "Altro telefono"); await page.click("#phoneQrBtn"); await visible(page, "phonePair");
  await page.click("#phoneQrCancel");
  check(await page.isHidden("#phonePair"), "the QR can be cancelled");
  await ctx.unroute("https://account.chainintegrate.it/api/pair");
  // ---- the recovery stick: a recovery key of its own, an administrator, only in the file for the USB stick
  check(await page.isVisible("#pRecovery") && /non hai ancora creato una chiavetta di recupero/.test(await page.textContent("#recState")), "the recovery stick: offered to administrators, none yet");
  await page.click("#recMakeBox summary");
  await page.fill("#recPw", "corta"); await page.fill("#recPw2", "corta"); await page.click("#recMakeBtn");
  check(/password/i.test(await page.textContent("#recMsg")), "the recovery password follows the password rule");
  await page.fill("#recPw", RECPW); await page.fill("#recPw2", RECPW); await page.fill("#recKeyPw", PW);
  // the system's window to choose the stick, simulated with a folder of the browser's own storage (the same API)
  await page.evaluate(() => { window.showDirectoryPicker = async () => { throw new DOMException("cancelled", "AbortError"); }; });
  sent.length = 0;
  await page.click("#recMakeBtn");
  await page.waitForFunction(() => /Scelta della chiavetta annullata/.test(document.querySelector("#recMsg").textContent));
  check(!sent.length, "no stick chosen: nothing changes on the account");
  await page.evaluate(STICK);
  await page.click("#recMakeBtn");
  await page.waitForFunction(() => /Chiavetta di recupero pronta/.test(document.querySelector("#recMsg").textContent), null, { timeout: 60000 });
  const onStick = await page.evaluate(async () => { const d = await (await navigator.storage.getDirectory()).getDirectoryHandle("stick"); const out = {}; for await (const [n, h] of d.entries()) out[n] = await (await h.getFile()).text(); return out; });
  const recName = Object.keys(onStick).find((n) => /^ChainIntegrate-recupero-[\w-]+-\d{4}-\d{2}-\d{2}\.json$/.test(n));
  check(!!recName && /chiave di recupero dell'account ChainIntegrate/.test(onStick["LEGGIMI.txt"] || "") && (await page.textContent("#recMsg")).includes(recName),
    "the recovery stick: the key is written on the stick chosen (with a LEGGIMI.txt), read back and checked");
  recFile = path.join(OUT, "recovery.json"); fs.writeFileSync(recFile, onStick[recName]);
  const recJson = JSON.parse(onStick[recName]), recInfo = K.readBackupInfo(recJson);
  recAddr = ethers.getAddress(recInfo.record.address);
  const recOp = UPRelay.check(sent.find((x) => x[0] === "relay")[1].payload, { signer: code, chainId: 42 });
  check(recInfo.purpose === "recovery" && recInfo.account.address === UP && recOp.ok && recOp.items[0].op === "addDevice" && recOp.items[0].address === recAddr && recOp.items[0].role === "admin" && recOp.items[0].name === "Chiavetta di recupero",
    "the recovery key is a key of its own, added as an administrator named \"Chiavetta di recupero\"; the file names the account and its purpose");
  check((await K.open(recInfo.record, { password: RECPW })).length === 32 && !JSON.stringify(await page.evaluate(() => chrome.storage.local.get(null))).includes(recJson.key.ct) &&
    (await page.evaluate(() => chrome.storage.local.get("account"))).account.recovery.address === recAddr, "it opens only with the recovery password, and stays on no computer (only its address is remembered)");
  devAnswer = { ...devAnswer, keys: [...devAnswer.keys, recAddr], devices: [...devAnswer.devices, { address: recAddr, name: "Chiavetta di recupero", role: "admin" }] };
  await page.reload(); await visible(page, "pRecovery");
  await page.waitForFunction(() => /Chiavetta di recupero creata il/.test(document.querySelector("#recState").textContent));
  check(!/ultimo controllo: mai/.test(await page.textContent("#recState")), "its state: created, checked when written");
  await page.evaluate(() => { window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle("empty", { create: true }); });
  await page.click("#recCheckBox summary");
  await page.fill("#recCheckPw", RECPW); await page.click("#recCheckBtn");
  await page.waitForFunction(() => /non c'è una chiave di recupero ChainIntegrate/.test(document.querySelector("#recMsg").textContent));
  check(true, "checking a stick without the key: it says so");
  await page.evaluate(STICK);
  await page.click("#recCheckBtn");
  await page.waitForFunction(() => /si apre ed è una chiave del tuo account/.test(document.querySelector("#recMsg").textContent));
  check(!!(await page.evaluate(() => chrome.storage.local.get("account"))).account.recovery.checkedAt, "checking the stick: it opens and is a key of the account; the check is remembered");
  await page.evaluate(() => chrome.storage.local.get("account").then(({ account }) => chrome.storage.local.set({ account: { ...account, recovery: { ...account.recovery, checkedAt: "2026-01-01T10:00:00Z" } } })));
  await page.reload(); await visible(page, "pRecovery");
  await page.waitForFunction(() => /più di 6 mesi/.test(document.querySelector("#recState").textContent));
  check(true, "a check older than 6 months: a reminder to check the stick again");
  // a computer authorized elsewhere since the last opening: shown until "Seen"
  const INTRUDER = ethers.Wallet.createRandom().address;
  const devBefore = devAnswer;
  devAnswer = { ...devAnswer, keys: [...devAnswer.keys, INTRUDER], devices: [...devAnswer.devices, { address: INTRUDER, name: "Assistenza", role: "admin" }] };
  await page.reload(); await visible(page, "pDevices");
  await page.waitForFunction(() => !document.querySelector("#devChanges").hidden, null, { timeout: 15000 });
  const news = await page.textContent("#devChanges");
  check(/Assistenza/.test(news) && /amministratore/.test(news) && !/Vecchio PC/.test(news), "a computer authorized from elsewhere since the last opening is shown (audit U-10)" + ` [${news.slice(0, 120)}]`);
  await page.click("#devChangesOk");
  await page.reload(); await visible(page, "pDevices"); await page.waitForTimeout(800);
  check(await page.isHidden("#devChanges"), "… until \"Seen\"");
  devAnswer = devBefore;
  // an access computer whose allowed operations are not today's (an access of 0.5.x, or a new operation): "Update"
  devAnswer = { ...devAnswer, devices: [devAnswer.devices[0], { ...devAnswer.devices[1], update: true }] };
  await page.reload(); await visible(page, "pDevices");
  await page.waitForFunction(() => /da aggiornare per i nuovi servizi/.test(document.querySelector("#devList").textContent));
  check((await page.locator("#devList button", { hasText: "Aggiorna" }).count()) === 1, "an access to bring up to date is shown as such, with \"Update\" for an administrator");
  sent.length = 0;
  await page.fill("#devKeyPw", PW); await page.locator("#devList button", { hasText: "Aggiorna" }).click();
  await page.waitForFunction(() => /è aggiornato/.test(document.querySelector("#devMsg").textContent), null, { timeout: 30000 });
  const upOp = sent.find((x) => x[0] === "relay")[1];
  check(upOp.payload.toLowerCase() === UPRelay.updateDevice({ address: OTHER, chainId: 42 }).toLowerCase() && UPRelay.check(upOp.payload, { signer: code, chainId: 42 }).items[0].op === "updateDevice",
    "\"Update\" sends that computer's permissions and allowed operations as the catalog's of today");
  devAnswer = { ...devAnswer, devices: [devAnswer.devices[0], { ...devAnswer.devices[1], update: false }] };
  // an access computer: no profile change, no authorizing or revoking
  devAnswer = { ...devAnswer, role: "access" };
  await page.reload(); await visible(page, "pDevices");
  await page.waitForFunction(() => document.querySelector("#devAddBox").hidden);
  check((await page.locator("#devList button").count()) === 0 && !(await page.isVisible("#eProfileBox")) && !(await page.isVisible("#eProfileBtn")),
    "an access computer sees the list, cannot authorize, revoke or change the profile");
  devAnswer = { ...devAnswer, role: "admin" };
  await page.reload(); await visible(page, "pDevices");

  // ---- a project's page (provider.js, bridge.js, background.js, confirm.js); the network and the service answered here
  const REG = ethers.Wallet.createRandom().address, NOTREG = ethers.Wallet.createRandom().address;
  const PROJ = "https://traceability.chainintegrate.it";
  const SITE_HTML = "<!doctype html><title>project</title><script>window.got = []; window.addEventListener('eip6963:announceProvider', (e) => window.got.push(e.detail)); window.dispatchEvent(new Event('eip6963:requestProvider'));</script>";
  await ctx.route(PROJ + "/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: SITE_HTML }));
  await ctx.route("https://other.chainintegrate.it/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: SITE_HTML }));
  const IS_REG = new ethers.Interface(["function isRegistry(address) view returns (bool)"]);
  // The network: ChainIntegrate's node through the service (/api/rpc), LUKSO's public node as the fallback.
  const rpcSeen = { service: 0, lukso: 0 };
  let serviceDown = false, serviceOtherChain = false;
  // The GasTrace registry's current data, as getDataBatch answers it (the confirmation window reads it for SetData).
  const GET_BATCH = new ethers.Interface(["function getDataBatch(bytes32[]) view returns (bytes[])"]);
  const regData = {};
  // This computer's permissions on the account, as the confirmation window reads them for GasTrace (administrator).
  const GET_DATA = new ethers.Interface(["function getData(bytes32) view returns (bytes)"]);
  let myPerms = ethers.zeroPadValue(ethers.toBeHex(UPRelay.ADMIN_PERMS), 32);
  const CAR_VEHICLES = "0x7dEba0721335F97c25A48ad86bB4717B1E2c8Bd4", CARTOK = ethers.id("car-1");
  const CAR_V = new ethers.Interface(["function tokenOwnerOf(bytes32) view returns (address)", "function updateRecord(bytes32,bytes32,bytes)", "function offerTransfer(bytes32,address)", "function mint(bytes32,bytes32,bytes)", "function balanceOf(address) view returns (uint256)", "function registryCount() view returns (uint256)"]);
  const CAR_FACTORY = "0x0680Cb113E7A11513E60fA970081bEC95D33C5E7";
  let carCount = 0;
  let rpcOrigins = new Set();
  const answerRpc = (who) => (r) => {
    rpcSeen[who]++;
    if (who === "service") rpcOrigins.add(r.request().headers()["origin"]);
    if (who === "service" && serviceDown) return r.fulfill({ status: 503, contentType: "application/json", body: '{"error":"upstream"}' });
    const q = JSON.parse(r.request().postData());
    let result = who === "service" ? "0x10" : "0x11";
    if (q.method === "eth_chainId") result = who === "service" && serviceOtherChain ? "0x1069" : "0x2a";
    if (q.method === "eth_call" && q.params[0].data.startsWith(GET_BATCH.getFunction("getDataBatch").selector)) {
      const [keys] = GET_BATCH.decodeFunctionData("getDataBatch", q.params[0].data);
      result = GET_BATCH.encodeFunctionResult("getDataBatch", [keys.map((k) => regData[k.toLowerCase()] || "0x")]);
    } else if (q.method === "eth_call" && q.params[0].data.startsWith(GET_DATA.getFunction("getData").selector)) {
      const [k] = GET_DATA.decodeFunctionData("getData", q.params[0].data);
      result = GET_DATA.encodeFunctionResult("getData", [ethers.getAddress(q.params[0].to) === UP && k.toLowerCase() === UPRelay.permKey(code) ? myPerms : "0x"]);
    } else if (q.method === "eth_call" && ethers.getAddress(q.params[0].to) === CAR_VEHICLES) {
      // CarTrace's vehicles: the account owns CARTOK only, and carCount cars
      if (q.params[0].data.startsWith(CAR_V.getFunction("balanceOf").selector)) result = CAR_V.encodeFunctionResult("balanceOf", [carCount]);
      else {
      const [id] = CAR_V.decodeFunctionData("tokenOwnerOf", q.params[0].data);
      if (id !== CARTOK) return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ jsonrpc: "2.0", id: q.id, error: { code: 3, message: "execution reverted", data: "0x" } }) });
      result = CAR_V.encodeFunctionResult("tokenOwnerOf", [UP]);
      }
    } else if (q.method === "eth_call" && ethers.getAddress(q.params[0].to) === CAR_FACTORY) {
      result = CAR_V.encodeFunctionResult("registryCount", [0]); // no business registers
    } else if (q.method === "eth_call") { const a = IS_REG.decodeFunctionData("isRegistry", q.params[0].data)[0]; result = ethers.zeroPadValue(a === REG ? "0x01" : "0x00", 32); }
    r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ jsonrpc: "2.0", id: q.id, result }) });
  };
  await ctx.route("https://account.chainintegrate.it/api/rpc", answerRpc("service"));
  await ctx.route("https://rpc.mainnet.lukso.network/**", answerRpc("lukso"));
  const site = await ctx.newPage();
  site.on("pageerror", (e) => check(false, "site page error: " + e.message));
  await site.goto(PROJ + "/app.html");
  await site.waitForFunction(() => window.got.length > 0, null, { timeout: 10000 });
  check(await site.evaluate(() => window.got[0].info.name === "ChainIntegrate Account" && window.got[0].info.rdns === "it.chainintegrate.account" && /^data:image\/png;base64,/.test(window.got[0].info.icon) && !window.ethereum && !window.lukso),
    "a project's page finds the extension with EIP-6963 (and nothing is set as window.ethereum or window.lukso)");
  const ask = (method, params) => site.evaluate(([m, p]) => window.got[0].provider.request({ method: m, params: p }).then((r) => ({ r }), (e) => ({ e: { code: e.code, message: e.message } })), [method, params]);
  serviceOtherChain = true;
  check((await ask("eth_blockNumber", [])).r === "0x11", "a node that says it is on another network is not used: LUKSO's public node answers (audit A15)");
  serviceOtherChain = false;
  const lukso0 = rpcSeen.lukso;
  check((await ask("eth_chainId", [])).r === "0x2a" && (await ask("eth_blockNumber", [])).r === "0x10" && rpcSeen.lukso === lukso0, "the page reads the network through the extension, from ChainIntegrate's node");
  check([...rpcOrigins].every((o) => o === `chrome-extension://${EXPECTED_ID}`) && rpcOrigins.size === 1, "the extension's readings carry its own origin, which the service requires (audit U-03)" + ` [${[...rpcOrigins]}]`);
  serviceDown = true;
  check((await ask("eth_blockNumber", [])).r === "0x11", "when ChainIntegrate's node does not answer, LUKSO's public node does");
  serviceDown = false;
  const lukso1 = rpcSeen.lukso;
  check((await ask("eth_accounts", [])).r.length === 0 && (await ask("personal_sign", ["0x01", UP])).e.code === 4100, "before connecting, no address and no signature");
  // connect: the confirmation window, Cancel focused
  let pop = ctx.waitForEvent("page");
  let pending = ask("eth_requestAccounts", []);
  let w = await pop; await w.waitForSelector("#ok:not([hidden])");
  check((await w.evaluate(() => document.activeElement.id)) === "cancel" && /traceability\.chainintegrate\.it/.test(await w.textContent("#site")), "connecting opens the extension's window, naming the site, with Cancel focused");
  await plainWords(w, "connect");
  await w.click("#ok");
  check(JSON.stringify((await pending).r) === JSON.stringify([UP]) && JSON.stringify((await ask("eth_accounts", [])).r) === JSON.stringify([UP]), "once connected the site sees the account's address");
  // the account's card in the window (shared/card.js): @name#abcd, the picture, the address; read in the background
  const TAG4 = UP.slice(2, 6).toLowerCase(), PNG_DATA = "data:image/png;base64," + fs.readFileSync(path.join(__dirname, "..", "web", "icon-192.png")).toString("base64");
  let cardAnswer = null, cardAsked = 0;
  await ctx.route("https://account.chainintegrate.it/api/profile/read", (r) => {
    const q = JSON.parse(r.request().postData());
    if (!q.card) return r.fallback();
    cardAsked++;
    if (cardAnswer === "down") return r.abort("failed");
    if (cardAnswer === "slow") return; // never answers
    r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(cardAnswer) });
  });
  const cardWindow = async (answer, until) => {
    cardAnswer = answer;
    const pop2 = ctx.waitForEvent("page");
    const p2 = ask("eth_sendTransaction", [{ from: UP, to: REG, data: TR0 }]);
    const cw = await pop2; await cw.waitForSelector("#ok:not([hidden])");
    if (until) await cw.waitForFunction(until, null, { timeout: 10000 });
    const seen = await cw.evaluate(() => ({ tag: document.querySelector("#acct .upcard-tag").textContent, addr: document.querySelector("#acct code").textContent,
      img: document.querySelector("#acct img") ? document.querySelector("#acct img").getAttribute("src") : null, none: !!document.querySelector("#acct svg.upcard-none"),
      html: document.querySelector("#acct .upcard-tag").innerHTML, bold: document.querySelectorAll("#acct .upcard-tag *").length, ok: !document.querySelector("#ok").hidden }));
    await cw.click("#cancel"); await p2;
    return seen;
  };
  const TR0 = new ethers.Interface(["function mintRawMaterialLotBatch(bytes32[],bytes[],uint256[])"]).encodeFunctionData("mintRawMaterialLotBatch", [[ethers.ZeroHash], ["0x"], [1]]);
  let cs = await cardWindow({ account: UP, readable: true, name: "rossi-srl", picture: "ipfs://bafy1", pictureData: PNG_DATA }, () => !!document.querySelector("#acct img"));
  check(cs.tag === "@rossi-srl#" + TAG4 && cs.img === PNG_DATA && cs.addr === UP, "card: the window names the account as @name#abcd, with its picture and the full address" + ` [${cs.tag}]`);
  cs = await cardWindow({ account: UP, readable: true, name: "rossi-srl", picture: null }, () => !document.querySelector("#acct img"));
  check(cs.tag === "@rossi-srl#" + TAG4 && cs.none && !cs.img, "card: an account without a picture: the neutral placeholder");
  cs = await cardWindow({ account: UP, readable: true, name: "", picture: null }, () => document.querySelector("#acct .upcard-tag").textContent.startsWith("#"));
  check(cs.tag === "#" + TAG4 && cs.none, "card: an account without a name: #abcd only");
  cs = await cardWindow({ account: UP, readable: true, name: '<b>"Rossi"</b>', picture: null }, () => /Rossi/.test(document.querySelector("#acct .upcard-tag").textContent));
  check(cs.tag === '@<b>"Rossi"</b>#' + TAG4 && cs.bold === 0 && !/<b>/.test(cs.html), "card: a name with HTML characters is shown as text");
  await page.evaluate(() => chrome.storage.local.remove("card"));
  cs = await cardWindow("slow");
  check(cs.ok && cs.addr === UP && cs.tag.endsWith("#" + TAG4) && cs.none, "card: the service not answering: the window works at once, with #abcd and the address" + ` [${cs.tag}]`);
  cs = await cardWindow("down");
  check(cs.ok && cs.addr === UP && cs.tag.endsWith("#" + TAG4), "card: the service unreachable: the same");
  await page.evaluate(() => chrome.storage.local.set({ card: { address: "0x" + "11".repeat(20), name: "altro", picture: null, data: null } }));
  cs = await cardWindow("slow");
  check(!/altro/.test(cs.tag) && cs.addr === UP, "card: a card kept for another account is not shown");
  cardAnswer = { account: UP, readable: true, name: "rossi-srl", picture: null };
  // a sign-in message of the project
  const siwe = "traceability.chainintegrate.it wants you to sign in with your Ethereum account:\n" + UP + "\n\n" +
    "[IT] Firma di conferma dalla tua Universal Profile: non si tratta di un pagamento, non costa nulla e non scrive niente sulla blockchain. Serve solo a dimostrare che sei davvero tu a chiedere questa operazione. [EN] Confirmation signature from your Universal Profile: it is not a payment, costs nothing and writes nothing on the blockchain. It only proves it's really you asking for this. [Operazione / Operation: Caricamento documento / Upload document]\n\n" +
    "URI: " + PROJ + "\nVersion: 1\nChain ID: 42\nNonce: " + "cd".repeat(32) + "\nIssued At: " + new Date().toISOString() + "\nResources:\n- " + PROJ + "/how-it-works.html";
  pop = ctx.waitForEvent("page");
  pending = ask("personal_sign", [ethers.hexlify(ethers.toUtf8Bytes(siwe)), UP]);
  w = await pop; await w.waitForSelector("#ok:not([hidden])");
  check(/caricare un documento/.test(await w.textContent("#what")) && await w.isVisible("#pw"), "a sign-in message is shown in plain words, with the password field");
  await w.click("#pw + .ui-pw-btn");
  check((await w.getAttribute("#pw", "type")) === "text", "the confirmation window's password field has the eye too");
  await w.click("#pw + .ui-pw-btn");
  await plainWords(w, "sign-in");
  await w.fill("#pw", PW); await w.click("#ok");
  const sig = (await pending).r;
  check(!!sig && ethers.recoverAddress(ethers.hashMessage(siwe), sig) === code, "the message is signed with this computer's key");
  const before = ctx.pages().length;
  check((await ask("personal_sign", [ethers.hexlify(ethers.toUtf8Bytes("Sign this to win")), UP])).e.code === 4100 && ctx.pages().length === before, "a message outside the catalog is refused, without a window");
  // an operation, sent through the service
  const TR = new ethers.Interface(["function mintRawMaterialLotBatch(bytes32[],bytes[],uint256[])"]);
  const lots = TR.encodeFunctionData("mintRawMaterialLotBatch", [[ethers.ZeroHash, ethers.id("2")], ["0x", "0x"], [1, 2]]);
  sent.length = 0;
  pop = ctx.waitForEvent("page");
  pending = ask("eth_sendTransaction", [{ from: UP, to: REG, data: lots }]);
  w = await pop; await w.waitForSelector("#ok:not([hidden])");
  check(/2 lotti di materia prima/.test(await w.textContent("#what")) && /a nome del tuo account/.test(await w.textContent("#note")), "an operation is described from its own data");
  await plainWords(w, "operation");
  await w.fill("#pw", PW); await w.click("#ok");
  check((await pending).r === "0x01", "the page receives the operation's reference");
  const op = sent.find((x) => x[0] === "relay")[1];
  const opDigest = UPRelay.digest({ chainId: 42, keyManager: KMADDR, nonce: 7n, validity: BigInt(op.validity), payload: op.payload });
  const opCheck = UPRelay.check(op.payload, { signer: code, chainId: 42 });
  check(ethers.recoverAddress(opDigest, op.signature) === code && opCheck.ok && opCheck.items[0].project === "traceability" && opCheck.items[0].target === REG, "the operation is the account's call to the registry, signed by this computer's key");
  // a registry the project did not create: refused in the window
  pop = ctx.waitForEvent("page");
  pending = ask("eth_sendTransaction", [{ from: UP, to: NOTREG, data: lots }]);
  w = await pop; await w.waitForSelector("#ok:not([hidden])");
  await w.fill("#pw", PW); await w.click("#ok");
  check((await pending).e.code === 4100 && /non risulta/.test(await w.textContent("#msg")) && rpcSeen.lukso === lukso1, "a registry not created by the project's factory is refused (checked on ChainIntegrate's node)");
  await w.close();
  // cancel
  pop = ctx.waitForEvent("page");
  pending = ask("eth_sendTransaction", [{ from: UP, to: REG, data: lots }]);
  w = await pop; await w.waitForSelector("#ok:not([hidden])");
  await w.click("#cancel");
  check((await pending).e.code === 4001, "Cancel answers the page that the request was cancelled");
  pop = ctx.waitForEvent("page");
  pending = ask("eth_sendTransaction", [{ from: UP, to: REG, data: lots }]);
  w = await pop; await w.waitForSelector("#ok:not([hidden])");
  await w.close();
  check((await pending).e.code === 4001, "closing the window cancels too");
  const admin = new ethers.Interface(["function setRegistryAdmin(address)"]).encodeFunctionData("setRegistryAdmin", [UP]);
  check((await ask("eth_sendTransaction", [{ from: UP, to: REG, data: admin }])).e.code === 4100, "ChainIntegrate's administration is refused, without a window");
  // a subdomain that is not a project
  const otherSite = await ctx.newPage();
  await otherSite.goto("https://other.chainintegrate.it/");
  await otherSite.waitForTimeout(800);
  check(await otherSite.evaluate(() => window.got.length === 0), "on a subdomain that is not a project the extension does not announce itself");
  await otherSite.close();
  // ---- GasTrace: the owner's EIP-712 requests (the registry checked on the project's factory, as on the network)
  const GT = "https://gastrace.chainintegrate.it";
  await ctx.route(GT + "/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: SITE_HTML }));
  const gt = await ctx.newPage();
  await gt.goto(GT + "/admin.html");
  await gt.waitForFunction(() => window.got.length > 0, null, { timeout: 10000 });
  const askGt = (method, params) => gt.evaluate(([m, p]) => window.got[0].provider.request({ method: m, params: p }).then((r) => ({ r }), (e) => ({ e: { code: e.code, message: e.message } })), [method, params]);
  // a request left behind by a stopped service worker (no window) does not block the site (audit U-07)
  const swk = ctx.serviceWorkers()[0];
  await swk.evaluate((o) => chrome.storage.session.set({ "req:left-behind": { rid: "left-behind", origin: o, at: Date.now() - 3600000 } }), GT);
  pop = ctx.waitForEvent("page");
  pending = askGt("eth_requestAccounts", []);
  w = await pop; await w.waitForSelector("#ok:not([hidden])"); await w.click("#ok");
  check(JSON.stringify((await pending).r) === JSON.stringify([UP]), "GasTrace: the owner's page connects to the account");
  check(!(await swk.evaluate(() => chrome.storage.session.get("req:left-behind")))["req:left-behind"], "a request left behind does not block the site, and is cleared (audit U-07)");
  const PHONE = ethers.Wallet.createRandom().address;
  const OP_TYPES = { SetOperator: [{ name: "operator", type: "address" }, { name: "enabled", type: "bool" }, { name: "nonce", type: "uint256" }, { name: "validFrom", type: "uint256" }, { name: "deadline", type: "uint256" }] };
  const opTyped = (registry) => ({ domain: { name: "GasCylinderRegistry", version: "2", chainId: 42, verifyingContract: registry },
    types: { EIP712Domain: [{ name: "name", type: "string" }, { name: "version", type: "string" }, { name: "chainId", type: "uint256" }, { name: "verifyingContract", type: "address" }], ...OP_TYPES },
    primaryType: "SetOperator", message: { operator: PHONE, enabled: true, nonce: "0", validFrom: String(Math.floor(Date.now() / 1000) - 60), deadline: String(Math.floor(Date.now() / 1000) + 600) } });
  pop = ctx.waitForEvent("page");
  const t0 = opTyped(REG); // the object signed, kept: rebuilding it later would give another deadline (audit Q-01)
  pending = askGt("eth_signTypedData_v4", [UP, JSON.stringify(t0)]);
  w = await pop; await w.waitForSelector("#ok:not([hidden])");
  check(/Autorizzare il telefono/.test(await w.textContent("#what")) && /GasTrace/.test(await w.textContent("#title")), "GasTrace: authorizing a phone is shown in plain words");
  await plainWords(w, "GasTrace");
  await w.fill("#pw", PW); await w.click("#ok");
  const opSig = (await pending).r;
  check(!!opSig && ethers.recoverAddress(ethers.TypedDataEncoder.hash(t0.domain, OP_TYPES, t0.message), opSig) === code, "GasTrace: the request is signed with this computer's key (EIP-712, as the registry checks it through the account)");
  // GasTrace's SetData, TransferOwnership: what the window says, from the request's values and the registry's data
  {
    const G = UPCatalog.GCR;
    const SD = { SetData: [{ name: "dataKeys", type: "bytes32[]" }, { name: "dataValuesHash", type: "bytes32" }, { name: "nonce", type: "uint256" }, { name: "validFrom", type: "uint256" }, { name: "deadline", type: "uint256" }] };
    const enc = "0x" + "cd".repeat(40);
    const cp1 = G.COUNTERPARTY + "11".repeat(20);
    const sdTyped = (entries, { values = true, hash = null } = {}) => {
      const keys = entries.map((e) => e[0]), vals = entries.map((e) => e[1]);
      const t = { domain: { name: "GasCylinderRegistry", version: "2", chainId: 42, verifyingContract: REG }, types: SD, primaryType: "SetData",
        message: { dataKeys: keys, dataValuesHash: hash || ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(["bytes[]"], [vals])), nonce: "1", validFrom: String(Math.floor(Date.now() / 1000) - 60), deadline: String(Math.floor(Date.now() / 1000) + 3600) } };
      if (values) t.dataValues = vals;
      return t;
    };
    const showWindow = async (typed) => {
      const pop = ctx.waitForEvent("page");
      const pending = askGt("eth_signTypedData_v4", [UP, JSON.stringify(typed)]);
      const w = await pop; await w.waitForSelector("#ok:not([hidden]), #box.warn", { timeout: 15000 });
      return { w, pending };
    };
    // No window opened for the request (a window closed just before does not count: pages are watched, not counted).
    const noWindow = async (typed) => {
      let opened = false; const seen = () => { opened = true; };
      ctx.on("page", seen);
      try { const r = await askGt("eth_signTypedData_v4", [UP, JSON.stringify(typed)]); await gt.waitForTimeout(200); return r.e && r.e.code === 4100 && !opened ? r.e.message : null; }
      finally { ctx.off("page", seen); }
    };
    const sensitive = (w) => w.evaluate(() => [...document.querySelectorAll("#what li.sensitive")].map((l) => l.textContent));
    const cases = [
      ["a new customer", [[cp1, enc]], {}, /Aggiungere 1 cliente o centro di ricarica/, false],
      ["a changed customer", [[cp1, enc]], { [cp1]: enc }, /Modificare 1 cliente o centro di ricarica/, false],
      ["a removed customer", [[cp1, "0x"]], { [cp1]: enc }, /Togliere 1 cliente o centro di ricarica/, false],
      ["the settings", [[G.SETTINGS, enc]], {}, /Impostazioni dell'azienda \(nome e mail\)/, false],
      ["the first setup", [[G.WRAP_PASSWORD, enc], [G.WRAP_RECOVERY, enc]], {}, /Preparare la cifratura dei dati del registro: password e codice di recupero \(prima volta\)/, true],
      ["a password change", [[G.WRAP_PASSWORD, enc]], { [G.WRAP_PASSWORD]: enc, [G.WRAP_RECOVERY]: enc }, /Cambiare la password dei dati/, true],
      ["a new data key (version 2)", [[G.WRAP_PASSWORD, enc], [G.WRAP_RECOVERY, enc], [G.KEY_EPOCH, ethers.zeroPadValue("0x02", 32)], [G.KEY_RING, enc]], { [G.WRAP_PASSWORD]: enc, [G.WRAP_RECOVERY]: enc }, /Cambiare la chiave dei dati: nuova password dei dati e nuovo codice di recupero/, true],
    ];
    for (const [name, entries, data, re, red] of cases) {
      for (const k of Object.keys(regData)) delete regData[k];
      Object.assign(regData, data);
      const { w, pending } = await showWindow(sdTyped(entries));
      const what = await w.textContent("#what"), note = await w.textContent("#note"), red2 = await sensitive(w);
      check(re.test(what) && /I valori sono cifrati: qui si vede il tipo di modifica, non il contenuto\./.test(what) && /Valida fino al/.test(what) &&
        /^Con questa conferma autorizzi questa modifica del registro; la registra il servizio GasTrace\.$/.test(note) && !/non cambia/.test(note) &&
        (red ? red2.length === 1 && re.test(red2[0]) : red2.length === 0), `GasTrace SetData, ${name}: described from the values and the registry's data` + ` [${what.slice(0, 90)} | ${note}]`);
      if (name === "a new customer") await plainWords(w, "GasTrace SetData");
      await w.close(); await pending;
    }
    // both wraps when already there: refused in the window, after reading the registry
    for (const k of Object.keys(regData)) delete regData[k];
    Object.assign(regData, { [G.WRAP_PASSWORD]: enc, [G.WRAP_RECOVERY]: enc });
    let sw = await showWindow(sdTyped([[G.WRAP_PASSWORD, enc], [G.WRAP_RECOVERY, enc]]));
    check(/wraps_both/.test(await sw.w.textContent("#title")) && (await sw.pending).e.code === 4100 && !(await sw.w.isVisible("#ok")), "GasTrace SetData: password and recovery code together, when already there, are refused");
    await sw.w.close();
    check(/wrap_deleted/.test(await noWindow(sdTyped([[G.WRAP_PASSWORD, "0x"]])) || ""), "GasTrace SetData: deleting the password's wrap is refused, without a window");
    check(/unknown_data_key/.test(await noWindow(sdTyped([[ethers.id("SomethingElse"), enc]])) || ""), "GasTrace SetData: an unknown data key is refused, without a window");
    check(/data_values_mismatch/.test(await noWindow(sdTyped([[cp1, enc]], { hash: ethers.id("x") })) || ""), "GasTrace SetData: values that do not match the signed hash are refused, without a window");
    for (const k of Object.keys(regData)) delete regData[k];
    sw = await showWindow(sdTyped([[cp1, enc]], { values: false }));
    const sv = await sensitive(sw.w);
    check(sv.some((x) => /Contenuto non verificabile/.test(x)) && await sw.w.isVisible("#ok"), "GasTrace SetData without the values (pages not updated yet): accepted with a highlighted warning");
    await sw.w.close(); await sw.pending;
    const TO = { TransferOwnership: [{ name: "newOwner", type: "address" }, { name: "nonce", type: "uint256" }, { name: "validFrom", type: "uint256" }, { name: "deadline", type: "uint256" }] };
    sw = await showWindow({ domain: { name: "GasCylinderRegistry", version: "2", chainId: 42, verifyingContract: REG }, types: TO, primaryType: "TransferOwnership",
      message: { newOwner: PHONE, nonce: "2", validFrom: String(Math.floor(Date.now() / 1000) - 60), deadline: String(Math.floor(Date.now() / 1000) + 3600) } });
    const tv = await sensitive(sw.w);
    check(tv.length === 1 && /Avviare la cessione del registro all'account .*: si potrà completare dopo 3 giorni; fino ad allora la puoi annullare\./.test(tv[0]), "GasTrace: handing the registry over (after 3 days, cancellable) is shown in red");
    await sw.w.close(); await sw.pending;
  }
  // from a computer with an access: GasTrace's requests are refused (an administrator's computer is needed)
  myPerms = ethers.zeroPadValue(ethers.toBeHex(UPRelay.ACCESS_PERMS), 32);
  pop = ctx.waitForEvent("page");
  pending = askGt("eth_signTypedData_v4", [UP, JSON.stringify(opTyped(REG))]);
  w = await pop; await w.waitForSelector("#box.warn", { timeout: 15000 });
  check(/solo da un computer amministratore/.test(await w.textContent("#title")) && !(await w.isVisible("#ok")) && /admin_only/.test((await pending).e.message),
    "GasTrace: from an access computer, the owner's requests are refused (audit A01 / X-01)");
  await plainWords(w, "GasTrace admin only");
  await w.close();
  myPerms = ethers.zeroPadValue(ethers.toBeHex(UPRelay.ADMIN_PERMS), 32);
  pop = ctx.waitForEvent("page");
  pending = askGt("eth_signTypedData_v4", [UP, JSON.stringify(opTyped(NOTREG))]);
  w = await pop; await w.waitForSelector("#ok:not([hidden])");
  await w.fill("#pw", PW); await w.click("#ok");
  check((await pending).e.code === 4100 && /non risulta/.test(await w.textContent("#msg")), "GasTrace: a registry not made by the project's factory is refused");
  await w.close();
  await gt.close();

  // ---- CarTrace: its sign-in, a car's operation through the service, offering a car from an administrator's computer only
  {
    const CT = "https://cartrace.chainintegrate.it";
    await ctx.route(CT + "/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: SITE_HTML }));
    const ct = await ctx.newPage();
    await ct.goto(CT + "/app.html");
    await ct.waitForFunction(() => window.got.length > 0, null, { timeout: 10000 });
    const askCt = (method, params) => ct.evaluate(([m, p]) => window.got[0].provider.request({ method: m, params: p }).then((r) => ({ r }), (e) => ({ e: { code: e.code, message: e.message } })), [method, params]);
    pop = ctx.waitForEvent("page"); pending = askCt("eth_requestAccounts", []);
    w = await pop; await w.waitForSelector("#ok:not([hidden])"); await w.click("#ok");
    check(JSON.stringify((await pending).r) === JSON.stringify([UP]), "CarTrace: the page connects to the account");
    const iat = new Date(), ctMsg = `cartrace.chainintegrate.it wants you to sign in with your Ethereum account:\n${UP}\n\nSign in to CarTrace.\n\nURI: https://cartrace.chainintegrate.it\nVersion: 1\nChain ID: 42\nNonce: ${"cd".repeat(12)}\nIssued At: ${iat.toISOString()}\nExpiration Time: ${new Date(iat.getTime() + 7 * 86400000).toISOString()}`;
    pop = ctx.waitForEvent("page"); pending = askCt("personal_sign", [ethers.hexlify(ethers.toUtf8Bytes(ctMsg)), UP]);
    w = await pop; await w.waitForSelector("#ok:not([hidden])");
    check(/Conferma che sei tu, per accedere a CarTrace/.test(await w.textContent("#what")) && /Valida fino al/.test(await w.textContent("#what")), "CarTrace: the sign-in in plain words, valid 7 days");
    await plainWords(w, "CarTrace sign-in");
    await w.fill("#pw", PW); await w.click("#ok");
    check(ethers.recoverAddress(ethers.hashMessage(ctMsg), (await pending).r) === code, "CarTrace: the sign-in is signed with this computer's key");
    // a car's operation through the service (the car is the account's: checked on the network)
    sent.length = 0;
    pop = ctx.waitForEvent("page"); pending = askCt("eth_sendTransaction", [{ from: UP, to: CAR_VEHICLES, data: CAR_V.encodeFunctionData("updateRecord", [CARTOK, ethers.id("c"), "0x12"]) }]);
    w = await pop; await w.waitForSelector("#ok:not([hidden])");
    check(/Aggiorna la scheda della tua auto/.test(await w.textContent("#what")), "CarTrace: updating a car is described");
    await plainWords(w, "CarTrace operation");
    relayDelay = 2500;
    await w.fill("#pw", PW); await w.click("#ok");
    await w.waitForSelector("#writing:not([hidden])", { timeout: 20000 });
    check(/registrando la modifica/.test(await w.textContent("#writing")), "CarTrace: while the operation is written, the confirmation window shows it over everything");
    relayDelay = 0;
    const ctRes = await pending, ctOp = sent.find((x) => x[0] === "relay");
    check(ctRes.r === "0x01" && ctOp && UPRelay.check(ctOp[1].payload, { signer: code, chainId: 42, account: UP }).ok, "CarTrace: the car's operation goes through the service");
    // a car that is not the account's: refused on confirming
    pop = ctx.waitForEvent("page"); pending = askCt("eth_sendTransaction", [{ from: UP, to: CAR_VEHICLES, data: CAR_V.encodeFunctionData("updateRecord", [ethers.id("car-2"), ethers.id("c"), "0x12"]) }]);
    w = await pop; await w.waitForSelector("#ok:not([hidden])");
    await w.fill("#pw", PW); await w.click("#ok");
    check((await pending).e.code === 4100, "CarTrace: a car that is not the account's is refused");
    await w.close();
    // from an access computer: offering a car is refused, adding one is not
    myPerms = ethers.zeroPadValue(ethers.toBeHex(UPRelay.ACCESS_PERMS), 32);
    pop = ctx.waitForEvent("page"); pending = askCt("eth_sendTransaction", [{ from: UP, to: CAR_VEHICLES, data: CAR_V.encodeFunctionData("offerTransfer", [CARTOK, NEWPC]) }]);
    w = await pop; await w.waitForSelector("#box.warn", { timeout: 15000 });
    check(/solo da un computer amministratore/.test(await w.textContent("#title")) && /admin_only/.test((await pending).e.message), "CarTrace: offering a car from an access computer is refused");
    await w.close();
    pop = ctx.waitForEvent("page"); pending = askCt("eth_sendTransaction", [{ from: UP, to: CAR_VEHICLES, data: CAR_V.encodeFunctionData("mint", [ethers.id("VIN"), ethers.id("c"), "0x12"]) }]);
    w = await pop; await w.waitForSelector("#ok:not([hidden])");
    check(/Aggiungi un'auto al tuo libretto/.test(await w.textContent("#what")), "CarTrace: adding a car from an access computer is allowed");
    await w.close(); await pending;
    // the free logbook's limit: 10 cars, no business register
    carCount = 10;
    pop = ctx.waitForEvent("page"); pending = askCt("eth_sendTransaction", [{ from: UP, to: CAR_VEHICLES, data: CAR_V.encodeFunctionData("mint", [ethers.id("VIN2"), ethers.id("c"), "0x12"]) }]);
    w = await pop; await w.waitForSelector("#ok:not([hidden])");
    await w.fill("#pw", PW); await w.click("#ok");
    const lim = await pending;
    check(lim.e && lim.e.code === 4100 && /car_limit/.test(lim.e.message) && /limite di 10 auto del libretto gratuito/.test(await w.textContent("body")), "CarTrace: the 11th car is refused, with the free logbook's limit said");
    await w.close(); carCount = 0;
    myPerms = ethers.zeroPadValue(ethers.toBeHex(UPRelay.ADMIN_PERMS), 32);
    await ct.close();
  }

  // the site listed in the extension's page, and disconnected from there
  await page.reload(); await visible(page, "sitesBox");
  check(/traceability\.chainintegrate\.it/.test(await page.textContent("#sitesList")) && /gastrace\.chainintegrate\.it/.test(await page.textContent("#sitesList")) && /cartrace\.chainintegrate\.it/.test(await page.textContent("#sitesList")), "the extension's page lists the connected sites");
  await page.click("#sitesList button"); await page.waitForFunction(() => document.querySelectorAll("#sitesList button").length === 2);
  await page.click("#sitesList button"); await page.waitForFunction(() => document.querySelectorAll("#sitesList button").length === 1);
  await page.click("#sitesList button");
  await page.waitForFunction(() => /Nessun sito/.test(document.querySelector("#sitesList").textContent));
  check((await ask("eth_accounts", [])).r.length === 0, "disconnected, the site no longer sees the address");
  await site.close();

  await ctx.unroute("https://account.chainintegrate.it/api/create");
  const stored = (await page.evaluate(() => chrome.storage.local.get("account"))).account;
  const clear = ethers.hexlify(await K.open(bk.key, { password: BK })).slice(2);
  check(stored.record.address === code && stored.record.method === "password" && !JSON.stringify(stored).includes(clear), "the stored access is encrypted and holds no clear key");
  check(ethers.hexlify(await K.open(stored.record, { password: PW })).slice(2) === clear, "the stored access opens with the computer's password");

  // a new backup copy, unlocked with the password
  await page.click("#newBackup"); await page.fill("#unlockPw", PW + "x"); await page.click("#unlockBtn");
  await page.waitForFunction(() => /sbagliata/.test(document.querySelector("#mainMsg").textContent));
  check(true, "a wrong computer password is refused");
  await page.fill("#unlockPw", PW); await page.click("#unlockBtn"); await visible(page, "sBackup");
  const file2 = await downloadBackup(page, "backup-2.json");
  await verify(page, file2, BK); await visible(page, "sMain");
  check(/funziona/.test(await msg(page, "mainMsg")), "a new backup copy is made and checked");

  // remove
  check(await page.isDisabled("#removeBtn"), "removal needs the checkbox");
  await page.check("#removeAck"); await page.click("#removeBtn");
  await visible(page, "removeConfirm");
  const focused = await page.evaluate(() => document.activeElement && document.activeElement.id);
  check(focused === "removeCancel" && (await page.evaluate(() => chrome.storage.local.get("account"))).account !== undefined && /rossi-srl/.test(await page.textContent("#removeConfirmText")),
    "removal asks for a confirmation that names the account, with Cancel focused, and removes nothing yet");
  await page.click("#removeCancel");
  check(!(await page.isVisible("#removeConfirm")) && (await page.isDisabled("#removeBtn")) && (await page.evaluate(() => chrome.storage.local.get("account"))).account !== undefined, "Cancel keeps the access");
  await page.check("#removeAck"); await page.click("#removeBtn"); await visible(page, "removeConfirm");
  await page.click("#removeYes"); await visible(page, "sWelcome");
  check((await page.evaluate(() => chrome.storage.local.get("account"))).account === undefined, "removal deletes the stored access");
  await ctx.close();

  // ---- 2. restore on a new computer
  ({ ctx, page } = await launch({ ok: true, network: "lukso", extension: { version: "9.9.9", download: "https://github.com/ChainIntegrate/up-onboarding/releases/latest" } }));
  await visible(page, "updateBox");
  check(/9\.9\.9/.test(await page.textContent("#updateText")) && (await page.getAttribute("#updateLink", "href")).startsWith("https://github.com/ChainIntegrate/"), "a newer version is announced, with the download link");
  {
    const sp = await ctx.newPage();
    await sp.addInitScript(() => {
      const m = chrome.runtime.getManifest();
      chrome.runtime.getManifest = () => ({ ...m, update_url: "https://clients2.google.com/service/update2/crx" });
      chrome.management = { getSelf: async () => ({ installType: "normal" }) };
    });
    await sp.goto(page.url());
    await sp.waitForTimeout(1500);
    check(!(await sp.isVisible("#updateBox")), "installed from the Chrome Web Store: no update notice (Chrome updates it)");
    await sp.close();
  }
  const FOUND = ethers.Wallet.createRandom().address;
  let asked = null;
  await ctx.route("https://account.chainintegrate.it/api/lookup", async (r) => { asked = JSON.parse(r.request().postData()).address; await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ up: FOUND, network: "lukso" }) }); });
  await page.click("#startRestore"); await visible(page, "sRestore");
  await page.setInputFiles("#restoreFile", recFile); await page.fill("#restorePw", RECPW); await page.click("#restoreBtn");
  await page.waitForFunction(() => /chiavetta di recupero: non diventa l'accesso/.test(document.querySelector("#restoreMsg").textContent));
  check(true, "the recovery stick's file never becomes a computer's access: restoring with it points to the right way");
  await page.setInputFiles("#restoreFile", file1); await page.fill("#restorePw", "sbagliata davvero");
  await page.click("#restoreBtn"); await page.waitForFunction(() => /sbagliata/.test(document.querySelector("#restoreMsg").textContent));
  check(true, "restore refuses a wrong password");
  await page.fill("#restorePw", BK); await page.click("#restoreBtn"); await visible(page, "sProtect");
  await page.check("input[name=how][value=password]"); await page.fill("#devPw", PW); await page.fill("#devPw2", PW);
  await page.click("#protectBtn");
  await visible(page, "sNeedBackup");
  check(asked === code && (await page.evaluate(() => chrome.storage.local.get("account"))).account.up === FOUND,
    "restoring an earlier copy (without the account): the service finds the account by its key");
  check(!(await page.isVisible("#sMain")), "and a backup copy naming the account is required before anything else");
  await ctx.close();

  // ---- 2c. a new computer added to the existing account: its own access, authorized from another computer
  ({ ctx, page } = await launch());
  let joinFound = false;
  await ctx.route("https://account.chainintegrate.it/api/lookup", (r) => (joinFound || ethers.getAddress(JSON.parse(r.request().postData()).address) === recAddr
    ? r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ up: UP, network: "lukso" }) })
    : r.fulfill({ status: 404, contentType: "application/json", body: '{"error":"not_found"}' })));
  const KM2 = ethers.Wallet.createRandom().address, joinSent = [];
  await ctx.route("https://account.chainintegrate.it/api/relay/nonce", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ account: UP, keyManager: KM2, nonce: "3", chainId: 42, time: Math.floor(Date.now() / 1000) }) }));
  await ctx.route("https://account.chainintegrate.it/api/relay", (r) => { joinSent.push(JSON.parse(r.request().postData())); joinFound = true; r.fulfill({ status: 200, contentType: "application/json", body: '{"tx":"0x02"}' }); });
  await ctx.route("https://account.chainintegrate.it/api/profile/read", (r) => r.fulfill({ status: 200, contentType: "application/json",
    body: JSON.stringify({ account: UP, name: "rossi-srl", description: "Vino", picture: null, deviceName: "Computer ufficio", role: "access", keys: [], devices: [] }) }));
  await page.click("#startJoin"); await visible(page, "sProtect");
  await page.check("input[name=how][value=password]"); await page.fill("#devPw", PW); await page.fill("#devPw2", PW);
  await page.click("#protectBtn"); await visible(page, "pJoin");
  const joinKey = (await page.evaluate(() => chrome.storage.local.get("account"))).account.record.address;
  const shown = (await page.textContent("#joinCode")).trim();
  check(shown.replace(/\s+/g, "") === joinKey && /^0x[0-9a-fA-F]{4}( [0-9a-fA-F]{4}){9}$/.test(shown) && !(await page.isVisible("#pCreate")) && joinKey !== code,
    "a new computer has its own key, protected, and shows its code in groups of 4 (no creation form; its backup once it is authorized)");
  await page.click("#joinCheck");
  await page.waitForFunction(() => /Non ancora/.test(document.querySelector("#joinMsg").textContent));
  check(true, "before the authorization the account is not found yet");
  // the recovery stick authorizes this new computer: its key signs, once, the addition of this computer's own key
  await page.click("#joinRecBox summary");
  // the stick, on this other computer: the same file in a folder chosen in the system's window
  await page.evaluate(async (text) => { const d = await (await navigator.storage.getDirectory()).getDirectoryHandle("stick", { create: true });
    const w = await (await d.getFileHandle("ChainIntegrate-recupero-rossi-srl-2026-12-20.json", { create: true })).createWritable(); await w.write(text); await w.close(); }, fs.readFileSync(recFile, "utf8"));
  await page.evaluate(STICK);
  check((await page.inputValue("#joinName")) === "Computer", "with the recovery stick this computer's name is asked");
  await page.fill("#joinName", "Portatile nuovo"); await page.fill("#joinRecPw", RECPW); await page.click("#joinRecBtn");
  await visible(page, "sNeedBackup");
  const jr = joinSent[0], jrDigest = UPRelay.digest({ chainId: 42, keyManager: KM2, nonce: 3n, validity: BigInt(jr.validity), payload: jr.payload });
  const jrCheck = UPRelay.check(jr.payload, { signer: recAddr, chainId: 42 });
  check(jr.account === UP && ethers.recoverAddress(jrDigest, jr.signature) === recAddr && jrCheck.ok && jrCheck.items[0].op === "addDevice" && jrCheck.items[0].address === joinKey && jrCheck.items[0].role === "admin" && jrCheck.items[0].name === "Portatile nuovo",
    "the recovery stick, on a new computer: its key authorizes this computer's own key as administrator, then the account is found");
  check(!JSON.stringify(await page.evaluate(() => chrome.storage.local.get(null))).includes(JSON.parse(fs.readFileSync(recFile, "utf8")).key.ct) &&
    (await page.evaluate(() => chrome.storage.local.get("account"))).account.record.address === joinKey, "the recovery key does not stay on the new computer: its access is its own key");
  check(true, "once authorized, the account is found by itself and a backup copy naming it is required");
  await ctx.close();

  // ---- 2b. restore from the copy that names the account, with the service unreachable
  ({ ctx, page } = await launch());
  await ctx.route("https://account.chainintegrate.it/api/lookup", (r) => r.abort());
  // The profile and this computer's name, read back from the account through the service (the backup has neither).
  const PIC = "bafkreidnnxnralgvfzodayh6my4dm4ztudkqktimor76hinwb2p4pt2dbi";
  let readAsked = null;
  const PIC_DATA = "data:image/png;base64," + fs.readFileSync(path.join(__dirname, "..", "web", "icon-192.png")).toString("base64");
  await ctx.route("https://account.chainintegrate.it/api/profile/read", (r) => {
    const q = JSON.parse(r.request().postData());
    if (q.card) return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ account: UP, readable: true, name: "rossi-srl", picture: "ipfs://" + PIC, pictureData: PIC_DATA }) });
    readAsked = q; r.fulfill({ status: 200, contentType: "application/json",
    body: JSON.stringify({ account: UP, name: "rossi-srl", description: "Vino toscano, dal 1950", picture: "ipfs://" + PIC, deviceName: "Portatile Simone" }) }); });
  let otherSites = 0;
  await ctx.route("https://api.universalprofile.cloud/**", (r) => { otherSites++; r.abort(); });
  await page.click("#startRestore"); await visible(page, "sRestore");
  await page.setInputFiles("#restoreFile", fileAcc); await page.fill("#restorePw", BK); await page.click("#restoreBtn"); await visible(page, "sProtect");
  await page.check("input[name=how][value=password]"); await page.fill("#devPw", PW); await page.fill("#devPw2", PW);
  await page.click("#protectBtn"); await visible(page, "pAccount");
  check((await page.textContent("#code")).trim() === code && (await page.textContent("#accountAddr")).trim() === UP, "restoring the copy that names the account finds it from the file, without the service");
  await page.waitForFunction(() => /rossi-srl/.test(document.querySelector("#accountCard").textContent), null, { timeout: 10000 });
  await page.click("#editBox summary");
  check(readAsked && readAsked.account === UP && readAsked.signer === code && (await page.inputValue("#eName")) === "rossi-srl" && (await page.inputValue("#eDesc")) === "Vino toscano, dal 1950" &&
    (await page.inputValue("#rName")) === "Portatile Simone",
    "after a restore the profile (name, description) and this computer's name are read back from the account");
  await page.waitForFunction(() => document.querySelector("#accountCard img"), null, { timeout: 10000 });
  check((await page.getAttribute("#accountCard img", "src")) === PIC_DATA && otherSites === 0 && /#/.test(await page.textContent("#accountCard .tag")),
    "… its picture from the account's card (checked by the service), never from another site");
  await ctx.close();

  // ---- 2d. the account deleted from an administrator's computer; a computer revoked, or an account deleted, elsewhere
  {
    ({ ctx, page } = await launch());
    const KM3 = ethers.Wallet.createRandom().address, OTHER2 = ethers.Wallet.createRandom().address, closed = [];
    let read = { account: UP, name: "rossi-srl", description: "Vino", picture: null, deviceName: "PC", role: "admin", company: true, keys: [code, OTHER2],
      devices: [{ address: code, name: "PC", role: "admin" }, { address: OTHER2, name: "Telefono", role: "admin" }] };
    let relayAnswer = () => ({ status: 200, body: '{"tx":"0x03"}' });
    const json = (r, status, body) => r.fulfill({ status, contentType: "application/json", body: typeof body === "string" ? body : JSON.stringify(body) });
    await ctx.route("https://account.chainintegrate.it/api/lookup", (r) => r.abort());
    await ctx.route("https://account.chainintegrate.it/api/profile/read", (r) => (read ? json(r, 200, read) : json(r, 403, { error: "unknown_account" })));
    await ctx.route("https://account.chainintegrate.it/api/relay/nonce", (r) => json(r, 200, { account: UP, keyManager: KM3, nonce: "5", chainId: 42, time: Math.floor(Date.now() / 1000) }));
    await ctx.route("https://account.chainintegrate.it/api/relay", (r) => { closed.push(JSON.parse(r.request().postData())); const a = relayAnswer(); return a ? json(r, a.status, a.body) : r.abort(); });
    const restore = async () => {
      await page.click("#startRestore"); await visible(page, "sRestore");
      await page.setInputFiles("#restoreFile", fileAcc); await page.fill("#restorePw", BK); await page.click("#restoreBtn"); await visible(page, "sProtect");
      await page.check("input[name=how][value=password]"); await page.fill("#devPw", PW); await page.fill("#devPw2", PW);
      await page.click("#protectBtn"); await visible(page, "pAccount");
    };
    const reopen = async (id) => { await page.reload(); await visible(page, id); };
    const has = async () => (await page.evaluate(() => chrome.storage.local.get("account"))).account !== undefined;
    await restore(); await visible(page, "pClose");
    check(await page.isVisible("#closeCompany") && /info@chainintegrate\.it/.test(await page.textContent("#closeCompany")) && await page.isHidden("#closeBox"), "a company's account: whom to ask, no way to delete it from here");
    read = { ...read, company: false, role: "access" };
    await reopen("pDevices"); await page.waitForFunction(() => document.querySelector("#devAddBox").hidden && /Telefono/.test(document.querySelector("#devList").textContent));
    check(await page.isHidden("#pClose"), "an access computer cannot delete the account");
    read = { ...read, role: "admin" };
    await reopen("pClose");
    for (let i = 0; i < 2; i++) { const hit = (await page.innerText("#pClose")).match(BANNED); check(!hit, `deleting the account: no crypto term${hit ? ` (found "${hit[0]}")` : ""}`); await page.click("#langToggle"); }
    // a picture over the service's 200 KB is made smaller, still PNG when transparent
    const noisy = Buffer.from(await page.evaluate(() => { const c = document.createElement("canvas"); c.width = c.height = 512; const x = c.getContext("2d"), d = x.createImageData(512, 512); for (let i = 0; i < d.data.length; i++) d.data[i] = i % 4 === 3 ? (i % 8 === 3 ? 200 : 255) : Math.random() * 256; x.putImageData(d, 0, 0); return c.toDataURL("image/png").split(",")[1]; }), "base64");
    const noisyPath = path.join(OUT, "noisy.png"); fs.writeFileSync(noisyPath, noisy);
    await page.click("#editBox summary"); await page.setInputFiles("#eAvatar", noisyPath); await page.waitForSelector("#ePrev img");
    const small = await page.getAttribute("#ePrev img", "src");
    check(noisy.length > 200 * 1024 && small.startsWith("data:image/png;") && Buffer.from(small.split(",")[1], "base64").length <= 200 * 1024, "a picture over 200 KB is made smaller, so the services can show it");
    check(await page.isDisabled("#closeBtn") && /rossi-srl/.test(await page.textContent("#closeLabel")), "deleting the account needs its name typed");
    await page.fill("#closeName", "rossi"); check(await page.isDisabled("#closeBtn"), "… the whole name");
    await page.fill("#closeName", "Rossi-srl"); await page.click("#closeBtn"); await visible(page, "closeConfirm");
    check((await page.evaluate(() => document.activeElement.id)) === "closeCancel" && /per sempre/.test(await page.textContent("#closeConfirmText")) && /rossi-srl/.test(await page.textContent("#closeConfirmText")), "… then a confirmation that names it, with Cancel focused");
    if (process.env.SHOTS) await page.locator("#pClose").screenshot({ path: process.env.SHOTS + "/ext-close.png" });
    await page.click("#closeCancel"); check(await page.isDisabled("#closeBtn") && closed.length === 0 && await has(), "Cancel deletes nothing");
    const go = async (pw) => { await page.fill("#closeName", "rossi-srl"); await page.click("#closeBtn"); await page.fill("#closePw", pw); await page.click("#closeYes"); };
    await go(PW + "x"); await page.waitForFunction(() => /sbagliata/.test(document.querySelector("#closeMsg").textContent));
    check(closed.length === 0 && await has(), "a wrong password deletes nothing");
    relayAnswer = () => ({ status: 403, body: '{"error":"not_allowed","reason":"company_account"}' });
    await go(PW); await page.waitForFunction(() => /di un'azienda/.test(document.querySelector("#closeMsg").textContent));
    relayAnswer = () => ({ status: 503, body: '{"error":"unavailable"}' });
    await go(PW); await page.waitForFunction(() => /non è stato eliminato/.test(document.querySelector("#closeMsg").textContent));
    check(await has(), "refused by the service, or not done: the access stays, and the page says why");
    closed.length = 0; relayAnswer = () => { read = null; return null; }; // the answer lost, the account closed
    await go(PW); await visible(page, "sWelcome");
    const op = closed[0];
    check(/eliminato/.test(await msg(page, "welcomeMsg")) && !(await has()) && op.payload.toLowerCase() === UPRelay.closeAccount({ list: [code, OTHER2] }).toLowerCase() &&
      ethers.recoverAddress(UPRelay.digest({ chainId: 42, keyManager: KM3, nonce: 5n, validity: BigInt(op.validity), payload: op.payload }), op.signature) === code,
      "the deletion takes every device off, signed by this computer's key; also with the answer lost, this computer then forgets the account");
    // elsewhere
    read = { account: UP, name: "rossi-srl", description: "", picture: null, deviceName: null, role: null, company: false, keys: [OTHER2], devices: [{ address: OTHER2, name: "Telefono", role: "admin" }] };
    await restore(); await visible(page, "pGone");
    check(/ha revocato questo computer/.test(await page.textContent("#goneText")) && await page.isHidden("#pDevices") && await has(), "revoked from another device: the page says so, and removes nothing by itself");
    read = null; await reopen("pGone");
    check(/eliminato da un altro dispositivo/.test(await page.textContent("#goneText")) && await has(), "deleted from another device: the page says so");
    await page.click("#goneBtn"); await visible(page, "sWelcome");
    check(!(await has()), "… and its button takes the access off this computer");
    await ctx.close();
  }

  // ---- 3. setup with the computer's lock (virtual authenticator with PRF)
  const own = JSON.parse(fs.readFileSync(path.join(EXT, "manifest.json"))).version;
  ({ ctx, page } = await launch({ ok: true, network: "lukso", extension: { version: own, download: "https://github.com/ChainIntegrate/up-onboarding/releases/latest" } }));
  await page.waitForTimeout(500);
  check(!(await page.isVisible("#updateBox")), "no update notice when the version is the latest");
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Emulation.setFocusEmulationEnabled", { enabled: true }); // headless pages have no focus, which WebAuthn requires
  await cdp.send("WebAuthn.enable");
  await cdp.send("WebAuthn.addVirtualAuthenticator", { options: { protocol: "ctap2", ctap2Version: "ctap2_1", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, hasPrf: true, automaticPresenceSimulation: true } });
  await page.bringToFront();
  await page.click("#startNew"); await visible(page, "sProtect");
  await page.click("#protectBtn");
  await Promise.race([visible(page, "sMain"), page.waitForFunction(() => document.querySelector("#protectMsg").textContent.length > 0 && !document.querySelector("#protectBtn").disabled)]);
  if (!(await page.isVisible("#sMain"))) {
    check(false, "setup with the computer's lock: " + (await msg(page, "protectMsg")));
  } else {
    const rec = (await page.evaluate(() => chrome.storage.local.get("account"))).account.record;
    check(rec.method === "secret" && rec.meta && rec.meta.credId, "setup with the computer's lock stores a passkey-protected access");
    // an account (as after its creation), so the backup panel is there
    await page.evaluate((up) => chrome.storage.local.get("account").then((x) => chrome.storage.local.set({ account: { ...x.account, up, network: "lukso", backupHasAccount: true, backupCheckedAt: new Date().toISOString() } })), ethers.Wallet.createRandom().address);
    await page.reload(); await visible(page, "sMain");
    await page.click("#newBackup"); await visible(page, "sBackup");
    const file4 = await downloadBackup(page, "backup-4.json");
    await verify(page, file4, BK); await visible(page, "sMain");
    check(JSON.parse(fs.readFileSync(file4)).key.address === rec.address, "the computer's lock unlocks the access for a new backup copy");
  }
  await page.screenshot({ path: path.join(OUT, "extension.png"), fullPage: true });
  await ctx.close();

  console.log(failures ? `${failures} check(s) failed` : "all checks passed");
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
