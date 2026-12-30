// The Android app's screens (android/app/src/main/assets/www) in Chromium, the native side (MainActivity.kt,
// PhoneKey.kt) and the account service answered here: creating the phone's key, joining an account by its QR (the
// pairing's answer signed by the phone's key, the 4-digit code), the account found once the computer authorized
// it, the app reopened, its version and a newer one announced. The Kotlin side itself is built and tested by
// .github/workflows/android.yml (PhoneKeyTest, Secp256k1Test).
"use strict";
const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");
const { ethers } = require("ethers");
const UPPair = require("../shared/pair.js");

const WWW = path.join(__dirname, "..", "android", "app", "src", "main", "assets", "www");
const ORIGIN = "https://appassets.androidplatform.net";
let failures = 0;
const check = (ok, label) => { console.log(`${ok ? "ok  " : "FAIL"} ${label}`); if (!ok) failures++; };

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ locale: "it-IT" });
  await ctx.route(ORIGIN + "/assets/www/**", (r) => {
    const rel = new URL(r.request().url()).pathname.replace("/assets/www/", "");
    const file = path.join(WWW, rel);
    if (!file.startsWith(WWW) || !fs.existsSync(file)) return r.fulfill({ status: 404, body: "" });
    const type = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" }[path.extname(file)];
    r.fulfill({ status: 200, contentType: type, body: fs.readFileSync(file) });
  });

  // The native side: the Keystore's secret, the camera, the store; the service's answers.
  // The phone's key lives only on the native side; the page gets its address and the pairing's signature.
  const native = { key: null, store: {}, scan: null, prompts: [], cancelNext: false, health: { ok: true, android: null } };
  const service = { pairs: new Map(), authorized: new Map(), calls: [] };
  const ACCOUNT = ethers.Wallet.createRandom().address, PID = "0x" + "77".repeat(32);
  const PNG_DATA = "data:image/png;base64," + fs.readFileSync(path.join(__dirname, "..", "web", "icon-192.png")).toString("base64");
  const TAG4 = ACCOUNT.slice(2, 6).toLowerCase();
  service.pairs.set(PID, { account: ACCOUNT, address: null });
  await ctx.exposeBinding("__native", async (_src, method, args) => {
    if (method === "status") return { ok: true, result: { exists: !!native.key, address: native.key ? native.key.address : null, hardware: native.key ? "tee" : null } };
    if (method === "create" || method === "signPair") {
      native.prompts.push([method, args]);
      if (native.cancelNext) { native.cancelNext = false; return { ok: false, error: "cancelled" }; }
      if (method === "create") { native.key = ethers.Wallet.createRandom(); return { ok: true, result: native.key.address }; }
      if (!/^0x[0-9a-f]{64}$/.test(args.id) || !ethers.isAddress(args.account)) return { ok: false, error: "bad_request" };
      return { ok: true, result: await native.key.signMessage(UPPair.answerMessage(args.id, native.key.address)) }; // PhoneKey.pairMessage
    }
    if (method === "info") return { ok: true, result: { version: "0.1.0", store: !!native.fromPlay } };
    if (method === "health") return { ok: true, result: native.health };
    if (method === "scan") return native.scan ? { ok: true, result: native.scan } : { ok: false, error: "cancelled" };
    if (method === "get") return { ok: true, result: native.store[args.key] ?? null };
    if (method === "set") { if (args.value == null) delete native.store[args.key]; else native.store[args.key] = args.value; return { ok: true, result: true }; }
    if (method === "rpc") {
      if (!native.badge) return { ok: false, error: "network" };
      return { ok: true, result: { result: ethers.AbiCoder.defaultAbiCoder().encode(["bytes32", "uint64", "uint64", "uint8", "bool"], [ethers.ZeroHash, 0, native.badge[1], native.badge[0], true]) } };
    }
    if (method === "openUrl") { native.opened = args.url; return { ok: true, result: true }; }
    if (method === "openSite") { native.site = args; return { ok: true, result: true }; }
    if (method === "post") {
      const body = JSON.parse(args.body); service.calls.push([args.path, body]);
      const reply = (status, b) => ({ ok: true, result: { status, body: JSON.stringify(b) } });
      if (args.path === "/api/pair" && body.op === "answer") {
        const p = service.pairs.get(body.id);
        if (!p) return reply(404, { error: "pair_unknown" });
        if (p.address) return reply(409, { error: "pair_used" });
        if (ethers.verifyMessage(UPPair.answerMessage(body.id, body.address), body.signature) !== ethers.getAddress(body.address)) return reply(400, { error: "bad_signature" });
        p.address = ethers.getAddress(body.address);
        return reply(200, { account: p.account });
      }
      if (args.path === "/api/lookup") { const up = service.authorized.get(ethers.getAddress(body.address)); return up ? reply(200, { up, network: "lukso" }) : reply(404, { error: "not_found" }); }
      if (args.path === "/api/profile/read" && body.card) return reply(200, { account: body.account, readable: true, name: "rossi-srl", picture: "ipfs://bafy1", pictureData: PNG_DATA });
      if (args.path === "/api/profile/read") {
        const mine = [...service.authorized].filter(([, up]) => up === body.account).map(([k]) => k);
        return reply(200, { account: body.account, name: "rossi-srl", role: mine.includes(ethers.getAddress(body.signer)) ? "access" : null, keys: mine, devices: [], projects: service.projects || null });
      }
      return reply(404, { error: "not_found" });
    }
    return { ok: false, error: "unknown_method" };
  });
  await ctx.addInitScript(() => {
    // As WebViewCompat.addWebMessageListener injects it: postMessage(string), onmessage({ data }).
    const port = { onmessage: null, postMessage(json) {
      const m = JSON.parse(json);
      window.__native(m.method, m.args).then((r) => setTimeout(() => port.onmessage && port.onmessage({ data: JSON.stringify({ id: m.id, ...r }) }), 0));
    } };
    window.Native = port;
  });

  const page = await ctx.newPage();
  const errors = []; page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  const visible = (id) => page.waitForSelector(`#${id}:not([hidden])`, { timeout: 15000 });
  await page.goto(ORIGIN + "/assets/www/index.html");
  await visible("sStart");
  check(/Ho un invito/.test(await page.textContent("#sStart")) && /Ho già un account/.test(await page.textContent("#sStart")), "first start: a new account with an invitation, or an account that exists");
  await page.waitForFunction(() => /versione 0\.1\.0/.test(document.querySelector("#appVersion").textContent));
  check(await page.isHidden("#updateBox"), "the footer shows the app's version; no update notice without a newer release");

  // the key: sealed with the Keystore's secret
  native.cancelNext = true;
  await page.click("#createBtn");
  await page.waitForFunction(() => /annullata/.test(document.querySelector("#msg").textContent));
  check(await page.isVisible("#sStart") && !native.key, "cancelled fingerprint: nothing made");
  await page.click("#createBtn"); await visible("sPair");
  const PHONE = native.key.address;
  check(native.prompts.at(-1)[0] === "create" && native.prompts.at(-1)[1].lang === "it" && !JSON.stringify(native.store).includes(native.key.privateKey.slice(2)),
    "the phone's key is made by the native side after the prompt; the page keeps no key");
  check((await page.textContent("#phoneCode")).replace(/\s/g, "") === PHONE.slice(2), "the phone's code is shown, for typing it if the camera cannot be used");

  // a QR that is not the extension's
  native.scan = "https://example.com/telefono#pair=" + PID + "&account=" + ACCOUNT;
  await page.click("#scanBtn");
  await page.waitForFunction(() => /non è quello dell'estensione/.test(document.querySelector("#msg").textContent));
  check(!service.calls.some((c) => c[0] === "/api/pair"), "a QR of another site is refused, nothing sent");

  // the extension's QR: the answer signed by the phone's key, then the code to compare
  native.scan = UPPair.link({ base: "https://account.chainintegrate.it", id: PID, account: ACCOUNT });
  await page.click("#scanBtn"); await visible("sCode");
  const ans = service.calls.find((c) => c[0] === "/api/pair")[1];
  check(native.prompts.at(-1)[0] === "signPair" && native.prompts.at(-1)[1].id === PID && native.prompts.at(-1)[1].account === ACCOUNT, "the pairing is signed by the native side, its prompt naming the account");
  check(ans.op === "answer" && ans.id === PID && ans.address === PHONE && ethers.verifyMessage(UPPair.answerMessage(PID, PHONE), ans.signature) === PHONE,
    "scanning the QR answers the pairing with the phone's address, signed by its key");
  check((await page.textContent("#pin")) === UPPair.code(PID, PHONE), "the phone shows the 4-digit code the computer shows (" + UPPair.code(PID, PHONE) + ")");
  check(/In attesa della conferma/.test(await page.textContent("#sCode")), "… waiting for the confirmation on the computer");

  // the computer confirms: the service finds the account from the phone's key
  service.authorized.set(PHONE, ACCOUNT);
  await visible("sMain");
  check(JSON.parse(native.store.account).up === ACCOUNT && !native.store.pending, "once authorized, the account is found and remembered");
  await page.waitForFunction(() => /rossi-srl/.test(document.querySelector("#homeName").textContent));
  // the home: an icon per project of the catalog, then the account
  const UPCatalog = require("../shared/catalog.js");
  const HOME = UPCatalog.PROJECTS.filter((p) => UPCatalog.mayUse(p, null)); // all but the ones given by name (UP CIE Link)
  const tiles = await page.$$eval("#tiles .tile", (b) => b.map((x) => ({ name: x.querySelector("span").textContent, img: x.querySelector("img") ? x.querySelector("img").getAttribute("src") : null })));
  check(tiles.length === HOME.length + 1 && HOME.every((p, i) => tiles[i].name === p.name && tiles[i].img && fs.existsSync(path.join(WWW, tiles[i].img))) && tiles.at(-1).name === "Account",
    "the home has an icon per project of the catalog (its logo), then the account: " + tiles.map((x) => x.name).join(", "));
  // The native side's own filter (MainActivity's SITE), read from its source: every site of the catalog passes, no other.
  const SITE = new RegExp(fs.readFileSync(path.join(__dirname, "../android/app/src/main/java/it/chainintegrate/account/MainActivity.kt"), "utf8").match(/SITE = Regex\("(.*)"\)/)[1].replace(/\\\\/g, "\\"));
  check(UPCatalog.PROJECTS.every((p) => p.sites.every((h) => SITE.test("https://" + h))) && !["https://www.birra20ventifidelity.it", "https://birra20ventifidelity.it", "https://area.birra20ventifidelity.it.evil.example", "https://xarea.birra20ventifidelity.it"].some((o) => SITE.test(o)),
    "the native side opens the catalog's sites only (the brewery's exact host, not its other pages)");
  const car = HOME.findIndex((p) => p.id === "cartrace");
  await page.click(`#tiles .tile:nth-child(${car + 1})`);
  check(native.site && native.site.url === "https://cartrace.chainintegrate.it/app/" && native.site.origins.includes("https://gastrace.chainintegrate.it") && native.site.origins.every((o) => SITE.test(o)),
    "an icon opens its site in the app, with the catalog's sites");
  await page.click("#tiles .tile:last-child"); await visible("sAccount");
  await page.waitForSelector("#accCard img", { timeout: 10000 });
  check((await page.textContent("#accCard code")) === ACCOUNT && /rossi-srl/.test(await page.textContent("#accName")) && /accesso all'account/.test(await page.textContent("#accRole")), "the account's page: its name, address and this phone's role");
  check((await page.textContent("#accCard .upcard-tag")) === "@rossi-srl#" + TAG4 && (await page.getAttribute("#accCard img", "src")) === PNG_DATA && JSON.parse(native.store.card).data === PNG_DATA,
    "the account's page: its picture (from the service, checked) and @name#abcd; the card kept on the phone");
  check(await page.isHidden("#cieBox"), "the account's page: no identity verification for an account it was not given to");
  // the sites connected on this phone (engine.js keeps them): listed, each disconnectable; another account's left out
  check(await page.isVisible("#sitesNone") && !(await page.$("#sitesList .site")), "connected sites: none yet, said");
  const CTS = "https://cartrace.chainintegrate.it", GTS = "https://gastrace.chainintegrate.it", OTHER = ethers.Wallet.createRandom().address;
  native.store.sites = JSON.stringify({ [CTS]: { account: ACCOUNT }, [GTS]: { account: ACCOUNT }, "https://supplier-trust.chainintegrate.it": { account: OTHER } });
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await page.waitForFunction(() => document.querySelectorAll("#sitesList .site").length === 2);
  check(/CarTrace.*cartrace\.chainintegrate\.it/.test(await page.textContent("#sitesList .site")) && await page.isHidden("#sitesNone"), "connected sites: back from a site, the account's ones listed with their project's name");
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/sites.png", fullPage: true });
  await page.click("#sitesList .site button");
  await page.waitForFunction(() => document.querySelectorAll("#sitesList .site").length === 1);
  check(!JSON.parse(native.store.sites)[CTS] && JSON.parse(native.store.sites)[GTS] && Object.keys(JSON.parse(native.store.sites)).length === 2 && /Scollegato: cartrace/.test(await page.textContent("#msg")),
    "connected sites: one disconnected, the others kept");
  await page.click("#profileBtn");
  check(native.opened === "https://universaleverything.io/" + ACCOUNT, "the public profile opens in the phone's browser");

  // reopened: straight to the account
  await page.click("#accBack"); await visible("sMain");
  await page.reload(); await visible("sMain");
  check((await page.$$("#tiles .tile")).length === HOME.length + 1, "reopened: the home at once");
  // the projects ChainIntegrate assigned to the account: only those on the home
  service.projects = ["cartrace"];
  await page.reload(); await visible("sMain");
  await page.waitForFunction(() => document.querySelectorAll("#tiles .tile").length === 2);
  check((await page.$$eval("#tiles .tile span", (x) => x.map((e) => e.textContent))).join() === "CarTrace,Account" && JSON.parse(native.store.projects).join() === "cartrace",
    "the home shows only the projects assigned to the account (CarTrace), and keeps them for the sites' engine");
  service.projects = ["cartrace", "birra20venti"];
  await page.reload(); await visible("sMain");
  await page.waitForFunction(() => document.querySelectorAll("#tiles .tile").length === 3);
  await page.click("#tiles .tile:nth-child(2)");
  check(!HOME.some((p) => p.id === "birra20venti") && native.site.url === "https://area.birra20ventifidelity.it/" && native.site.name === "La mia Birra20Venti" && (await page.getAttribute("#tiles .tile:nth-child(2) img", "src")) === "projects/birra20venti.png" && fs.existsSync(path.join(WWW, "projects/birra20venti.png")), "La mia Birra20Venti: only on the home of an account it was given to; it opens its own site");
  service.projects = null;
  await page.reload(); await visible("sMain");
  await page.waitForFunction((n) => document.querySelectorAll("#tiles .tile").length === n, HOME.length + 1);
  check(native.store.projects === undefined || JSON.parse(native.store.projects) === null, "… all of them again when ChainIntegrate gives them all");

  // the identity verification (UP CIE Link), given to this account: on the account's page, not on the home
  service.projects = ["cartrace", "cie-link"]; native.badge = [0, 0];
  await page.reload(); await visible("sMain");
  await page.waitForFunction(() => document.querySelectorAll("#tiles .tile").length === 2);
  await page.click("#tiles .tile:last-child"); await visible("sAccount");
  await page.waitForFunction(() => /non ancora verificata/.test(document.querySelector("#cieState").textContent));
  await page.click("#cieBtn");
  check(native.site.url === "https://up-cie-link.chainintegrate.it/collega" && native.site.project === "cie-link", "identity: on the account's page when given to the account, not on the home; it opens the verification");
  const back = () => page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  native.badge = [1, Math.floor(Date.now() / 1000) + 86400 * 400]; await back();
  await page.waitForFunction(() => /✅ Identità verificata/.test(document.querySelector("#cieState").textContent));
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/valid.png", fullPage: true });
  await page.click("#cieBtn");
  check(native.site.url.endsWith("/il-mio-bollino") && /20\d\d/.test(await page.textContent("#cieState")), "identity: back from the site, verified, with its end; the button manages it");
  native.badge = [1, Math.floor(Date.now() / 1000) - 60]; await back();
  await page.waitForFunction(() => /non è più valida/.test(document.querySelector("#cieState").textContent));
  native.badge = null; await back();
  await page.waitForFunction(() => /non si può leggere/.test(document.querySelector("#cieState").textContent));
  native.badge = [0, 0]; await back();
  await page.waitForFunction(() => /non ancora/.test(document.querySelector("#cieState").textContent));
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/none.png", fullPage: true });
  check(true, "identity: expired, not readable, not verified, each said");
  service.projects = null;

  // revoked from a computer: the app says so and goes back to linking
  service.authorized.delete(PHONE);
  await page.reload(); await visible("sPair");
  check(/non è più autorizzato/.test(await page.textContent("#msg")) && !native.store.account, "a phone revoked from a computer: said, the account forgotten, back to linking");
  service.authorized.set(PHONE, ACCOUNT); native.store.account = JSON.stringify({ up: ACCOUNT, network: "lukso" });

  // the same QR again: used
  native.store = {};
  await page.reload(); await visible("sStart");
  const prompts0 = native.prompts.length;
  await page.click("#createBtn"); await visible("sPair");
  check(native.prompts.length === prompts0, "a phone whose key exists is not asked to make it again");
  await page.click("#scanBtn");
  await page.waitForFunction(() => /scaduto o è già stato usato/.test(document.querySelector("#msg").textContent));
  check(true, "a QR already used: the phone says to show a new one");
  await page.click("#langToggle");
  check(/Link the phone to your account/.test(await page.textContent("#sPair")), "the language toggle works");
  // a newer release announced by the service: only a file of this repository's releases
  native.health = { ok: true, android: { version: "0.2.0", download: "https://example.com/app.apk", sha256: "ab".repeat(32) } };
  await page.reload(); await visible("sStart"); await page.waitForTimeout(300);
  check(await page.isHidden("#updateBox"), "an update link outside this repository's releases is not offered");
  native.health = { ok: true, android: { version: "0.2.0", download: "https://github.com/ChainIntegrate/up-onboarding/releases/download/android-v0.2.0/chainintegrate-account-0.2.0.apk" } };
  await page.reload(); await visible("sStart"); await page.waitForTimeout(300);
  check(await page.isHidden("#updateBox"), "an update without its published SHA-256 is not offered");
  native.health.android.sha256 = "ab".repeat(32);
  await page.reload(); await page.waitForSelector("#updateBox:not([hidden])");
  await page.click("#updateLink");
  await page.waitForFunction(() => /scarica l'aggiornamento/.test(document.querySelector("#msg").textContent));
  check(/0\.2\.0/.test(await page.textContent("#updateBox")) && native.opened === native.health.android.download,
    "a newer version is announced; \"Update\" opens its APK (this repository's releases) in the phone's browser, to install over the app");
  native.fromPlay = true;
  await page.reload(); await page.waitForFunction(() => /0\.1\.0/.test(document.querySelector("#appVersion").textContent));
  await page.waitForSelector("#updateBox:not([hidden])");
  await page.click("#updateLink");
  for (let i = 0; i < 50 && !/play\.google/.test(native.opened); i++) await page.waitForTimeout(20);
  check(native.opened === "https://play.google.com/store/apps/details?id=it.chainintegrate.account", "installed from Google Play: \"Update\" opens the app's page in the Play Store, never the APK");
  native.fromPlay = false;

  // ---- the engine of a project's site in the app (SiteActivity: engine.html), as the extension's background.js
  {
    const UPCatalog = require("../shared/catalog.js");
    const eng = { store: { account: JSON.stringify({ up: ACCOUNT, network: "lukso" }) }, replies: [], rpc: [], confirm: true };
    const ectx = await browser.newContext({ locale: "it-IT" });
    await ectx.route(ORIGIN + "/assets/www/**", (r) => {
      const file = path.join(WWW, new URL(r.request().url()).pathname.replace("/assets/www/", ""));
      r.fulfill({ status: 200, contentType: { ".html": "text/html", ".js": "text/javascript" }[path.extname(file)], body: fs.readFileSync(file) });
    });
    await ectx.exposeBinding("__native", async (_s, method, args) => {
      if (method === "get") return { ok: true, result: eng.store[args.key] ?? null };
      if (method === "set") { if (args.value == null) delete eng.store[args.key]; else eng.store[args.key] = args.value; return { ok: true, result: true }; }
      if (method === "confirm") { eng.asked = args; return { ok: true, result: eng.confirm }; }
      if (method === "rpc") { eng.rpc.push(args); return { ok: true, result: { result: "0x1234" } }; }
      if (method === "siteReply") { eng.replies.push(args); return { ok: true, result: true }; }
      if (method === "sign") { (eng.signs = eng.signs || []).push(args); return { ok: true, result: { result: "0xsig" } }; }
      return { ok: false, error: "unknown_method" };
    });
    await ectx.addInitScript(() => {
      const port = { onmessage: null, postMessage(json) { const m = JSON.parse(json); window.__native(m.method, m.args).then((r) => setTimeout(() => port.onmessage && port.onmessage({ data: JSON.stringify({ id: m.id, ...r }) }), 0)); } };
      window.Native = port;
    });
    const e = await ectx.newPage();
    e.on("pageerror", (x) => errors.push(x.message));
    await e.goto(ORIGIN + "/assets/www/engine.html");
    const CT = "https://cartrace.chainintegrate.it";
    let n = 0;
    const ask = async (origin, method, params = []) => {
      const id = ++n; eng.replies = eng.replies.filter((r) => r.id !== id);
      await e.evaluate((m) => Engine.request(m), { id, origin, method, params });
      await e.waitForFunction(() => true);
      for (let i = 0; i < 50 && !eng.replies.find((r) => r.id === id); i++) await new Promise((r) => setTimeout(r, 20));
      return eng.replies.find((r) => r.id === id);
    };
    check((await ask("https://evil.example", "eth_chainId")).error.code === 4100, "site: any other site gets nothing");
    check((await ask(CT, "eth_chainId")).result === "0x2a" && (await ask(CT, "eth_accounts")).result.length === 0, "site: the network; no address before the owner connects it");
    const rd = await ask(CT, "eth_call", [{ to: ACCOUNT, data: "0x8da5cb5b" }, "latest"]);
    check(rd.result === "0x1234" && eng.rpc[0].method === "eth_call", "site: a reading goes to the network through the app (the service's /api/rpc)");
    eng.confirm = false;
    check((await ask(CT, "eth_requestAccounts")).error.code === 4001 && /CarTrace/.test(eng.asked.title) && /cartrace\.chainintegrate\.it/.test(eng.asked.text), "site: connecting asks the owner (natively), naming the project; refused, nothing given");
    eng.confirm = true;
    check((await ask(CT, "eth_requestAccounts")).result[0] === ACCOUNT && (await ask(CT, "eth_accounts")).result[0] === ACCOUNT, "site: connected, it sees the account's address");
    check((await ask("https://gastrace.chainintegrate.it", "eth_accounts")).result.length === 0, "site: … only that site");
    check((await ask(CT, "eth_sendRawTransaction", ["0x00"])).error.code === 4200, "site: anything but the provider's methods is refused");
    eng.store.projects = JSON.stringify(["gas-cylinders"]);
    check(/project_not_assigned/.test((await ask(CT, "eth_accounts")).error.message), "site: a project not assigned to the account gets nothing");
    delete eng.store.projects;
    const CIE = "https://up-cie-link.chainintegrate.it";
    check(/project_not_assigned/.test((await ask(CIE, "eth_requestAccounts")).error.message), "site: the identity verification gets nothing from an account that merely has all the projects");
    eng.store.projects = JSON.stringify(["cie-link"]);
    check((await ask(CIE, "eth_requestAccounts")).result[0] === ACCOUNT, "site: … and is served for an account it was given to");
    delete eng.store.projects;
    const kept = eng.store.sites; { const s = JSON.parse(kept); delete s[CT]; eng.store.sites = JSON.stringify(s); }
    check((await ask(CT, "eth_accounts")).result.length === 0 && /^Connect /.test((await ask(CT, "personal_sign", ["0x00", ACCOUNT])).error.message), "site: disconnected on the account's page, it gets no address and its requests are refused");
    eng.store.sites = kept;
    const iat = new Date().toISOString(), exp = new Date(Date.now() + 86400000).toISOString();
    const msg = `cartrace.chainintegrate.it wants you to sign in with your Ethereum account:\n${ACCOUNT}\n\nSign in to CarTrace.\n\nURI: https://cartrace.chainintegrate.it\nVersion: 1\nChain ID: 42\nNonce: ${"ab".repeat(12)}\nIssued At: ${iat}\nExpiration Time: ${exp}`;
    const sg = await ask(CT, "personal_sign", [ethers.hexlify(ethers.toUtf8Bytes(msg)), ACCOUNT]);
    check(eng.signs && eng.signs[0].request.method === "personal_sign" && eng.signs[0].request.project === "cartrace" && sg.result === "0xsig", "site: a sign-in in the catalog goes to the signing window");
    check((await ask(CT, "personal_sign", [ethers.hexlify(ethers.toUtf8Bytes("Send me everything")), ACCOUNT])).error.code === 4100, "site: a message outside the catalog is refused at once");
    const VI = new ethers.Interface(["function setFactory(address,bool)"]);
    check((await ask(CT, "eth_sendTransaction", [{ from: ACCOUNT, to: "0x7dEba0721335F97c25A48ad86bB4717B1E2c8Bd4", data: VI.encodeFunctionData("setFactory", [ACCOUNT, true]) }])).error.message.includes("not_in_catalog"), "site: an operation outside the catalog is refused at once");
    await ectx.close();
  }

  // ---- the provider injected into a project's site (site-provider.js, its info given at injection): found as
  // GasTrace looks for the extension (EIP-6963, rdns, within 1.2 seconds), its requests through the app's channel
  {
    const pctx = await browser.newContext();
    const INFO = { uuid: "8f1f6c2e-1111-4222-8333-944455556666", name: "ChainIntegrate Account", rdns: "it.chainintegrate.account", icon: "data:image/svg+xml;base64,PHN2Zy8+" };
    const script = fs.readFileSync(path.join(WWW, "site-provider.js"), "utf8").replace("/*INFO*/null", JSON.stringify(INFO));
    await pctx.route("https://gastrace.chainintegrate.it/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>GasTrace</title>" }));
    await pctx.addInitScript(() => {
      const port = { onmessage: null, sent: [], postMessage(j) { const m = JSON.parse(j); port.sent.push(m); setTimeout(() => port.onmessage({ data: JSON.stringify({ kind: "response", id: m.id, result: m.method === "eth_chainId" ? "0x2a" : null }) }), 5); } };
      window.ChainIntegrateAccountApp = port;
    });
    await pctx.addInitScript({ content: script });
    const g = await pctx.newPage();
    await g.goto("https://gastrace.chainintegrate.it/");
    const found = await g.evaluate(() => new Promise((resolve) => {
      let f = null; const t0 = Date.now();
      window.addEventListener("eip6963:announceProvider", (ev) => { if (ev.detail.info.rdns === "it.chainintegrate.account") f = { ms: Date.now() - t0, name: ev.detail.info.name }; });
      window.dispatchEvent(new Event("eip6963:requestProvider"));
      setTimeout(() => resolve(f), 300);
    }));
    check(found && found.ms < 100 && found.name === "ChainIntegrate Account", "site: the provider is announced at once, as the projects' pages look for it (" + (found && found.ms) + " ms)");
    const cid = await g.evaluate(() => new Promise((res) => { window.addEventListener("eip6963:announceProvider", (ev) => ev.detail.provider.request({ method: "eth_chainId" }).then(res)); window.dispatchEvent(new Event("eip6963:requestProvider")); }));
    check(cid === "0x2a" && !(await g.evaluate(() => "ethereum" in window || "lukso" in window)), "site: its requests go through the app's channel; nothing set as window.ethereum or window.lukso");
    // a file the page makes itself (GasTrace's "Download data": a CSV from a blob: link): sent to the app to save
    await g.evaluate(() => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["id;nome\n1;Rossi"], { type: "text/csv" })); a.download = "clienti.csv"; a.click(); });
    await g.waitForFunction(() => window.ChainIntegrateAccountApp.sent.some((m) => m.kind === "download"));
    const dl = await g.evaluate(() => window.ChainIntegrateAccountApp.sent.find((m) => m.kind === "download"));
    check(dl.name === "clienti.csv" && dl.type === "text/csv" && Buffer.from(dl.data, "base64").toString() === "id;nome\n1;Rossi", "site: a file the page makes (blob: link with a download name) goes to the app, to be saved in Download");
    const before = await g.evaluate(() => window.ChainIntegrateAccountApp.sent.length);
    await g.evaluate(() => { const a = document.createElement("a"); a.href = "#sezione"; a.click(); });
    check((await g.evaluate(() => window.ChainIntegrateAccountApp.sent.length)) === before, "site: an ordinary link is left to the page");
    await pctx.close();
  }

  // ---- the file signed in CieSign put in the verification's page (attach-file.js), whose field and button are as in
  // UP CIE Link's page (frontend/js/app.js, stepCie)
  {
    const actx = await browser.newContext();
    await actx.route("https://**/*", (r) => r.fulfill({ status: 200, contentType: "text/html", body: '<!doctype html><div id="x"></div>' }));
    const p = await actx.newPage();
    const FILE = Buffer.concat([Buffer.from([0x30, 0x82]), Buffer.alloc(3000, 7)]);
    const run = () => p.evaluate(fs.readFileSync(path.join(WWW, "attach-file.js"), "utf8").replace("/*DATA*/", FILE.toString("base64")));
    const field = () => p.evaluate(() => {
      document.querySelector("#x").innerHTML = '<input type="file" id="p7m" accept=".p7m,application/pkcs7-mime"><button id="send" disabled>Invia</button>';
      const f = document.querySelector("#p7m"); f.addEventListener("change", () => { document.querySelector("#send").disabled = !f.files[0]; });
    });
    await p.goto("https://up-cie-link.chainintegrate.it/collega");
    check((await run()) === false, "signed file: nothing done while the page has no file field yet");
    await field();
    check((await run()) === true && await p.isEnabled("#send"), "signed file: attached by itself, the page's send button ready");
    check(Buffer.from(await p.evaluate(async () => [...new Uint8Array(await document.querySelector("#p7m").files[0].arrayBuffer())])).equals(FILE), "signed file: its bytes unchanged");
    await p.goto("https://cartrace.chainintegrate.it/"); await field();
    check((await run()) === false && (await p.evaluate(() => document.querySelector("#p7m").files.length)) === 0, "signed file: never put in another site's page");
    await actx.close();
  }

  // ---- the signing window (SignerActivity: signer.html): a project's request described, checked, signed by the
  // phone's key (natively, after the fingerprint), operations through the relay
  {
    const UPCatalog = require("../shared/catalog.js"), UPRelay = require("../shared/relay.js");
    const PHONE_W = ethers.Wallet.createRandom();
    const VEH = "0x7dEba0721335F97c25A48ad86bB4717B1E2c8Bd4", FACT = "0x0680Cb113E7A11513E60fA970081bEC95D33C5E7", KM = ethers.Wallet.createRandom().address;
    const CT = "https://cartrace.chainintegrate.it";
    const VI = new ethers.Interface(["function tokenOwnerOf(bytes32) view returns (address)", "function balanceOf(address) view returns (uint256)", "function getData(bytes32) view returns (bytes)",
      "function registryCount() view returns (uint256)", "function updateRecord(bytes32,bytes32,bytes)", "function offerTransfer(bytes32,address)", "function mint(bytes32,bytes32,bytes)", "function setFactory(address,bool)"]);
    const CAR = ethers.id("car-1");
    async function runSigner(request, { perms = UPRelay.ACCESS_PERMS, cars = 0, relayDelay = 0, cancel = false, card = null, kept = null } = {}) {
      const out = { prompts: [], posts: [], closed: false, store: {} };
      const sctx = await browser.newContext({ locale: "it-IT" });
      await sctx.route(ORIGIN + "/assets/www/**", (r) => {
        const file = path.join(WWW, new URL(r.request().url()).pathname.replace("/assets/www/", ""));
        r.fulfill({ status: 200, contentType: { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" }[path.extname(file)], body: fs.readFileSync(file) });
      });
      await sctx.exposeBinding("__native", async (_s, method, args) => {
        const ok = (result) => ({ ok: true, result });
        if (method === "request") return ok(request);
        if (method === "status") return ok({ exists: true, address: PHONE_W.address });
        if (method === "get") return ok(args.key === "account" ? JSON.stringify({ up: ACCOUNT, network: "lukso" }) : args.key === "card" && kept ? JSON.stringify(kept) : null);
        if (method === "set") { out.store[args.key] = args.value; return ok(true); }
        if (method === "rpc") {
          const [{ to, data }] = args.params, sel = data.slice(0, 10);
          if (ethers.getAddress(to) === VEH && sel === VI.getFunction("tokenOwnerOf").selector) return ok({ result: VI.encodeFunctionResult("tokenOwnerOf", [ACCOUNT]) });
          if (ethers.getAddress(to) === VEH && sel === VI.getFunction("balanceOf").selector) return ok({ result: VI.encodeFunctionResult("balanceOf", [cars]) });
          if (ethers.getAddress(to) === FACT && sel === VI.getFunction("registryCount").selector) return ok({ result: VI.encodeFunctionResult("registryCount", [0]) });
          if (ethers.getAddress(to) === ACCOUNT && sel === VI.getFunction("getData").selector) return ok({ result: VI.encodeFunctionResult("getData", [ethers.zeroPadValue(ethers.toBeHex(perms), 32)]) });
          return ok({ error: { code: 3, message: "execution reverted" } });
        }
        if (method === "signDigest") {
          out.prompts.push(args);
          if (cancel) return { ok: false, error: "cancelled" };
          return ok(PHONE_W.signingKey.sign(args.digest).serialized);
        }
        if (method === "post") {
          const body = JSON.parse(args.body); out.posts.push([args.path, body]);
          if (args.path === "/api/profile/read" && body.card) return card ? ok({ status: 200, body: JSON.stringify(card) }) : ok({ status: 503, body: "{}" });
          if (args.path === "/api/relay/nonce") return ok({ status: 200, body: JSON.stringify({ chainId: 42, keyManager: KM, nonce: "7", time: Math.floor(Date.now() / 1000) }) });
          if (args.path === "/api/relay") { if (relayDelay) await new Promise((x) => setTimeout(x, relayDelay)); return ok({ status: 200, body: JSON.stringify({ tx: "0x" + "ab".repeat(32) }) }); }
          return ok({ status: 404, body: "{}" });
        }
        if (method === "answer") { out.answer = args; return ok(true); }
        if (method === "close") { out.closed = true; return ok(true); }
        return { ok: false, error: "unknown_method" };
      });
      await sctx.addInitScript(() => {
        const port = { onmessage: null, postMessage(json) { const m = JSON.parse(json); window.__native(m.method, m.args).then((r) => setTimeout(() => port.onmessage && port.onmessage({ data: JSON.stringify({ id: m.id, ...r }) }), 0)); } };
        window.Native = port;
      });
      const w = await sctx.newPage();
      w.on("pageerror", (x) => errors.push("signer: " + x.message));
      await w.goto(ORIGIN + "/assets/www/signer.html");
      return { w, out, close: () => sctx.close() };
    }
    const base = { origin: CT, project: "cartrace", account: ACCOUNT, chainId: 42, network: "lukso" };
    const waitFor = async (f, ms = 15000) => { for (let i = 0; i < ms / 50 && !f(); i++) await new Promise((r) => setTimeout(r, 50)); };

    // the account's card in the window: @name#abcd, the picture, the address; never waited for
    const cardOf = (w) => w.evaluate(() => ({ tag: document.querySelector("#acct .upcard-tag").textContent, addr: document.querySelector("#acct code").textContent,
      img: document.querySelector("#acct img") ? document.querySelector("#acct img").getAttribute("src") : null, none: !!document.querySelector("#acct svg.upcard-none"),
      kids: document.querySelectorAll("#acct .upcard-tag *").length }));
    const signIn = { ...base, method: "personal_sign", params: [ethers.hexlify(ethers.toUtf8Bytes("x")), ACCOUNT] };
    for (const [label, card, until, want] of [
      ["with name and picture", { account: ACCOUNT, readable: true, name: "rossi-srl", picture: "ipfs://bafy1", pictureData: PNG_DATA }, "#acct img", (c) => c.tag === "@rossi-srl#" + TAG4 && c.img === PNG_DATA],
      ["without a picture", { account: ACCOUNT, readable: true, name: "rossi-srl", picture: null }, "#acct svg.upcard-none", (c) => c.tag === "@rossi-srl#" + TAG4 && c.none && !c.img],
      ["without a name", { account: ACCOUNT, readable: true, name: "", picture: null }, "#acct svg.upcard-none", (c) => c.tag === "#" + TAG4],
      ["a name with HTML characters", { account: ACCOUNT, readable: true, name: '<b>"Rossi"</b>', picture: null }, "#acct svg.upcard-none", (c) => c.tag === '@<b>"Rossi"</b>#' + TAG4 && c.kids === 0],
      ["the service not answering", null, "#acct svg.upcard-none", (c) => c.tag === "#" + TAG4 && c.none],
    ]) {
      const rc = await runSigner(signIn, { card });
      await rc.w.waitForSelector("#acct .upcard-tag"); await rc.w.waitForSelector(until);
      if (card && card.name) await rc.w.waitForFunction((n) => document.querySelector("#acct .upcard-tag").textContent.includes(n), card.name);
      const c = await cardOf(rc.w);
      check(want(c) && c.addr === ACCOUNT && await rc.w.isVisible("#cancel"), `signer card, ${label}: ${c.tag}, the full address shown`);
      await rc.close();
    }
    {
      const rc = await runSigner(signIn, { card: { account: ACCOUNT, readable: true, name: "rossi-srl", picture: "ipfs://bafy1", same: true }, kept: { address: ACCOUNT, name: "rossi-srl", picture: "ipfs://bafy1", data: PNG_DATA } });
      await rc.w.waitForSelector("#acct img");
      const asked = rc.out.posts.find((p) => p[0] === "/api/profile/read");
      check((await cardOf(rc.w)).img === PNG_DATA && asked && asked[1].have === "ipfs://bafy1", "signer card: the kept picture shown at once, not asked again");
      await rc.close();
    }

    // the sign-in: described, signed natively after the prompt
    const iat = new Date().toISOString(), exp = new Date(Date.now() + 86400000).toISOString();
    const msg = `cartrace.chainintegrate.it wants you to sign in with your Ethereum account:\n${ACCOUNT}\n\nSign in to CarTrace.\n\nURI: https://cartrace.chainintegrate.it\nVersion: 1\nChain ID: 42\nNonce: ${"cd".repeat(12)}\nIssued At: ${iat}\nExpiration Time: ${exp}`;
    let r = await runSigner({ ...base, method: "personal_sign", params: [ethers.hexlify(ethers.toUtf8Bytes(msg)), ACCOUNT] });
    await r.w.waitForSelector("#ok:not([hidden])");
    check(/Conferma che sei tu, per accedere a CarTrace/.test(await r.w.textContent("#what")) && /cartrace\.chainintegrate\.it/.test(await r.w.textContent("#site")), "signer: the sign-in described in the extension's words, with the site");
    const bodyText = await r.w.textContent("body");
    check(!/\b(blockchain|cripto\w*|crypto\w*|wallet|token\w*|gas|lyx|ethereum|transazion[ei])\b/i.test(bodyText), "signer: no crypto word on the screen");
    await r.w.click("#ok"); await waitFor(() => r.out.answer && r.out.closed);
    check(r.out.prompts[0].digest === ethers.hashMessage(msg) && /CarTrace/.test(r.out.prompts[0].text) && ethers.verifyMessage(msg, r.out.answer.result) === PHONE_W.address,
      "signer: confirmed, the phone's key signs the sign-in natively (the prompt names the project), and the site gets the signature");
    await r.close();

    // a car's operation through the relay: the car is the account's (read on the network), the window while written
    r = await runSigner({ ...base, method: "eth_sendTransaction", params: [{ from: ACCOUNT, to: VEH, data: VI.encodeFunctionData("updateRecord", [CAR, ethers.id("c"), "0x12"]) }] }, { relayDelay: 1500 });
    await r.w.waitForSelector("#ok:not([hidden])");
    check(/Aggiorna la scheda della tua auto/.test(await r.w.textContent("#what")), "signer: a car's operation described");
    await r.w.click("#ok");
    await r.w.waitForSelector("#writing:not([hidden])", { timeout: 15000 });
    check(/registrando la modifica/.test(await r.w.textContent("#writing")), "signer: while the operation is written, a window over the screen says so");
    await waitFor(() => r.out.answer);
    const rel = r.out.posts.find((x) => x[0] === "/api/relay")[1];
    const relDigest = UPRelay.digest({ chainId: 42, keyManager: KM, nonce: 7n, validity: BigInt(rel.validity), payload: rel.payload });
    check(r.out.answer.result === "0x" + "ab".repeat(32) && ethers.recoverAddress(relDigest, rel.signature) === PHONE_W.address && UPRelay.check(rel.payload, { signer: PHONE_W.address, chainId: 42, account: ACCOUNT }).ok,
      "signer: the operation goes through the relay, signed by the phone's key, and the site gets its reference");
    await r.close();

    // offering a car: an administrator's only, this phone has an access
    r = await runSigner({ ...base, method: "eth_sendTransaction", params: [{ from: ACCOUNT, to: VEH, data: VI.encodeFunctionData("offerTransfer", [CAR, PHONE_W.address]) }] });
    await waitFor(() => r.out.answer);
    check(/solo da un dispositivo amministratore/.test(await r.w.textContent("#title")) && /admin_only/.test(r.out.answer.error.message) && !r.out.prompts.length, "signer: an administrator-only request from an access phone is refused, no fingerprint asked");
    await r.close();

    // the 11th car of a free logbook
    r = await runSigner({ ...base, method: "eth_sendTransaction", params: [{ from: ACCOUNT, to: VEH, data: VI.encodeFunctionData("mint", [ethers.id("VIN"), ethers.id("c"), "0x12"]) }] }, { cars: 10 });
    await r.w.waitForSelector("#ok:not([hidden])"); await r.w.click("#ok"); await waitFor(() => r.out.answer);
    check(/limite di 10 auto del libretto gratuito/.test(await r.w.textContent("#msg")) && /car_limit/.test(r.out.answer.error.message) && !r.out.prompts.length, "signer: the 11th car is refused, with the free logbook's limit said");
    await r.close();

    // outside the catalog, and a cancelled fingerprint
    r = await runSigner({ ...base, method: "eth_sendTransaction", params: [{ from: ACCOUNT, to: VEH, data: VI.encodeFunctionData("setFactory", [ACCOUNT, true]) }] });
    await waitFor(() => r.out.answer);
    check(/non è tra le operazioni previste/.test(await r.w.textContent("#title")) && r.out.answer.error.code === 4100, "signer: an operation outside the catalog is refused");
    await r.close();
    r = await runSigner({ ...base, method: "personal_sign", params: [ethers.hexlify(ethers.toUtf8Bytes(msg)), ACCOUNT] }, { cancel: true });
    await r.w.waitForSelector("#ok:not([hidden])"); await r.w.click("#ok");
    await r.w.waitForFunction(() => /annullata/.test(document.querySelector("#msg").textContent));
    check(!r.out.answer && await r.w.isEnabled("#ok"), "signer: a cancelled fingerprint answers nothing, the confirmation can be tried again");
    await r.w.click("#cancel"); await waitFor(() => r.out.answer && r.out.closed);
    check(r.out.answer && r.out.answer.error.code === 4001 && r.out.closed, "signer: Cancel answers the site \"cancelled\" and closes");
    await r.close();
  }

  check(!errors.length, "no page errors" + (errors.length ? ": " + errors.join(" | ") : ""));
  await browser.close();
  console.log(failures ? `${failures} check(s) failed` : "all checks passed");
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
