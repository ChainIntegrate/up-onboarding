// End-to-end test of the pages on a local chain: web/index.html (the client's) and web/operator.html.
//
// A Hardhat node with LUKSO Testnet's chainId gets LUKSO's own contracts at their official addresses
// (test/fixtures/lukso-contracts.json, bytecode from LUKSO's npm packages). The page runs in Chromium; the
// CDN (ethers, same bytes as the page's integrity hash) and LUKSO's RPC are served locally, and a test wallet
// announced through EIP-6963 sends with the node's first account. Checked:
// - the page creates the UP, and its own check after the transaction passes;
// - on the new UP, a device key can change its own name but not LSP3Profile nor add a controller; an administrator can;
// - no step sends LYX to the client's keys; the request file is saved and loads back;
// - IPFS mode (the node's API answered locally) puts an ipfs:// URL in the profile; no horizontal scroll at phone width;
// - the client's page uses no crypto term, in Italian or in English.
"use strict";
const { spawn } = require("child_process");
const http = require("http");
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const { ethers } = require("ethers");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(__dirname, "out");
const RPC = "http://127.0.0.1:8545";
const PORT = 8766;
const ETHERS_FILE = path.join(ROOT, "node_modules/ethers/dist/ethers.umd.min.js");
let failures = 0;
const check = (ok, label) => { console.log(`${ok ? "ok  " : "FAIL"} ${label}`); if (!ok) failures++; };

function serveWeb() {
  const types = { ".html": "text/html", ".js": "application/javascript", ".png": "image/png", ".ico": "image/x-icon" };
  return http.createServer((req, res) => {
    const p = path.join(ROOT, "web", decodeURIComponent(new URL(req.url, "http://x").pathname));
    if (!p.startsWith(path.join(ROOT, "web")) || !fs.existsSync(p) || (fs.statSync(p).isDirectory() && !fs.existsSync(path.join(p, "index.html")))) { res.writeHead(404); return res.end(); }
    // As nginx: a folder with its page, at its address with the slash.
    if (fs.statSync(p).isDirectory()) {
      if (!req.url.split("?")[0].endsWith("/")) { res.writeHead(301, { location: new URL(req.url, "http://x").pathname + "/" }); return res.end(); }
      res.writeHead(200, { "content-type": "text/html" }); return fs.createReadStream(path.join(p, "index.html")).pipe(res);
    }
    res.writeHead(200, { "content-type": types[path.extname(p)] || "application/octet-stream" });
    fs.createReadStream(p).pipe(res);
  }).listen(PORT);
}

async function waitRpc() {
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: '{"jsonrpc":"2.0","id":1,"method":"eth_chainId","params":[]}' }); if (r.ok) return; } catch (e) { await new Promise((r) => setTimeout(r, 500)); }
  }
  throw new Error("hardhat node did not start");
}

async function newPage(browser, operator, opts = {}) {
  const page = await browser.newPage(opts);
  page.on("pageerror", (e) => check(false, "page error: " + e.message));
  await page.route("https://cdnjs.cloudflare.com/**", (r) => r.fulfill({ path: ETHERS_FILE, contentType: "application/javascript", headers: { "access-control-allow-origin": "*" } }));
  await page.route("https://rpc.testnet.lukso.network/**", async (r) => {
    const res = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: r.request().postData() });
    r.fulfill({ status: 200, body: await res.text(), headers: { "content-type": "application/json", "access-control-allow-origin": "*" } });
  });
  await page.addInitScript((op) => {
    const provider = { request: async ({ method, params }) => {
      if (method === "eth_requestAccounts" || method === "eth_accounts") return [op];
      const res = await fetch("https://rpc.testnet.lukso.network", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params: params || [] }) });
      const j = await res.json(); if (j.error) throw Object.assign(new Error(j.error.message), j.error); return j.result;
    }, on() {} };
    window.addEventListener("eip6963:requestProvider", () => window.dispatchEvent(new CustomEvent("eip6963:announceProvider", { detail: Object.freeze({ info: { uuid: "test", name: "Test wallet", icon: "", rdns: "test" }, provider }) })));
  }, operator);
  return page;
}
const idle = (page, timeout = 60000) => page.waitForFunction(() => !document.getElementById("busyToast").classList.contains("on"), null, { timeout });

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const node = spawn("npx", ["hardhat", "node", "--port", "8545"], { cwd: __dirname, stdio: "ignore", detached: true });
  const web = serveWeb();
  let browser;
  try {
    await waitRpc();
    const prov = new ethers.JsonRpcProvider(RPC);
    const fixtures = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/lukso-contracts.json")));
    for (const [addr, v] of Object.entries(fixtures)) if (addr.startsWith("0x")) await prov.send("hardhat_setCode", [addr, v.code]);
    const operator = (await prov.listAccounts())[0].address;
    const [k1, k2, k3] = [0, 1, 2].map(() => ethers.Wallet.createRandom().address);
    browser = await chromium.launch();

    // ---- on-chain profile, three keys
    const page = await newPage(browser, operator);
    await page.goto(`http://127.0.0.1:${PORT}/operator.html?network=lukso-testnet&key=${k1}&name=Office%20PC`);
    await page.fill("#pName", "cantina-esempio");
    await page.fill("#pDesc", "Vino toscano");
    await page.fill("#pTags", "vino, Toscana");
    await page.fill("#pLinks", "Sito | https://www.esempio.it");
    const png = Buffer.from(await page.evaluate(() => { const c = document.createElement("canvas"); c.width = 400; c.height = 300; const x = c.getContext("2d"); x.fillStyle = "#c33"; x.fillRect(0, 0, 400, 300); return c.toDataURL("image/png").split(",")[1]; }), "base64");
    const pngPath = path.join(OUT, "avatar.png"); fs.writeFileSync(pngPath, png);
    await page.setInputFiles("#pAvatar", pngPath);
    await page.click("#addCtrl"); await page.click("#addCtrl");
    const rows = page.locator(".ctrl-row");
    await rows.nth(1).locator(".c-addr").fill(k2); await rows.nth(1).locator(".c-role").selectOption("admin");
    await rows.nth(2).locator(".c-addr").fill(k3); await rows.nth(2).locator(".c-role").selectOption("device");
    await page.click("#connectBtn"); await idle(page);
    await page.click("#previewBtn"); await idle(page);
    const preview = await page.textContent("#previewStatus");
    const up = (preview.match(/0x[0-9a-fA-F]{40}/g) || [])[0], km = (preview.match(/0x[0-9a-fA-F]{40}/g) || [])[1];
    check(!!up && !!km, "prepare computes the UP and Key Manager addresses");
    await page.check("#ackCreate");
    await page.click("#createBtn"); await page.waitForTimeout(300); await idle(page);
    const log = await page.innerText("#log");
    check(/✅ (Check passed|Controllo superato)/.test(log), "the page's check after creation passes" + (/✅ (Check passed|Controllo superato)/.test(log) ? "" : "\n" + log));
    check((await prov.getCode(up)) !== "0x", "the UP has code");

    // ---- the permissions on the new UP
    const upI = new ethers.Interface(["function setData(bytes32,bytes)"]);
    const kmI = new ethers.Interface(["function execute(bytes) payable returns (bytes)"]);
    const LSP3 = "0x5ef83ad9559033e6e941db7d7c495acdce616347d28e90c7ce47cbfcfcad3bc5";
    const permKey = () => "0x4b80742de2bf82acb3630000" + ethers.Wallet.createRandom().address.slice(2).toLowerCase();
    const as = async (who, key, val) => {
      await prov.send("hardhat_impersonateAccount", [who]); await prov.send("hardhat_setBalance", [who, "0x1000000000000000000"]);
      try { await (await new ethers.JsonRpcSigner(prov, who).sendTransaction({ to: km, data: kmI.encodeFunctionData("execute", [upI.encodeFunctionData("setData", [key, val])]) })).wait(); return true; } catch (e) { return false; }
    };
    check(!(await as(k3, LSP3, "0x1234")), "a device key cannot change the profile (LSP3Profile)");
    check(await as(k3, "0x344e172b69e28979f8df0000" + k3.slice(2).toLowerCase(), ethers.hexlify(ethers.toUtf8Bytes("Telefono"))), "a device key can change its own name on the account");
    check(!(await as(k3, permKey(), ethers.zeroPadValue("0x7f3f06", 32))), "a device key cannot add a controller");
    check(await as(k2, permKey(), ethers.zeroPadValue("0x200000", 32)), "an administrator can add a controller");

    // ---- the request file
    check((await page.locator("#fundBtn, #fundAmount").count()) === 0, "no step sends LYX to the client's keys (they pay nothing, audit X-01)");
    const [dl] = await Promise.all([page.waitForEvent("download"), page.click("#saveDraft")]);
    const reqPath = path.join(OUT, "request.json"); await dl.saveAs(reqPath);
    const req = JSON.parse(fs.readFileSync(reqPath));
    check(req.kind === "chainintegrate-up-create" && req.controllers.length === 3 && !!req.images.avatar, "the request file holds profile, image and keys");
    const again = await newPage(browser, operator);
    await again.goto(`http://127.0.0.1:${PORT}/operator.html`);
    await again.setInputFiles("#draftFile", reqPath);
    await again.waitForFunction(() => document.querySelectorAll(".ctrl-row").length === 3);
    check((await again.inputValue("#pName")) === "cantina-esempio" && (await again.inputValue("#pLinks")) === "Sito | https://www.esempio.it/" &&
      (await again.locator(".ctrl-row").nth(2).locator(".c-role").inputValue()) === "device" && (await again.locator("#avatarPrev img").count()) === 1,
      "a saved request loads back into the page");
    await again.close();
    await page.screenshot({ path: path.join(OUT, "desktop.png"), fullPage: true });

    // ---- the client's page: no crypto words, in either language
    const client = await newPage(browser, operator);
    // opened from an invitation link: the code after "#" (never sent to the server), shown with "Copy"
    await client.goto(`http://127.0.0.1:${PORT}/index.html#invito=abcd-efgh-jk2n`);
    check(await client.isVisible("#invitePanel") && (await client.textContent("#inviteCode")) === "ABCD-EFGH-JK2N", "an invitation link shows its code on the client's page");
    const BANNED = /\b(blockchain|block chain|cripto\w*|crypto\w*|wallet|token\w*|gas|lyx\w*|lukso|ethereum|ether|eth|bitcoin|btc|nft\w*|ipfs|universal profile|up|web3|smart contract|chiav[ei] privat[ae]|private key|seed|mining|minare|transazion[ei]|transactions?|on-?chain|dapp|ledger|metamask)\b/i;
    for (const lang of ["it", "en"]) {
      if ((await client.evaluate(() => document.documentElement.lang)) !== lang) await client.click("#langToggle");
      await client.evaluate(() => document.querySelectorAll("details").forEach((d) => { d.open = true; }));
      const words = await client.evaluate(() => [document.title, document.body.innerText,
        ...[...document.querySelectorAll("meta[name=description], meta[property^=og]")].map((m) => m.content)].join("\n"));
      const hit = words.match(BANNED);
      check(!hit, `the client's page in ${lang} has no crypto term${hit ? ` (found "${hit[0]}")` : ""}`);
      check(/backup/i.test(words) && /(ChainIntegrate)/.test(words), `the client's page in ${lang} explains the backup copy`);
    }
    for (const bad of ["#invito=<b>x</b>", "#invito=ABCD-EFGH", "#other=ABCD-EFGH-JKMN", ""]) {
      await client.goto(`http://127.0.0.1:${PORT}/index.html?x=${Math.random()}${bad}`);
      check(!(await client.isVisible("#invitePanel")), `no invitation panel without a valid code (${bad || "no link"})`);
    }
    await client.close();

    // on an Android phone the app's steps come before the computer's
    for (const [name, ua, first] of [["an Android phone", "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/143.0.0.0 Mobile Safari/537.36", "phonePanel"], ["a computer", undefined, "computerPanel"]]) {
      const c = await browser.newContext({ userAgent: ua, viewport: { width: first === "phonePanel" ? 390 : 1200, height: 800 } }), p = await c.newPage();
      await p.goto(`http://127.0.0.1:${PORT}/index.html?lang=it#invito=ABCD-EFGH-JK2N`);
      check((await p.evaluate(() => document.querySelector("#computerPanel, #phonePanel").id)) === first && await p.isVisible("#apk") && await p.isVisible("#installLink") && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `the client's page on ${name}: its own steps first, the other way below`);
      if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/client-${first}.png`, fullPage: true });
      await c.close();
    }

    // ---- the guide: every section in both languages, no crypto term, linked from the client's page
    {
      const g = await browser.newPage();
      g.on("pageerror", (e) => check(false, "guide page error: " + e.message));
      await g.goto(`http://127.0.0.1:${PORT}/index.html`);
      check((await g.getAttribute("a.cta[href='guida.html']", "href")) === "guida.html", "the client's page links the guide");
      await g.goto(`http://127.0.0.1:${PORT}/guida.html?lang=it`);
      for (const lang of ["it", "en"]) {
        if ((await g.evaluate(() => document.documentElement.lang)) !== lang) await g.click("#langToggle");
        const words = await g.evaluate(() => [document.title, document.body.innerText].join("\n"));
        const hit = words.match(BANNED);
        check(!hit, `the guide in ${lang} has no crypto term${hit ? ` (found "${hit[0]}")` : ""}`);
        check((await g.locator("#toc li").count()) === 16 && (await g.locator("#sections h2").count()) === 16 && /ChainIntegrate Account/.test(words), `the guide in ${lang}: 16 sections and their index`);
        await g.evaluate(() => document.querySelectorAll("figure img").forEach((i) => { i.loading = "eager"; }));
        await g.waitForFunction(() => [...document.querySelectorAll("figure img")].every((i) => i.complete), null, { timeout: 10000 });
        const imgs = await g.evaluate(() => [...document.querySelectorAll("figure img")].map((i) => [i.getAttribute("src"), i.naturalWidth]));
        check(imgs.length === 18 && imgs.every(([, w]) => w > 300), `the guide in ${lang}: its 18 screenshots load` + ` [${imgs.filter(([, w]) => !w).map(([s]) => s).join(", ")}]`);
        check(imgs.every(([src]) => src.startsWith(`guide/${lang}/`)), `the guide in ${lang}: the screenshots in its language`);
      }
      await g.close();
    }

    // ---- the invitations page (ChainIntegrate only): sign in with a wallet, make an invitation and its message,
    // ---- the demo account's page for Google's reviewers (web/demo.html); the service answered here (test/creator.js)
    {
      const dg = await browser.newPage();
      dg.on("pageerror", (e) => check(false, "demo page error: " + e.message));
      const DEMO = "0xC335aFd1d95fA790DE419e9BCe482d9B8BC1D773", DID = "0x" + "5a".repeat(32);
      let waits = 0, off = false;
      await dg.route(`http://127.0.0.1:${PORT}/api/pair`, (r) => {
        const b = JSON.parse(r.request().postData());
        const ok = (x) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(x) });
        if (b.op === "demo") return off ? r.fulfill({ status: 404, contentType: "application/json", body: '{"error":"demo_off"}' })
          : ok({ id: DID, token: "ab".repeat(32), account: DEMO, link: `https://account.chainintegrate.it/telefono#pair=${DID}&account=${DEMO}`, expires: new Date(Date.now() + 300000).toISOString() });
        if (b.op === "wait") { waits++; return ok({ state: waits < 2 ? "waiting" : waits < 3 ? "linking" : "linked" }); }
      });
      await dg.goto(`http://127.0.0.1:${PORT}/demo.html`);
      await dg.waitForSelector("#qr:not([hidden])");
      check(/demo account/.test(await dg.textContent("h1")) && (await dg.locator("#steps li").count()) === 4 && (await dg.getAttribute("#qr", "src")).startsWith("data:image/gif") && /telefono#pair=/.test(await dg.getAttribute("#qr", "alt")),
        "demo page: in English, the steps and a fresh pairing QR of the demo account");
      await dg.waitForFunction(() => /Done: the phone is in the demo account/.test(document.querySelector("#state").textContent), null, { timeout: 20000 });
      check(await dg.isHidden("#qr") && await dg.isVisible("#again"), "demo page: the phone linked by the service is shown, the code gone");
      await dg.click("#langToggle");
      check(/account dimostrativo/.test(await dg.textContent("h1")) && /Fatto/.test(await dg.textContent("#state")), "demo page: in Italian too");
      off = true; await dg.click("#again");
      await dg.waitForFunction(() => /non è disponibile/.test(document.querySelector("#state").textContent));
      check(await dg.isHidden("#qr"), "demo page: switched off in the service, it says so");
      await dg.close();
    }
    // the QR of "Add a phone" opened with the phone's camera instead of the app
    {
      const tp = await browser.newPage({ locale: "it-IT", viewport: { width: 390, height: 844 } });
      tp.on("pageerror", (e) => check(false, "phone page error: " + e.message));
      const asked = []; tp.on("request", (r) => asked.push(r.url()));
      await tp.goto(`http://127.0.0.1:${PORT}/telefono#pair=0x${"ab".repeat(32)}&account=0x${"11".repeat(20)}`);
      check(/si inquadra dall'app/.test(await tp.textContent("h1")) && (await tp.locator("#steps li").count()) === 4 && /\/android-v[0-9.]+\/chainintegrate-account-[0-9.]+\.apk$/.test(await tp.getAttribute("#apk", "href")),
        "phone page: the QR opened without the app says how to get it and link the phone");
      check(new URL(tp.url()).pathname === "/telefono/" && !new URL(tp.url()).hash && !asked.some((u) => new URL(u).pathname.startsWith("/api") || u.split("#")[0].includes("pair=")), "phone page: the pairing leaves the address and is sent to nobody");
      check(await tp.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector(".brand-logo").naturalWidth > 0), "phone page: fits a phone's screen");
      if (process.env.SHOTS) await tp.screenshot({ path: process.env.SHOTS + "/telefono.png", fullPage: true });
      await tp.click("#langToggle");
      check(/scanned from the app/.test(await tp.textContent("h1")), "phone page: in English too");
      await tp.close();
    }
    // list and revoke; the account service answered here (its own checks: test/creator.js)
    {
      const opw = ethers.Wallet.createRandom();
      const pg = await browser.newPage();
      pg.on("pageerror", (e) => check(false, "invitations page error: " + e.message));
      await pg.exposeFunction("testSign", (hex) => opw.signMessage(ethers.getBytes(hex)));
      await pg.addInitScript((addr) => {
        const provider = { request: async ({ method, params }) => {
          if (method === "eth_requestAccounts") return [addr];
          if (method === "personal_sign") return window.testSign(params[0]);
          throw new Error("unsupported " + method);
        } };
        const info = { uuid: "test-wallet", name: "Test wallet", icon: "data:,", rdns: "test.wallet" };
        window.addEventListener("eip6963:requestProvider", () => window.dispatchEvent(new CustomEvent("eip6963:announceProvider", { detail: { info, provider } })));
      }, opw.address);
      const calls = [];
      let challenge = null, list = [{ id: "a1b2c3", state: "used", created: "2026-11-01T10:00:00Z", expires: "2026-12-01T10:00:00Z", note: "Rossi Srl", up: "0xC335aFd1d95fA790DE419e9BCe482d9B8BC1D773", projects: null }];
      const CATALOG = [{ id: "traceability", name: "TraceabilityRegistry" }, { id: "supplier-trust", name: "Supplier Trust Registry" }, { id: "gas-cylinders", name: "GasTrace" }, { id: "cartrace", name: "CarTrace" }, { id: "cie-link", name: "Verifica CIE", optIn: true }];
      let accts = [{ up: "0xC335aFd1d95fA790DE419e9BCe482d9B8BC1D773", created: "2026-11-01T10:05:00Z", note: "Rossi Srl", projects: null }];
      const admin = async (r) => {
        const route = r.request().url().split("/api/admin/")[1], body = JSON.parse(r.request().postData());
        calls.push([route, body]);
        const ok = (b) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(b) });
        if (route === "challenge") { challenge = { nonce: "n1", message: `account.chainintegrate.it wants you to sign in with your Ethereum account:\n${body.address}\n\nSign in to ChainIntegrate's invitations page.\n\nURI: https://account.chainintegrate.it/invites.html\nVersion: 1\nChain ID: 42\nNonce: n1aaaaaa\nIssued At: ${new Date().toISOString()}` }; return ok(challenge); }
        if (route === "session") {
          if (ethers.verifyMessage(challenge.message, body.signature) !== opw.address) return r.fulfill({ status: 401, contentType: "application/json", body: '{"error":"bad_signature"}' });
          return ok({ token: "t".repeat(64), operator: opw.address, until: new Date(Date.now() + 8 * 3600000).toISOString() });
        }
        if (body.token !== "t".repeat(64)) return r.fulfill({ status: 401, contentType: "application/json", body: '{"error":"signed_out"}' });
        if (body.action === "list") return ok({ invites: list, accounts: accts, projects: CATALOG });
        if (body.action === "create") {
          list = [{ id: "d4e5f6", state: "open", created: new Date().toISOString(), expires: new Date(Date.now() + body.days * 86400000).toISOString(), note: body.note, up: null, projects: body.projects }, ...list];
          return ok({ code: "ABCD-EFGH-JK2N", id: "d4e5f6", expires: list[0].expires, link: "https://account.chainintegrate.it/#invito=ABCD-EFGH-JK2N", invites: list, accounts: accts, projects: CATALOG });
        }
        if (body.action === "projects") { accts = accts.map((a) => (a.up === body.account ? { ...a, projects: body.projects, company: body.company } : a)); return ok({ invites: list, accounts: accts, projects: CATALOG }); }
        if (body.action === "revoke") { list = list.map((i) => (i.id === body.id ? { ...i, state: "revoked" } : i)); return ok({ invites: list }); }
      };
      await pg.route(`http://127.0.0.1:${PORT}/api/admin/**`, admin);
      await pg.goto(`http://127.0.0.1:${PORT}/invites.html?lang=it`);
      check(await pg.isVisible("#pSignIn") && !(await pg.isVisible("#pWork")), "invitations page: nothing but the sign-in before signing in");
      await pg.click("#signInBtn");
      await pg.waitForSelector("#pWork:not([hidden])", { timeout: 10000 });
      check(calls[0][0] === "challenge" && calls[0][1].address === opw.address && calls[1][0] === "session" && calls[2][1].action === "list" &&
        /Rossi Srl/.test(await pg.textContent("#list")) && /usato/.test(await pg.textContent("#list")),
        "invitations page: the operator signs the sign-in message once, then sees the codes");
      check((await pg.$$("#newProjects input:checked")).length === 4 && /tutti/.test(await pg.textContent("#list")), "invitations page: a new invitation's projects, all ticked by default; the list says which an invitation gives");
      await pg.fill("#note", "Bianchi Spa"); await pg.fill("#days", "14");
      for (const id of ["traceability", "supplier-trust", "gas-cylinders"]) await pg.uncheck(`#newProjects input[value="${id}"]`);
      await pg.click("#createBtn");
      await pg.waitForSelector("#result:not([hidden])");
      const textIt = await pg.inputValue("#rText");
      check(calls.find((c) => c[1].action === "create")[1].note === "Bianchi Spa" && calls.find((c) => c[1].action === "create")[1].days === 14 &&
        (await pg.textContent("#rCode")) === "ABCD-EFGH-JK2N" && textIt.includes("https://account.chainintegrate.it/#invito=ABCD-EFGH-JK2N") && textIt.includes("Codice di invito: ABCD-EFGH-JK2N") && /Buongiorno/.test(textIt),
        "invitations page: an invitation made, its code, link and the message ready to copy (Italian)");
      check(calls.find((c) => c[1].action === "create")[1].projects.join() === "cartrace" && /CarTrace/.test(await pg.textContent("#list")), "invitations page: the invitation gives only the projects ticked (CarTrace)");
      // the accounts and their projects
      check(/Rossi Srl/.test(await pg.textContent("#accounts")) && (await pg.$$("#accounts input:checked")).length === 4, "invitations page: the accounts made, with their projects (an account made before: all)");
      await pg.uncheck('#accounts input[value="supplier-trust"]'); await pg.uncheck('#accounts input[value="traceability"]');
      await pg.click("#accounts button");
      await pg.waitForFunction(() => /Progetti salvati/.test(document.querySelector("#accountsMsg").textContent));
      check(calls.find((c) => c[1].action === "projects")[1].projects.join() === "gas-cylinders,cartrace" && calls.find((c) => c[1].action === "projects")[1].account === accts[0].up,
        "invitations page: an account's projects changed and saved (GasTrace and CarTrace)");
      check(calls.find((c) => c[1].action === "create")[1].company === false && calls.find((c) => c[1].action === "projects")[1].company === false, "invitations page: not a company's account unless ticked");
      const mark = await pg.$("#accounts .company input"); await mark.check(); await pg.click("#accounts button");
      await pg.waitForFunction(() => { const c = document.querySelector("#accounts .company input"); return c && c.checked && !document.querySelector("#accounts button").disabled; });
      check(calls.at(-1)[1].company === true && calls.at(-1)[1].projects.join() === "gas-cylinders,cartrace", "invitations page: an account marked as a company's, its projects as they were");
      await pg.uncheck("#accounts .company input"); await pg.click("#accounts button"); await pg.waitForFunction(() => !document.querySelector("#accounts .company input").checked);
      const before = calls.filter((c) => c[1].action === "projects").length;
      for (const id of ["traceability", "supplier-trust", "gas-cylinders", "cartrace"]) await pg.uncheck(`#accounts input[value="${id}"]`);
      await pg.click("#accounts button");
      await pg.waitForFunction(() => /almeno un progetto/.test(document.querySelector("#accountsMsg").textContent));
      check(calls.filter((c) => c[1].action === "projects").length === before, "invitations page: an account with no project is not saved");
      // a project given by name only (UP CIE Link): never among "all"; ticked, the choice is a list
      const saved = async () => { const n = calls.length; await pg.click("#accounts button"); for (let i = 0; i < 100 && calls.length === n; i++) await pg.waitForTimeout(50); return calls.at(-1)[1].projects; };
      for (const id of ["traceability", "supplier-trust", "gas-cylinders", "cartrace"]) await pg.check(`#accounts input[value="${id}"]`);
      const all = await saved();
      await pg.waitForFunction(() => document.querySelectorAll("#accounts input:checked").length === 4);
      await pg.check('#accounts input[value="cie-link"]');
      check(all === null && (await saved()).join() === "traceability,supplier-trust,gas-cylinders,cartrace,cie-link", "invitations page: the identity verification is not among all the projects; ticked for an account, it is saved by name");
      await pg.selectOption("#lang", "en");
      const textEn = await pg.inputValue("#rText");
      check(/^Hello,/.test(textEn) && textEn.includes("Invitation code: ABCD-EFGH-JK2N") && textEn.includes("https://account.chainintegrate.it/guida.html?lang=en") && textIt.includes("https://account.chainintegrate.it/guida.html"), "invitations page: the message in English; both link the guide");
      check(/dal computer/.test(textIt) && /dal telefono Android/.test(textIt) && /on a computer/.test(textEn) && /on an Android phone/.test(textEn), "invitations page: the message offers the computer and the phone");
      for (const [lang, text] of [["it", textIt], ["en", textEn]]) {
        const hit = text.match(BANNED);
        check(!hit, `invitations page: the message for the client (${lang}) has no crypto term${hit ? ` (found "${hit[0]}")` : ""}`);
      }
      await pg.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin: `http://127.0.0.1:${PORT}` });
      await pg.click("#copyText");
      check((await pg.evaluate(() => navigator.clipboard.readText())) === textEn, "invitations page: the message is copied as shown");
      pg.once("dialog", (d) => d.accept());
      await pg.click("#list button");
      await pg.waitForFunction(() => /revocato/.test(document.querySelector("#list").textContent));
      check(calls.some((c) => c[1].action === "revoke" && c[1].id === "d4e5f6"), "invitations page: an open code revoked, after a confirmation");
      await pg.click("#signOut");
      check(await pg.isVisible("#pSignIn"), "invitations page: sign out");
      await pg.close();

      // On a phone, with UP Wallet through WalletConnect (its client simulated; the page's own code is the real one).
      const ctx = await browser.newContext({ viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true });
      const ph = await ctx.newPage();
      ph.on("pageerror", (e) => check(false, "invitations page on a phone, error: " + e.message));
      await ph.exposeFunction("testSign", (hex) => opw.signMessage(ethers.getBytes(hex)));
      await ph.addInitScript((addr) => {
        const wc = window.__wc = { requests: [], closed: [], proposals: [], telemetry: null };
        const client = {
          core: { relayer: { connected: true }, pairing: { disconnect: async ({ topic }) => { wc.closed.push("pairing " + topic); } } },
          session: { getAll: () => [] },
          connect: async (p) => { wc.proposals.push(p); return { uri: "wc:" + "a".repeat(64) + "@2?relay-protocol=irn&symKey=" + "b".repeat(64), approval: () => new Promise((ok, no) => { wc.approve = (chain) => ok({ topic: "s1", namespaces: { eip155: { accounts: [`eip155:${chain || 42}:${addr}`] } } }); wc.reject = () => no(Object.assign(new Error("User rejected."), { code: 5000 })); }) }; },
          request: (r) => { wc.requests.push(r); return new Promise((ok, no) => { wc.sign = async () => ok(await window.testSign(r.request.params[0])); wc.refuse = () => no(Object.assign(new Error("User rejected."), { code: 5000 })); }); },
          disconnect: async ({ topic }) => { wc.closed.push(topic); },
        };
        window.SignClientBundle = { Core: class { constructor(o) { wc.telemetry = o.telemetryEnabled; } }, SignClient: { init: async () => client }, getSdkError: (k) => ({ message: k }) };
      }, opw.address);
      list = [{ id: "d4e5f6", state: "open", created: "2026-12-01T10:00:00Z", expires: "2027-01-01T10:00:00Z", note: "Bianchi Spa", up: null, projects: null }, ...list.filter((i) => i.up)];
      await ph.route(`http://127.0.0.1:${PORT}/api/admin/**`, admin);
      await ph.goto(`http://127.0.0.1:${PORT}/invites.html?lang=it`);
      await ph.click("#phoneBtn");
      await ph.waitForSelector("#phoneOpen[href^='wc:']");
      const prop = await ph.evaluate(() => ({ p: window.__wc.proposals[0], tel: window.__wc.telemetry }));
      check(await ph.isVisible("#phoneOpen") && !(await ph.isVisible("#phoneQr")) && prop.p.optionalNamespaces.eip155.chains.join() === "eip155:42" && prop.p.optionalNamespaces.eip155.methods.join() === "personal_sign" && prop.tel === false,
        "invitations page on a phone: a link opens UP Wallet; the connection asks for LUKSO and a signature only, no telemetry");
      if (process.env.SHOTS) await ph.screenshot({ path: process.env.SHOTS + "/invites-phone-connect.png", fullPage: true });
      await ph.click("#phoneCancel");
      await ph.waitForSelector("#phoneBox", { state: "hidden" });
      check((await ph.evaluate(() => window.__wc.closed.join())) === "pairing " + "a".repeat(64) && await ph.isEnabled("#phoneBtn"), "invitations page on a phone: cancelled, the pairing is dropped and it can start again");
      const pair = async (chain) => { await ph.evaluate(() => { window.__wc.approve = null; window.__wc.sign = null; }); await ph.click("#phoneBtn"); await ph.waitForFunction(() => window.__wc.approve); await ph.evaluate((c) => window.__wc.approve(c), chain); };
      await pair(1);
      await ph.waitForFunction(() => /rete LUKSO/.test(document.querySelector("#signInMsg").textContent));
      await pair();
      await ph.waitForFunction(() => window.__wc.sign);
      check((await ph.getAttribute("#phoneOpen", "href")) === "upwallet://" && /2 di 2/.test(await ph.textContent("#phoneNote")), "invitations page on a phone: connected, the link brings UP Wallet forward to sign");
      await ph.evaluate(() => window.__wc.refuse());
      await ph.waitForFunction(() => /annullata/.test(document.querySelector("#signInMsg").textContent));
      check(!(await ph.isVisible("#pWork")), "invitations page on a phone: a refused signature does not sign in");
      await pair();
      await ph.waitForFunction(() => window.__wc.sign);
      await ph.evaluate(() => { window.__wc.closed = []; window.__wc.sign(); });
      await ph.waitForSelector("#pWork:not([hidden])");
      await ph.waitForSelector("#list button");
      const seen = await ph.evaluate(() => ({ r: window.__wc.requests.at(-1), closed: window.__wc.closed.join(), fits: document.documentElement.scrollWidth <= innerWidth, tables: [...document.querySelectorAll("table")].every((x) => x.scrollWidth <= x.parentElement.clientWidth), label: document.querySelector("#accounts td").dataset.label }));
      check(seen.r.request.method === "personal_sign" && seen.r.request.params[1] === opw.address && seen.r.chainId === "eip155:42" && seen.closed === "s1", "invitations page on a phone: signed in with UP Wallet, and the connection closed at once");
      check(seen.fits && seen.tables && seen.label === "Account", "invitations page on a phone: fits the screen, the tables as cards");
      if (process.env.SHOTS) await ph.screenshot({ path: process.env.SHOTS + "/invites-phone.png", fullPage: true });
      await ctx.close();
    }

    // ---- the privacy notice: both languages, the link from the client's page
    const pv = await newPage(browser, operator);
    await pv.goto(`http://127.0.0.1:${PORT}/privacy.html`);
    const pvIt = await pv.textContent("body");
    await pv.click("#langToggle");
    const pvEn = await pv.textContent("body");
    check(/titolare/.test(pvIt + pvEn) || /Chi è il titolare/.test(pvIt), "the privacy notice shows its sections");
    check(/info@chainintegrate\.it/.test(pvIt) && /GDPR/.test(pvEn) && pvIt !== pvEn, "the privacy notice is in Italian and English, with contacts and rights");
    const pvAll = pvIt + pvEn;
    check(/Simone Cavalletti/.test(pvAll) && /6\.1\.b/.test(pvAll) && /nodo IPFS di ChainIntegrate/.test(pvAll) && !/api\.universalprofile\.cloud/.test(pvAll) && /creato tramite ChainIntegrate/.test(pvAll) && /nomi dei computer/.test(pvAll),
      "the privacy notice names the controller, the legal bases, the third parties and what is public (audit P-02, U-12)");
    // how to delete the account (the page Google Play asks for): both languages, reached from the notice
    await pv.goto(`http://127.0.0.1:${PORT}/elimina-account/`);
    const elA = await pv.textContent("body"); await pv.click("#langToggle"); const elB = await pv.textContent("body");
    check(/Elimina il mio account/.test(elA + elB) && /Delete my account/.test(elA + elB) && elA !== elB && /info@chainintegrate\.it/.test(await pv.getAttribute("#mail", "href")) && (await pv.locator("#what li").count()) === 4 && !BANNED.test(elA + elB) && /elimina-account\//.test(await (await fetch(`http://127.0.0.1:${PORT}/privacy.js`)).text()),
      "the page on deleting the account: from the app or by e-mail, what is deleted and what stays, in both languages, no crypto term");
    if (process.env.SHOTS) await pv.screenshot({ path: process.env.SHOTS + "/elimina-account.png", fullPage: true });
    await pv.goto(`http://127.0.0.1:${PORT}/termini.html`);
    const tsA = await pv.textContent("body"); await pv.click("#langToggle"); const tsB = await pv.textContent("body");
    const tsIt = /Termini di servizio/.test(tsA) ? tsA : tsB, tsEn = tsIt === tsA ? tsB : tsA;
    check(/non può recuperare l'account/.test(tsIt) && /cannot recover the account/.test(tsEn) && /legge italiana/.test(tsIt), "the terms of service, in Italian and English (audit U-13)");
    await pv.close();

    // ---- IPFS mode, phone width
    const phone = await newPage(browser, operator, { viewport: { width: 390, height: 900 } });
    let uploads = 0;
    await phone.route("https://ipfs.chainintegrate.it/api/v0/add**", (r) => { uploads++; r.fulfill({ status: 200, body: JSON.stringify({ Name: "f", Hash: "bafybeigdyrztktx5b5m2y4sogf2hf5uq3k5knv5c5k2pvx7aq5ekhtest0" + uploads, Size: "1" }) + "\n", headers: { "content-type": "application/json", "access-control-allow-origin": "*" } }); });
    await phone.goto(`http://127.0.0.1:${PORT}/operator.html?network=lukso-testnet&key=${ethers.Wallet.createRandom().address}`);
    await phone.fill("#pName", "mario-rossi");
    await phone.setInputFiles("#pAvatar", pngPath);
    await phone.check("#storeIpfs"); await phone.fill("#ipfsApi", "https://ipfs.chainintegrate.it"); await phone.dispatchEvent("#ipfsApi", "change");
    await phone.fill("#ipfsAuth", "Basic c2VncmV0bw=="); await phone.check("#rememberJwt"); await phone.dispatchEvent("#ipfsAuth", "change");
    const kept = await phone.evaluate(() => localStorage.getItem("uponboarding.operator.ipfs") || "");
    check(/ipfs\.chainintegrate\.it/.test(kept) && !/c2VncmV0bw/.test(kept), "operator page: the IPFS API's address is remembered, never its authorization (audit U-04)");
    await phone.click("#previewBtn"); await idle(phone);
    check(/ipfs:\/\/bafybei\w+test02/.test(await phone.textContent("#previewStatus")) && uploads === 2, "IPFS mode uploads the image and the JSON");
    check(!(await phone.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)), "no horizontal scroll at phone width");
    await phone.click("#langToggle");
    check((await phone.textContent("h1")).length > 0 && (await phone.evaluate(() => document.documentElement.lang)) !== "", "the language toggle works");
    await phone.screenshot({ path: path.join(OUT, "phone.png"), fullPage: true });
  } finally {
    if (browser) await browser.close();
    web.close(); try { process.kill(-node.pid); } catch (e) { node.kill(); } // npx and the node it starts
  }
  console.log(failures ? `${failures} check(s) failed` : "all checks passed");
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
