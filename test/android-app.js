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
    if (method === "info") return { ok: true, result: { version: "0.1.0" } };
    if (method === "health") return { ok: true, result: native.health };
    if (method === "scan") return native.scan ? { ok: true, result: native.scan } : { ok: false, error: "cancelled" };
    if (method === "get") return { ok: true, result: native.store[args.key] ?? null };
    if (method === "set") { if (args.value == null) delete native.store[args.key]; else native.store[args.key] = args.value; return { ok: true, result: true }; }
    if (method === "openUrl") { native.opened = args.url; return { ok: true, result: true }; }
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
      if (args.path === "/api/profile/read") {
        const mine = [...service.authorized].filter(([, up]) => up === body.account).map(([k]) => k);
        return reply(200, { account: body.account, name: "rossi-srl", role: mine.includes(ethers.getAddress(body.signer)) ? "access" : null, keys: mine, devices: [] });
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
  check(/Crea la chiave di questo telefono/.test(await page.textContent("#sStart")), "first start: create the phone's key");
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
  check((await page.textContent("#accAddr")) === ACCOUNT && JSON.parse(native.store.account).up === ACCOUNT && !native.store.pending, "once authorized, the account is found and remembered");
  await page.waitForFunction(() => /rossi-srl/.test(document.querySelector("#accName").textContent));
  check(/accesso all'account/.test(await page.textContent("#accRole")), "the account's name and the phone's role are shown");
  await page.click("#profileBtn");
  check(native.opened === "https://universaleverything.io/" + ACCOUNT, "the public profile opens in the phone's browser");

  // reopened: straight to the account
  await page.reload(); await visible("sMain");
  check((await page.textContent("#accAddr")) === ACCOUNT, "reopened: the account at once");

  // revoked from a computer: the app says so and goes back to linking
  service.authorized.delete(PHONE);
  await page.reload(); await visible("sPair");
  check(/non è più autorizzato/.test(await page.textContent("#msg")) && !native.store.account, "a phone revoked from a computer: said, the account forgotten, back to linking");
  service.authorized.set(PHONE, ACCOUNT); native.store.account = JSON.stringify({ up: ACCOUNT, network: "lukso" });

  // the same QR again: used
  native.store = {};
  await page.reload(); await visible("sPair");
  await page.click("#scanBtn");
  await page.waitForFunction(() => /scaduto o è già stato usato/.test(document.querySelector("#msg").textContent));
  check(true, "a QR already used: the phone says to show a new one");
  await page.click("#langToggle");
  check(/Link the phone to your account/.test(await page.textContent("#sPair")), "the language toggle works");
  // a newer release announced by the service: only a file of this repository's releases
  native.health = { ok: true, android: { version: "0.2.0", download: "https://example.com/app.apk" } };
  await page.reload(); await visible("sPair"); await page.waitForTimeout(300);
  check(await page.isHidden("#updateBox"), "an update link outside this repository's releases is not offered");
  native.health = { ok: true, android: { version: "0.2.0", download: "https://github.com/ChainIntegrate/up-onboarding/releases/download/android-v0.2.0/chainintegrate-account-0.2.0.apk" } };
  await page.reload(); await page.waitForSelector("#updateBox:not([hidden])");
  await page.click("#updateLink");
  check(/0\.2\.0/.test(await page.textContent("#updateBox")) && native.opened === native.health.android.download, "a newer version is announced, its APK opened in the phone's browser");
  check(!errors.length, "no page errors" + (errors.length ? ": " + errors.join(" | ") : ""));

  await browser.close();
  console.log(failures ? `${failures} check(s) failed` : "all checks passed");
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
