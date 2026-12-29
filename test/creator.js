// End-to-end test of the account service (tools/creator) on a local chain.
//
// A Hardhat node with LUKSO's chainId (42) and LUKSO's contracts (as test/e2e.js), the IPFS node's API answered locally,
// the service started as on the server. Checked: an unknown code, a request signed by a key that is not one of
// its administrators and an invalid request are refused; a good request creates the account, which is then read
// back with its keys and permissions; the code cannot be used twice; a revoked code is refused; the per-IP and
// daily limits hold; the code store keeps hashes only.
"use strict";
const { spawn, execFileSync } = require("child_process");
const http = require("http");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { ethers } = require("ethers");
const UPRequest = require("../shared/request.js");
const UPDeploy = require("../shared/deploy.js");
const UPRelay = require("../shared/relay.js");
const UPCatalog = require("../shared/catalog.js");
const UPPair = require("../shared/pair.js");

const RPC = "http://127.0.0.1:8545";
const PORT = 8788, IPFS = 8789, EXPLORER = 8790;
const CREATOR = path.join(__dirname, "..", "tools", "creator", "creator.js");
let failures = 0;
const check = (ok, label) => { console.log(`${ok ? "ok  " : "FAIL"} ${label}`); if (!ok) failures++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(url, body) {
  for (let i = 0; i < 80; i++) {
    try { const r = await fetch(url, body ? { method: "POST", headers: { "content-type": "application/json" }, body } : {}); if (r.ok) return; } catch (e) { /* not yet */ }
    await sleep(250);
  }
  throw new Error("not started: " + url);
}

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "creator-"));
  const node = spawn("npx", ["hardhat", "node", "--port", "8545"], { cwd: __dirname, stdio: "ignore", detached: true, env: { ...process.env, CHAIN_ID: "42" } });
  const pins = [];
  // Kubo's /api/v0/add (one JSON line per file) and /api/v0/cat, as the node answers them; the files are kept.
  const ipfsFiles = new Map();
  const warmed = [], announced = [];
  const unpinned = []; let unpinFails = false;
  const ipfs = http.createServer((req, res) => {
    const chunks = []; req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      const u = new URL(req.url, "http://x");
      if (u.pathname.startsWith("/ipfs/")) { // a public gateway (warmGateways): asked for the new files before the account is written
        warmed.push(u.pathname.slice(6));
        // As on the real network: found only once the node announced it.
        const f = announced.includes(u.pathname.slice(6)) ? ipfsFiles.get(u.pathname.slice(6)) : null;
        res.writeHead(f ? 200 : 404); return res.end(f || "");
      }
      if (u.pathname === "/api/v0/cat") {
        const f = ipfsFiles.get(u.searchParams.get("arg"));
        res.writeHead(f ? 200 : 404); return res.end(f || "");
      }
      if (u.pathname === "/api/v0/routing/provide") { announced.push(u.searchParams.get("arg")); return res.end("{}\n"); }
      if (u.pathname === "/api/v0/pin/rm") { unpinned.push(u.searchParams.get("arg")); res.writeHead(unpinFails ? 500 : 200); return res.end(unpinFails ? "busy" : "{}"); }
      const body = Buffer.concat(chunks);
      const boundary = "--" + String(req.headers["content-type"]).split("boundary=")[1];
      const start = body.indexOf("\r\n\r\n") + 4, end = body.indexOf("\r\n" + boundary, start);
      pins.push({ path: u.pathname, pin: u.searchParams.get("pin"), cid: u.searchParams.get("cid-version"), auth: req.headers.authorization, size: body.length });
      const hash = "bafybeigdyrztktx5b5m2y4sogf2hf5uq3k5knv5c5k2pvx7aq5ekhtest" + String(pins.length).padStart(2, "0");
      ipfsFiles.set(hash, body.slice(start, end));
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ Name: "f", Hash: hash, Size: "1" }) + "\n");
    });
  }).listen(IPFS);
  // LUKSO's explorer (Blockscout API v2), as it lists an address's transactions: two pages, the creation on the
  // second one, a transfer on the first.
  const explorerTxs = [];
  const explorer = http.createServer((req, res) => {
    const u = new URL(req.url, "http://x");
    const page2 = u.searchParams.get("page") === "2";
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify(page2 ? { items: explorerTxs, next_page_params: null }
      : { items: [{ hash: "0x" + "11".repeat(32), to: { hash: "0x000000000000000000000000000000000000dEaD" }, status: "ok" }], next_page_params: { page: 2 } }));
  }).listen(EXPLORER);
  let svc;
  try {
    await waitFor(RPC, '{"jsonrpc":"2.0","id":1,"method":"eth_chainId","params":[]}');
    const prov = new ethers.JsonRpcProvider(RPC, 42, { staticNetwork: true });
    const fixtures = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/lukso-contracts.json")));
    for (const [addr, v] of Object.entries(fixtures)) if (addr.startsWith("0x")) await prov.send("hardhat_setCode", [addr, v.code]);
    const gas = ethers.Wallet.createRandom();
    const opw = ethers.Wallet.createRandom(); // a ChainIntegrate key allowed on the invitations page
    await prov.send("hardhat_setBalance", [gas.address, "0x" + ethers.parseEther("10").toString(16)]);
    fs.writeFileSync(path.join(dir, "gas-key"), gas.privateKey, { mode: 0o600 });
    fs.writeFileSync(path.join(dir, "ipfs-auth"), "Basic dGVzdDp0ZXN0", { mode: 0o600 });
    fs.writeFileSync(path.join(dir, "rpc-url"), RPC + "\n", { mode: 0o600 });
    const PROJECT_KEY = "k".repeat(20) + ethers.hexlify(ethers.randomBytes(16)).slice(2);
    fs.writeFileSync(path.join(dir, "project-keys"), `# project servers\ncartrace ${PROJECT_KEY}\n`, { mode: 0o600 });
    const config = { network: "lukso", rpcFile: "rpc-url", projectKeysFile: "project-keys", chainId: 42, gasKeyFile: "gas-key", dataDir: "data", operators: [opw.address], maxInvitesPerDay: 2, backupDir: "backups", warmGateways: [`http://127.0.0.1:${IPFS}/ipfs/`], explorerApi: `http://127.0.0.1:${EXPLORER}/api/v2/`,
      ipfsApi: `http://127.0.0.1:${IPFS}/`, ipfsAuthFile: "ipfs-auth", port: PORT, maxPerDay: 2, perIpPerMinute: 2, confirmSeconds: 30, maxRelayPerDay: 16, maxPinsPerAccountPerDay: 3, relayPerIpPerMinute: 100 };
    fs.writeFileSync(path.join(dir, "config.json"), JSON.stringify(config));
    const env = { ...process.env, CREATOR_CONFIG: path.join(dir, "config.json") };
    // Commands that talk to the explorer stub (served by this process) run without blocking it.
    const cliAsync = (...args) => new Promise((res, rej) => require("child_process").execFile(process.execPath, [CREATOR, ...args], { env, encoding: "utf8" }, (e, out, err) => (e ? rej(new Error(err || e.message)) : res(out.trim()))));
    const cli = (...args) => execFileSync(process.execPath, [CREATOR, ...args], { env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
    svc = spawn(process.execPath, [CREATOR, "serve"], { env, stdio: ["ignore", "inherit", "inherit"] });
    await waitFor(`http://127.0.0.1:${PORT}/api/health`);
    { const h = await (await fetch(`http://127.0.0.1:${PORT}/api/health`)).json();
      const av = fs.existsSync(path.join(__dirname, "..", "web", "android", "latest.txt")) ? fs.readFileSync(path.join(__dirname, "..", "web", "android", "latest.txt"), "utf8").trim() : null;
      check(av ? h.android.version === av && h.android.download === `https://github.com/ChainIntegrate/up-onboarding/releases/download/android-v${av}/chainintegrate-account-${av}.apk` && /^[0-9a-f]{64}$/.test(h.android.sha256) : h.android === null,
        "health: the Android app's latest released version and its APK on the releases (none before the first)"); }

    let ipN = 0;
    const post = async (body, ip) => {
      const r = await fetch(`http://127.0.0.1:${PORT}/api/create`, { method: "POST", headers: { "content-type": "application/json", "x-real-ip": ip || `10.0.0.${++ipN}` }, body: JSON.stringify(body) });
      return { status: r.status, body: await r.json() };
    };
    const admin = ethers.Wallet.createRandom(), device = ethers.Wallet.createRandom(), stranger = ethers.Wallet.createRandom();
    const avatar = "data:image/png;base64," + fs.readFileSync(path.join(__dirname, "..", "web", "icon-192.png")).toString("base64");
    const { request } = UPRequest.create({ network: "lukso",
      profile: { name: "rossi-srl", description: "Vino", tags: ["vino"], links: [{ title: "Sito", url: "https://www.rossi.it" }] },
      images: { avatar: { dataUrl: avatar, w: 192, h: 192 }, cover: null },
      controllers: [{ address: admin.address, name: "PC ufficio", role: "admin" }, { address: device.address, name: "Telefono", role: "device" }], terms: UPRequest.TERMS });
    const sign = (w, req) => w.signMessage(UPRequest.signingMessage(req));

    const inv = require("child_process").spawnSync(process.execPath, [CREATOR, "invite", "--note", "Rossi Srl"], { env, encoding: "utf8" });
    const code = inv.stdout.trim();
    check(inv.stderr.includes(`link: https://account.chainintegrate.it/#invito=${code}`), "invite: the invitation link to send the client, the code after # (not sent to the server)");
    check(/^[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/.test(code), "an invitation code is printed");
    const stored = fs.readFileSync(path.join(dir, "data", "invites.json"), "utf8");
    check(!stored.includes(code) && !stored.includes(code.replace(/-/g, "")), "the code store holds no code in clear");

    let r = await post({ invite: "AAAA-BBBB-CCCC", request, signature: await sign(admin, request) });
    check(r.status === 403 && r.body.error === "invite_invalid", "an unknown code is refused");
    r = await post({ invite: code, request, signature: await sign(stranger, request) });
    check(r.status === 400 && r.body.error === "bad_signature", "a request signed by a key that is not its administrator is refused");
    r = await post({ invite: code, request, signature: await sign(device, request) });
    check(r.status === 400 && r.body.error === "bad_signature", "a request signed by a device key is refused");
    const badName = { ...request, profile: { ...request.profile, name: "Rossi_Srl" } };
    r = await post({ invite: code, request: badName, signature: await sign(admin, badName) });
    check(r.status === 400 && r.body.problems.includes("profile.nameRule"), "a name that breaks the rule is refused");
    const webp = { ...request, images: { avatar: { dataUrl: "data:image/webp;base64,UklGRiQAAABXRUJQ", w: 1, h: 1 }, cover: null } };
    r = await post({ invite: code, request: webp, signature: await sign(admin, webp) });
    check(r.status === 400 && r.body.problems.includes("images.avatar"), "a WebP picture is refused");
    const bad = { ...request, network: "lukso-testnet" };
    r = await post({ invite: code, request: bad, signature: await sign(admin, bad) });
    check(r.status === 400 && r.body.problems.includes("network"), "a request for another network is refused");

    r = await post({ invite: code.toLowerCase().replace(/0/g, "o"), request, signature: await sign(admin, request) });
    check(r.status === 200 && ethers.isAddress(r.body.up), "a good request creates the account (code typed in lower case, O for 0)");
    if (r.status === 200) {
      const { up, km } = r.body;
      check((await prov.getCode(up)) !== "0x", "the account exists on the network");
      check(fs.readFileSync(path.join(dir, "data", "created.jsonl"), "utf8").includes(`"terms":"${UPRequest.TERMS}"`), "the terms of service the client accepted are kept with the account (audit U-13)");
      const read = new ethers.Contract(up, ["function getDataBatch(bytes32[]) view returns (bytes[])"], prov);
      const perm = async (a) => { const v = (await read.getDataBatch(["0x4b80742de2bf82acb3630000" + a.slice(2).toLowerCase()]))[0]; return v === "0x" ? 0n : BigInt(v); };
      check((await perm(admin.address)) === UPDeploy.ADMIN_PERMS && (await perm(device.address)) === UPRelay.ACCESS_PERMS && UPDeploy.DEVICE_PERMS === UPRelay.ACCESS_PERMS && (await perm(gas.address)) === 0n,
        "the keys have their permissions, the service's wallet has none");
      const [lsp3] = await read.getDataBatch([UPDeploy.LSP3_KEY]);
      check(ethers.toUtf8String(ethers.dataSlice(lsp3, 40)).startsWith("ipfs://bafybei") && pins.length === 2 &&
        pins.every((p) => p.path === "/api/v0/add" && p.pin === "true" && p.cid === "1" && p.auth === "Basic dGVzdDp0ZXN0"),
        "the image and the profile are added and pinned on the IPFS node");
      check(km && (await prov.getCode(km)) !== "0x", "the Key Manager exists");
      const profileCid = ethers.toUtf8String(ethers.dataSlice(lsp3, 40)).replace("ipfs://", "");
      check(warmed.includes(profileCid) && warmed.length >= 2, "before writing the account, the gateway of LUKSO's indexer is asked for the new profile and picture");
      check(announced.includes(profileCid) && new Set(announced).size === 2 && warmed.filter((c) => c === profileCid).length === 1, "both are announced to the IPFS network first: the gateway finds them at the first request");
    }
    const look = async (address) => { const x = await fetch(`http://127.0.0.1:${PORT}/api/lookup`, { method: "POST", headers: { "content-type": "application/json", "x-real-ip": "10.9.9.9" }, body: JSON.stringify({ address }) }); return { status: x.status, body: await x.json() }; };
    const created = r.body.up;
    let l = await look(device.address);
    check(l.status === 200 && l.body.up === created && l.body.network === "lukso", "an account is found by one of its keys");
    l = await look(stranger.address);
    check(l.status === 404, "a key with no account is not found");
    // ---- adding a phone with a QR: the pairing (shared/pair.js)
    const pairApi = async (body, ip = "10.7.7.7") => { const x = await fetch(`http://127.0.0.1:${PORT}/api/pair`, { method: "POST", headers: { "content-type": "application/json", "x-real-ip": ip }, body: JSON.stringify(body) }); return { status: x.status, body: await x.json() }; };
    const phone = ethers.Wallet.createRandom();
    let pq = await pairApi({ op: "open", account: stranger.address });
    check(pq.status === 403 && pq.body.error === "unknown_account", "pairing: only for an account of this service");
    pq = await pairApi({ op: "open", account: created });
    const pid = pq.body.id, ptoken = pq.body.token;
    check(pq.status === 200 && UPPair.isId(pid) && /^[0-9a-f]{64}$/.test(ptoken) && pq.body.account === created && Date.parse(pq.body.expires) - Date.now() > 4 * 60000, "pairing: opened for an account, an id for the QR and a token for the extension");
    pq = await pairApi({ op: "wait", id: pid, token: ptoken });
    check(pq.status === 200 && pq.body.state === "waiting", "pairing: waiting for the phone");
    pq = await pairApi({ op: "wait", id: pid, token: "0".repeat(64) });
    check(pq.status === 404, "pairing: waiting needs the extension's token (the QR's id is not enough)");
    pq = await pairApi({ op: "answer", id: pid, address: phone.address, signature: await stranger.signMessage(UPPair.answerMessage(pid, phone.address)) });
    check(pq.status === 400 && pq.body.error === "bad_signature", "pairing: an answer not signed by the phone's key is refused");
    pq = await pairApi({ op: "answer", id: pid, address: phone.address, signature: await phone.signMessage(UPPair.answerMessage(pid, phone.address)) });
    check(pq.status === 200 && pq.body.account === created, "pairing: the phone answers with its key, and learns the account");
    pq = await pairApi({ op: "answer", id: pid, address: stranger.address, signature: await stranger.signMessage(UPPair.answerMessage(pid, stranger.address)) });
    check(pq.status === 409 && pq.body.error === "pair_used", "pairing: answered once only (a second key is refused)");
    pq = await pairApi({ op: "wait", id: pid, token: ptoken });
    check(pq.status === 200 && pq.body.state === "answered" && pq.body.address === phone.address, "pairing: the extension receives the phone's address");
    pq = await pairApi({ op: "answer", id: "0x" + "ab".repeat(32), address: phone.address, signature: "0x" });
    check(pq.status === 404 && pq.body.error === "pair_unknown", "pairing: an unknown pairing");
    for (let i = 0; i < 2; i++) await pairApi({ op: "open", account: created }, "10.7.7.8");
    pq = await pairApi({ op: "open", account: created }, "10.7.7.9");
    check(pq.status === 429, "pairing: at most 3 open at once for an account");
    check(!fs.readdirSync(path.join(dir, "data")).some((f) => fs.readFileSync(path.join(dir, "data", f), "utf8").includes(phone.address)), "pairing: nothing written (in memory only)");
    // ---- a project's server asks whether an address is an account this service created
    const acc = async (address, key) => { const x = await fetch(`http://127.0.0.1:${PORT}/api/account/check`, { method: "POST", headers: { "content-type": "application/json", ...(key ? { authorization: `Bearer ${key}` } : {}) }, body: JSON.stringify({ address }) }); return { status: x.status, body: await x.json() }; };
    let ac = await acc(created, PROJECT_KEY);
    check(ac.status === 200 && ac.body.account === true && ac.body.network === "lukso", "account check: an account the service created is one");
    ac = await acc(created.toLowerCase(), PROJECT_KEY);
    check(ac.status === 200 && ac.body.account === true, "account check: the address in lower case too");
    ac = await acc(device.address, PROJECT_KEY);
    check(ac.status === 200 && ac.body.account === false, "account check: a key of the account is not an account");
    ac = await acc(stranger.address, PROJECT_KEY);
    check(ac.status === 200 && ac.body.account === false, "account check: an unknown address is not one");
    ac = await acc(created);
    check(ac.status === 401 && ac.body.error === "unauthorized", "account check: refused without a project's key");
    ac = await acc(created, PROJECT_KEY + "x");
    check(ac.status === 401, "account check: refused with a wrong key");
    ac = await acc("0x1234", PROJECT_KEY);
    check(ac.status === 400, "account check: an invalid address is refused");
    // ---- the invitations page's service: a ChainIntegrate key signs in once, then makes, lists and revokes codes
    const adm = async (route, body, port = PORT) => { const x = await fetch(`http://127.0.0.1:${port}/api/admin/${route}`, { method: "POST", headers: { "content-type": "application/json", "x-real-ip": "10.3.3.3" }, body: JSON.stringify(body) }); return { status: x.status, body: await x.json() }; };
    let ad = await adm("challenge", { address: stranger.address });
    check(ad.status === 403 && ad.body.error === "not_an_operator", "invitations: a key not in the configuration cannot sign in");
    ad = await adm("challenge", { address: opw.address });
    check(ad.status === 200 && new RegExp(`^account\\.chainintegrate\\.it wants you to sign in with your Ethereum account:\n${opw.address}\n\n`).test(ad.body.message) &&
      /\nURI: https:\/\/account\.chainintegrate\.it\/invites\.html\nVersion: 1\nChain ID: 42\nNonce: [0-9a-f]{32}\nIssued At: .+\nExpiration Time: .+$/.test(ad.body.message),
      "invitations: a sign-in message (EIP-4361, SIWE) for an operator's key, bound to the site" + ` [${ad.body.message.slice(0, 60)}]`);
    let se = await adm("session", { nonce: ad.body.nonce, signature: await stranger.signMessage(ad.body.message) });
    check(se.status === 401 && se.body.error === "bad_signature", "invitations: a signature by another key is refused");
    se = await adm("session", { nonce: ad.body.nonce, signature: await opw.signMessage(ad.body.message) });
    check(se.status === 401 && se.body.error === "challenge_expired", "invitations: a sign-in message is used once");
    ad = await adm("challenge", { address: opw.address });
    se = await adm("session", { nonce: ad.body.nonce, signature: await opw.signMessage(ad.body.message) });
    check(se.status === 200 && /^[0-9a-f]{64}$/.test(se.body.token) && se.body.operator === opw.address, "invitations: the operator signs in once (a session)");
    const tok = se.body.token;
    check((await adm("invites", { token: "0".repeat(64), action: "list" })).status === 401, "invitations: no action without a session");
    check(/"event":"signin".*"operator":"0x/.test(fs.readFileSync(path.join(dir, "data", "admin.jsonl"), "utf8")), "invitations: each sign-in is recorded (admin.jsonl)");
    const otherBrowser = await fetch(`http://127.0.0.1:${PORT}/api/admin/invites`, { method: "POST", headers: { "content-type": "application/json", "x-real-ip": "10.3.3.4" }, body: JSON.stringify({ token: tok, action: "list" }) });
    check(otherBrowser.status === 401, "invitations: a session works only from the browser that signed in");
    let iv = await adm("invites", { token: tok, action: "create", note: "Bianchi Spa\u0007", days: 14 });
    const pageCode = iv.body.code;
    check(iv.status === 200 && /^[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/.test(pageCode) && iv.body.link === `https://account.chainintegrate.it/#invito=${pageCode}` &&
      Math.abs(Date.parse(iv.body.expires) - Date.now() - 14 * 86400000) < 60000 && iv.body.invites[0].note === "Bianchi Spa" && iv.body.invites[0].by === opw.address,
      "invitations: a code made from the page, with its link, expiry and note; the operator recorded");
    check(!fs.readFileSync(path.join(dir, "data", "invites.json"), "utf8").includes(pageCode.replace(/-/g, "")) && !JSON.stringify(iv.body.invites).includes(pageCode), "invitations: the code is answered once, never stored or listed");
    check(cli("invites").includes(iv.body.id), "invitations: the code is in the same list as the command line's");
    check((await adm("invites", { token: tok, action: "create", note: "", days: 30, projects: ["nope"] })).status === 400, "projects: an invitation with an unknown project is refused");
    const iv2 = await adm("invites", { token: tok, action: "create", note: "", days: 30, projects: ["cartrace"] });
    check(iv2.status === 200 && iv2.body.invites[0].projects.join() === "cartrace" && iv.body.invites.find((i) => i.id === iv.body.id).projects === null &&
      iv2.body.projects.map((p) => p.id).join() === UPCatalog.PROJECTS.map((p) => p.id).join() && iv2.body.accounts.some((a) => a.up === created && a.projects === null),
      "projects: an invitation names the projects its account will see (or all); the page gets the catalog and the accounts, an account made before has all");
    check((await adm("invites", { token: tok, action: "create", days: 30 })).status === 429, "invitations: the daily limit of codes made from the page");
    check((await adm("invites", { token: tok, action: "create", days: 365 })).status === 400, "invitations: the expiry is between 1 and 90 days");
    iv = await adm("invites", { token: tok, action: "revoke", id: iv2.body.id });
    check(iv.status === 200 && iv.body.invites.find((i) => i.id === iv2.body.id).state === "revoked", "invitations: an open code revoked from the page");
    check((await adm("invites", { token: tok, action: "revoke", id: iv2.body.id })).status === 409, "invitations: a code not open cannot be revoked");
    const revokedTry = await post({ invite: iv2.body.code, request, signature: await sign(admin, request) }, "10.2.2.2");
    check(revokedTry.status === 403, "invitations: a revoked code no longer creates an account");
    // ---- the profile read back for an extension restored from its backup
    const rd = await fetch(`http://127.0.0.1:${PORT}/api/profile/read`, { method: "POST", headers: { "content-type": "application/json", "x-real-ip": "10.6.6.6" }, body: JSON.stringify({ account: created, signer: admin.address }) });
    const rdb = await rd.json();
    check(rd.status === 200 && rdb.name === request.profile.name && rdb.description === request.profile.description && /^ipfs:\/\//.test(rdb.picture) && rdb.deviceName === "PC ufficio",
      "profile read: the account's name, description, picture and the key's name on it" + ` [${JSON.stringify(rdb).slice(0, 160)}]`);
    // ---- the account's card (shared/card.js): name and picture only, the picture from the node checked with its hash
    const cardRead = async (extra) => { const x = await fetch(`http://127.0.0.1:${PORT}/api/profile/read`, { method: "POST", headers: { "content-type": "application/json", "x-real-ip": "10.6.6.8" }, body: JSON.stringify({ account: created, card: true, ...extra }) }); return { status: x.status, body: await x.json() }; };
    const cd = await cardRead();
    const picCid = String(cd.body.picture).replace("ipfs://", "");
    check(cd.status === 200 && cd.body.readable === true && cd.body.name === request.profile.name && cd.body.picture === rdb.picture && !("devices" in cd.body) &&
      cd.body.pictureData === "data:image/png;base64," + Buffer.from(ipfsFiles.get(picCid)).toString("base64"),
      "card: the account's name and its picture's bytes from the node, as a data: URL, nothing else");
    const cd2 = await cardRead({ have: cd.body.picture });
    check(cd2.status === 200 && cd2.body.same === true && cd2.body.picture === cd.body.picture && !cd2.body.pictureData, "card: the picture the client holds is not sent again");
    const realPic = ipfsFiles.get(picCid);
    ipfsFiles.set(picCid, Buffer.concat([Buffer.from(realPic), Buffer.from("x")]));
    const cd3 = await cardRead();
    check(cd3.status === 200 && cd3.body.name === request.profile.name && cd3.body.picture === null && cd3.body.pictureData === null, "card: a picture whose bytes do not match its hash is not sent");
    ipfsFiles.set(picCid, realPic);
    const cd4 = await fetch(`http://127.0.0.1:${PORT}/api/profile/read`, { method: "POST", headers: { "content-type": "application/json", "x-real-ip": "10.6.6.8" }, body: JSON.stringify({ account: ethers.Wallet.createRandom().address, card: true }) });
    check(cd4.status !== 200, "card: only for the service's accounts");
    // ---- the list of created accounts: backed up, and rebuilt from the network when lost
    const out = cli("backup");
    const copies = fs.readdirSync(path.join(dir, "backups"));
    const listed = execFileSync("tar", ["-tzf", path.join(dir, "backups", copies[0])], { encoding: "utf8" });
    check(copies.length === 1 && /^up-onboarding-\d{4}-\d{2}-\d{2}\.tar\.gz$/.test(copies[0]) && (fs.statSync(path.join(dir, "backups", copies[0])).mode & 0o077) === 0 &&
      /created\.jsonl/.test(listed) && /invites\.json/.test(listed), "backup: a dated copy of the codes and of the created accounts, readable by the service only" + ` [${out}]`);
    for (const d of ["2020-01-01", "2020-01-02"]) fs.writeFileSync(path.join(dir, "backups", `up-onboarding-${d}.tar.gz`), "old");
    fs.writeFileSync(path.join(dir, "config-keep1.json"), JSON.stringify({ ...config, backupKeep: 2 }));
    execFileSync(process.execPath, [CREATOR, "backup"], { env: { ...env, CREATOR_CONFIG: path.join(dir, "config-keep1.json") }, stdio: "ignore" });
    check(fs.readdirSync(path.join(dir, "backups")).sort().join() === ["up-onboarding-2020-01-02.tar.gz", copies[0]].sort().join(), "backup: only the latest copies are kept");
    explorerTxs.push({ hash: r.body.tx, to: { hash: UPDeploy.FACTORY }, status: "ok" });
    const createdFile = path.join(dir, "data", "created.jsonl");
    const before = fs.readFileSync(createdFile, "utf8");
    fs.writeFileSync(createdFile, "");
    check((await look(device.address)).status === 404, "rebuild: with the list lost, the account is unknown to the service");
    const rb = await cliAsync("rebuild");
    const rebuilt = fs.readFileSync(createdFile, "utf8").split("\n").filter(Boolean).map((x) => JSON.parse(x));
    check(rebuilt.length === 1 && rebuilt[0].up === created && rebuilt[0].km === r.body.km && rebuilt[0].tx === r.body.tx && rebuilt[0].rebuilt === true &&
      rebuilt[0].keys.join() === [admin.address, device.address].join(), "rebuild: the account, its Key Manager and its keys come back from the network" + ` [${rb.split("\n").pop()}]`);
    l = await look(device.address);
    check(l.status === 200 && l.body.up === created, "rebuild: the service knows the account again");
    await cliAsync("rebuild");
    check(fs.readFileSync(createdFile, "utf8").split("\n").filter(Boolean).length === 1, "rebuild: run again, it adds nothing twice");
    fs.writeFileSync(createdFile, before);
    // ---- relay: operations on the account, gas paid by the service (LSP25)
    const relayPost = async (pathName, body) => { const x = await fetch(`http://127.0.0.1:${PORT}/api/relay${pathName}`, { method: "POST", headers: { "content-type": "application/json", "x-real-ip": "10.8.8.8" }, body: JSON.stringify(body) }); return { status: x.status, body: await x.json() }; };
    const read1 = new ethers.Contract(created, ["function getData(bytes32) view returns (bytes)"], prov);
    async function relay(wallet, payload, { nonce, validity, account = created } = {}) {
      const n = await relayPost("/nonce", { account, signer: wallet.address });
      if (n.status !== 200) return n;
      const v = validity ?? UPRelay.validity(0, n.body.time + 600);
      const useNonce = nonce ?? BigInt(n.body.nonce);
      const digest = UPRelay.digest({ chainId: n.body.chainId, keyManager: n.body.keyManager, nonce: useNonce, validity: v, payload });
      const sig = wallet.signingKey.sign(digest).serialized;
      return relayPost("", { account, nonce: useNonce.toString(), validity: v.toString(), payload, signature: sig });
    }
    const nameOf = async (a) => { const v = await read1.getData(UPRelay.nameKey(a.address)); return v === "0x" ? "" : ethers.toUtf8String(v); };
    let rr = await relay(admin, UPRelay.UP.encodeFunctionData("setData", [UPRelay.nameKey(admin.address), ethers.hexlify(ethers.toUtf8Bytes("Portatile Simone"))]));
    check(rr.status === 200 && (await nameOf(admin)) === "Portatile Simone", "relay: the key renames itself on the account, the service pays");
    const newProfile = ethers.concat(["0x00006f357c6a0020", ethers.keccak256("0x1234"), ethers.toUtf8Bytes("ipfs://bafkreigdyrztktx5b5m2y4sogf2hf5uq3k5knv5c5k2pvx7aq5ekhtest99")]);
    rr = await relay(admin, UPRelay.UP.encodeFunctionData("setData", [UPRelay.LSP3_KEY, newProfile]));
    check(rr.status === 200 && (await read1.getData(UPRelay.LSP3_KEY)).toLowerCase() === newProfile.toLowerCase(), "relay: the profile is updated");
    // a new profile stored by the service on IPFS, asked by a key of the account, then written with the relay
    const now = () => Math.floor(Date.now() / 1000);
    const upd = UPRequest.profileUpdate({ account: created, profile: { name: "rossi-srl", description: "Vino toscano, nuova descrizione", tags: [], links: [] }, images: { avatar: { dataUrl: avatar, w: 192, h: 192 }, cover: null }, at: now() }).update;
    const profilePost = async (body) => { const x = await fetch(`http://127.0.0.1:${PORT}/api/profile`, { method: "POST", headers: { "content-type": "application/json", "x-real-ip": "10.8.8.9" }, body: JSON.stringify(body) }); return { status: x.status, body: await x.json() }; };
    let pp = await profilePost({ update: upd, signature: await stranger.signMessage(UPRequest.updateMessage(upd)) });
    check(pp.status === 400 && pp.body.error === "bad_signature", "profile: a key that is not the account's cannot store a profile");
    const badUpd = { ...upd, profile: { ...upd.profile, name: "Rossi_Srl" } };
    pp = await profilePost({ update: badUpd, signature: await admin.signMessage(UPRequest.updateMessage(badUpd)) });
    check(pp.status === 400 && pp.body.problems.includes("profile.nameRule"), "profile: the name rule holds for an update too");
    const pinsBefore = pins.length;
    pp = await profilePost({ update: upd, signature: await admin.signMessage(UPRequest.updateMessage(upd)) });
    check(pp.status === 200 && /^ipfs:\/\//.test(pp.body.url) && pins.length === pinsBefore + 2, "profile: a key of the account has the new profile and picture stored");
    const firstStored = pp;
    const pinsAfter = pins.length;
    pp = await profilePost({ update: upd, signature: await admin.signMessage(UPRequest.updateMessage(upd)) });
    check(pp.status === 409 && pp.body.error === "already_used" && pins.length === pinsAfter, "profile: the same signed update sent again stores nothing (audit A13)");
    const oldUpd = UPRequest.profileUpdate({ account: created, profile: { name: "rossi-srl", description: "Vecchia", tags: [], links: [] }, images: { avatar: null, cover: null }, keepPicture: true, at: now() - 7200 }).update;
    pp = await profilePost({ update: oldUpd, signature: await admin.signMessage(UPRequest.updateMessage(oldUpd)) });
    check(pp.status === 400 && pp.body.problems.includes("at"), "profile: an update asked more than an hour ago is refused");
    const byAccess = UPRequest.profileUpdate({ account: created, profile: { name: "rossi-srl", description: "Da un accesso", tags: [], links: [] }, images: { avatar: null, cover: null }, keepPicture: true, at: now() }).update;
    pp = await profilePost({ update: byAccess, signature: await device.signMessage(UPRequest.updateMessage(byAccess)) });
    check(pp.status === 403 && pp.body.reason === "not_admin" && pins.length === pinsAfter, "profile: an access key cannot have profiles stored (it cannot write them either)");
    pp = firstStored;
    rr = await relay(admin, UPRelay.setProfile(pp.body.value));
    check(rr.status === 200 && (await read1.getData(UPRelay.LSP3_KEY)).toLowerCase() === pp.body.value.toLowerCase(), "profile: its value is written with the relay");
    const jsonAt = (url) => JSON.parse(ipfsFiles.get(url.replace("ipfs://", "")).toString("utf8")).LSP3Profile;
    const pictureBefore = jsonAt(pp.body.url).profileImage;
    const keep = UPRequest.profileUpdate({ account: created, profile: { name: "rossi-srl", description: "Solo la descrizione cambia", tags: [], links: [] }, images: { avatar: null, cover: null }, keepPicture: true }).update;
    pp = await profilePost({ update: keep, signature: await admin.signMessage(UPRequest.updateMessage(keep)) });
    check(pp.status === 200 && jsonAt(pp.body.url).description === "Solo la descrizione cambia" && JSON.stringify(jsonAt(pp.body.url).profileImage) === JSON.stringify(pictureBefore) && pictureBefore.length === 1,
      "profile: an update without a new picture keeps the current one (read back with its hash)");
    const third3 = UPRequest.profileUpdate({ account: created, profile: { name: "rossi-srl", description: "Terza", tags: [], links: [] }, images: { avatar: null, cover: null }, keepPicture: true, at: now() }).update;
    pp = await profilePost({ update: third3, signature: await admin.signMessage(UPRequest.updateMessage(third3)) });
    check(pp.status === 200, "profile: a third update, under the account's limit");
    const fourth = UPRequest.profileUpdate({ account: created, profile: { name: "rossi-srl", description: "Quarta", tags: [], links: [] }, images: { avatar: null, cover: null }, keepPicture: true, at: now() }).update;
    pp = await profilePost({ update: fourth, signature: await admin.signMessage(UPRequest.updateMessage(fourth)) });
    check(pp.status === 429 && pp.body.reason === "account_pins", "profile: one account cannot store more than its daily number of profiles (audit U-01)");
    rr = await relay(admin, UPRelay.UP.encodeFunctionData("setData", [UPRelay.nameKey(device.address), ethers.hexlify(ethers.toUtf8Bytes("x"))]));
    check(rr.status === 400 && rr.body.error === "not_allowed", "relay: a key cannot rename another key");
    rr = await relay(admin, UPRelay.UP.encodeFunctionData("setData", ["0x4b80742de2bf82acb3630000" + stranger.address.slice(2).toLowerCase(), ethers.zeroPadValue("0x7f3f06", 32)]));
    check(rr.status === 400 && rr.body.error === "not_allowed", "relay: adding a controller is not allowed");
    rr = await relay(admin, UPRelay.UP.encodeFunctionData("execute", [0, stranger.address, ethers.parseEther("1"), "0x"]));
    check(rr.status === 400 && rr.body.error === "not_allowed", "relay: a transfer from the account is refused (not in the catalog)");
    // ---- /api/rpc: the extension reads the network through the service (the node's URL stays in rpc-url)
    const rpcPost = async (body, ip = "10.7.7.7", origin = "chrome-extension://djmmccacningahefoaepjgefdojohmbj") => { const x = await fetch(`http://127.0.0.1:${PORT}/api/rpc`, { method: "POST", headers: { "content-type": "application/json", "x-real-ip": ip, ...(origin ? { origin } : {}) }, body: JSON.stringify(body) }); return { status: x.status, body: await x.json() }; };
    let rpo = await rpcPost({ jsonrpc: "2.0", id: 4, method: "eth_blockNumber", params: [] }, "10.7.7.8", null);
    check(rpo.status === 403 && rpo.body.reason === "rpc_origin", "rpc: a request that does not come from the extension is refused (audit U-03)");
    { const x = await fetch(`http://127.0.0.1:${PORT}/api/rpc`, { method: "POST", headers: { "content-type": "application/json", "x-real-ip": "10.6.6.6", "x-chainintegrate-client": "android" }, body: JSON.stringify({ jsonrpc: "2.0", id: 7, method: "eth_chainId", params: [] }) });
      const b = await x.json();
      check(x.status === 200 && b.result === "0x2a", "rpc: the Android app (no browser origin, its client header) reads the network");
      const y = await fetch(`http://127.0.0.1:${PORT}/api/rpc`, { method: "POST", headers: { "content-type": "application/json", origin: "https://evil.example", "x-chainintegrate-client": "android" }, body: JSON.stringify({ jsonrpc: "2.0", id: 7, method: "eth_chainId", params: [] }) });
      check(y.status === 403, "rpc: a browser page cannot pass as the app (an origin with the app's header is refused)");
      const z = await fetch(`http://127.0.0.1:${PORT}/api/rpc`, { method: "POST", headers: { "content-type": "application/json", "x-real-ip": "10.6.6.6", "x-chainintegrate-client": "android" }, body: JSON.stringify({ jsonrpc: "2.0", id: 7, method: "eth_sendRawTransaction", params: ["0x00"] }) });
      check(z.status === 400, "rpc: the app too reads only"); }
    rpo = await rpcPost({ jsonrpc: "2.0", id: 4, method: "eth_blockNumber", params: [] }, "10.7.7.8", "https://evil.example");
    check(rpo.status === 403, "rpc: … also from another site");
    let rp = await rpcPost({ jsonrpc: "2.0", id: 5, method: "eth_blockNumber", params: [] });
    check(rp.status === 200 && rp.body.id === 5 && /^0x[0-9a-f]+$/.test(rp.body.result), "rpc: a reading is answered by the node");
    rp = await rpcPost({ jsonrpc: "2.0", id: 6, method: "eth_call", params: [{ to: created, data: "0x8da5cb5b" }, "latest"] });
    check(rp.status === 200 && ethers.isHexString(rp.body.result, 32), "rpc: a contract is read (the account's owner)");
    rp = await rpcPost({ jsonrpc: "2.0", id: 7, method: "eth_sendRawTransaction", params: ["0x00"] });
    check(rp.status === 400 && rp.body.reason === "rpc_method", "rpc: anything but reading is refused");
    rp = await rpcPost([{ jsonrpc: "2.0", id: 1, method: "eth_blockNumber", params: [] }]);
    check(rp.status === 400, "rpc: one call per request (no batches)");
    rp = await rpcPost({ jsonrpc: "2.0", id: 8, method: "eth_getLogs", params: [{ address: created, fromBlock: "0x0", toBlock: "0x1000000" }] });
    check(rp.status === 400 && rp.body.reason === "rpc_logs_range", "rpc: logs over too many blocks are refused");
    rp = await rpcPost({ jsonrpc: "2.0", id: 9, method: "eth_getLogs", params: [{ address: created, fromBlock: "0x0", toBlock: "0x10" }] });
    check(rp.status === 200 && Array.isArray(rp.body.result), "rpc: logs of one address over a few blocks are read");
    // ---- the projects' catalog (shared/catalog.js): stand-ins at the projects' addresses on LUKSO
    const RET_TRUE = "0x600160005260206000f3", RET_FALSE = "0x600060005260206000f3"; // any call answers true / false
    const TRACE_FACTORY = "0x54C3A7C31C4eCA1f1997f5E6f19197f3A82b88a3", SUPPLIER = "0xFa143308D85b81Ed57547049F4A7718c3117A064";
    const REG = ethers.Wallet.createRandom().address;
    await prov.send("hardhat_setCode", [SUPPLIER, "0x00"]); await prov.send("hardhat_setCode", [REG, "0x00"]);
    await prov.send("hardhat_setCode", [TRACE_FACTORY, RET_FALSE]);
    const lots = new ethers.Interface(["function mintRawMaterialLotBatch(bytes32[],bytes[],uint256[])"]).encodeFunctionData("mintRawMaterialLotBatch", [[ethers.ZeroHash], ["0x"], [1]]);
    rr = await relay(admin, UPRelay.projectCall(REG, lots));
    check(rr.status === 400 && rr.body.reason === "not_a_project_contract", "catalog: a registry the project's factory does not know is refused before sending");
    await prov.send("hardhat_setCode", [TRACE_FACTORY, RET_TRUE]);
    rr = await relay(admin, UPRelay.projectCall(REG, lots));
    check(rr.status === 200 && rr.body.ops[0].project === "traceability" && rr.body.ops[0].target === REG, "catalog: a registry made by the factory: the account's call is sent, the service pays");
    // ---- the projects ChainIntegrate assigns to an account (the app's icons; the relay refuses the others)
    let pj = await adm("invites", { token: tok, action: "projects", account: created, projects: ["cartrace"] });
    check(pj.status === 200 && pj.body.accounts.find((a) => a.up === created).projects.join() === "cartrace", "projects: the invitations page sets an account's projects");
    rr = await relay(admin, UPRelay.projectCall(REG, lots));
    check(rr.status === 403 && rr.body.reason === "project_not_assigned", "projects: an operation of a project not assigned to the account is refused by the relay");
    const prj = await (await fetch(`http://127.0.0.1:${PORT}/api/profile/read`, { method: "POST", headers: { "content-type": "application/json", "x-real-ip": "10.6.6.7" }, body: JSON.stringify({ account: created, signer: admin.address }) })).json();
    const acp = await acc(created, PROJECT_KEY);
    check(prj.projects.join() === "cartrace" && acp.body.projects.join() === "cartrace", "projects: the app (profile/read) and a project's server (account check) read the account's projects");
    check((await adm("invites", { token: tok, action: "projects", account: created, projects: [] })).status === 400 && (await adm("invites", { token: tok, action: "projects", account: stranger.address, projects: null })).status === 404,
      "projects: at least one project; only an account of this service");
    // UP CIE Link is given by name only: an account that has all the projects does not have it
    const BADGE = "0xc945c5FABBc19dBd04f90a1a4878cfA0F78C5e38", renounce = new ethers.Interface(["function renounce()"]).encodeFunctionData("renounce");
    await prov.send("hardhat_setCode", [BADGE, "0x00"]);
    pj = await adm("invites", { token: tok, action: "projects", account: created, projects: ["cartrace", "cie-link"] });
    rr = await relay(admin, UPRelay.projectCall(BADGE, renounce));
    check(pj.status === 200 && pj.body.projects.find((x) => x.id === "cie-link").optIn === true && rr.status === 200 && rr.body.ops[0].project === "cie-link", "identity: given to an account, giving it up is sent, the service pays");
    pj = await adm("invites", { token: tok, action: "projects", account: created, projects: null });
    rr = await relay(admin, UPRelay.projectCall(BADGE, renounce));
    check(rr.status === 403 && rr.body.reason === "project_not_assigned", "identity: an account with all the projects does not have it");
    check(pj.status === 200 && pj.body.accounts.find((a) => a.up === created).projects === null, "projects: back to all");
    // ---- a company's account, marked on the invitations page
    const marked = (r) => r.body.accounts.find((a) => a.up === created).company;
    const c0 = marked(pj), c1 = await adm("invites", { token: tok, action: "projects", account: created, projects: null, company: true });
    const c2 = await adm("invites", { token: tok, action: "projects", account: created, projects: null }), c3 = await adm("invites", { token: tok, action: "projects", account: created, projects: null, company: false });
    check(c0 === false && marked(c1) === true && marked(c2) === true && marked(c3) === false && (await adm("invites", { token: tok, action: "projects", account: created, projects: null, company: "yes" })).status === 400,
      "company: the invitations page marks an account as a company's and takes the mark off; left as it is when not said");
    rr = await relay(device, UPRelay.projectCall(REG, lots));
    check(rr.status === 200, "catalog: an access key makes the catalog's calls (its allowed calls, any registry)" + ` [${rr.body.reason || ""}]`);
    // What an access key cannot do on the network itself, without the service: the account refuses it (audit A01 / X-01).
    const kmAddr = ethers.getAddress(ethers.dataSlice(await prov.call({ to: created, data: "0x8da5cb5b" }), 12));
    const direct = async (wallet, payload) => {
      await prov.send("hardhat_setBalance", [wallet.address, "0x1000000000000000000"]);
      const km = new ethers.Contract(kmAddr, ["function execute(bytes) payable returns (bytes)"], wallet.connect(prov));
      // the nonce from the node: ethers' provider caches the same reading for 250 ms
      const nonce = Number(await prov.send("eth_getTransactionCount", [wallet.address, "pending"]));
      try { await (await km.execute(payload, { gasLimit: 1000000, nonce })).wait(); return true; } catch (e) { return false; }
    };
    const token = ethers.Wallet.createRandom().address;
    await prov.send("hardhat_setCode", [token, "0x00"]);
    const lsp8 = new ethers.Interface(["function transfer(address,address,bytes32,bool,bytes)"]).encodeFunctionData("transfer", [created, stranger.address, ethers.ZeroHash, true, "0x"]);
    const lsp7 = new ethers.Interface(["function transfer(address,address,uint256,bool,bytes)"]).encodeFunctionData("transfer", [created, stranger.address, 1, true, "0x"]);
    const handOver = new ethers.Interface(["function transferOwnership(address)"]).encodeFunctionData("transferOwnership", [stranger.address]);
    check(!(await direct(device, UPRelay.UP.encodeFunctionData("execute", [0, token, 0, lsp8]))) && !(await direct(device, UPRelay.UP.encodeFunctionData("execute", [0, token, 0, lsp7]))),
      "on the network, without the service: an access key cannot move the account's tokens");
    check(!(await direct(device, UPRelay.UP.encodeFunctionData("execute", [0, REG, 0, handOver]))), "on the network: an access key cannot hand over a contract the account owns");
    await prov.send("hardhat_setBalance", [created, "0x1000"]);
    check(!(await direct(device, UPRelay.UP.encodeFunctionData("execute", [0, stranger.address, 1, "0x"]))), "on the network: an access key cannot send value from the account");
    check(!(await direct(device, UPRelay.UP.encodeFunctionData("execute", [0, SUPPLIER, 0, new ethers.Interface(["function setTierLimits(address,uint8,uint256,uint256,bool,uint256,bool)"]).encodeFunctionData("setTierLimits", [admin.address, 1, 1, 1, true, 1, true])]))),
      "on the network: an access key cannot call a function outside the catalog of a project's contract");
    check(await direct(device, UPRelay.projectCall(REG, lots)), "on the network: an access key's catalog call works without the service too");
    check(await direct(admin, UPRelay.UP.encodeFunctionData("execute", [0, token, 0, lsp7])), "on the network: an administrator's key makes any call");
    // SIGN cannot be limited by the account: an access key's signature is the account's (ERC-1271), e.g. for GasTrace's
    // requests: the extension asks for an administrator's computer, GasTrace's next factory checks it on its side.
    const anyDigest = ethers.id("GasTrace TransferOwnership");
    const magic = await prov.call({ to: created, data: new ethers.Interface(["function isValidSignature(bytes32,bytes) view returns (bytes4)"]).encodeFunctionData("isValidSignature", [anyDigest, device.signingKey.sign(anyDigest).serialized]) });
    check(magic.slice(0, 10) === "0x1626ba7e", "on the network: an access key still signs for the account (SIGN, documented residual risk)");
    rr = await relay(admin, UPRelay.projectCall(SUPPLIER, new ethers.Interface(["function setTierLimits(address,uint8,uint256,uint256,bool,uint256,bool)"]).encodeFunctionData("setTierLimits", [admin.address, 1, 1, 1, true, 1, true])));
    check(rr.status === 400 && rr.body.reason === "not_in_catalog", "catalog: ChainIntegrate's administration is refused");
    const relayLog = fs.readFileSync(path.join(dir, "data", "relay.jsonl"), "utf8");
    check(/traceability:mintRawMaterialLotBatch/.test(relayLog), "catalog: the relay log names the project and the operation");
    rr = await relay(stranger, UPRelay.UP.encodeFunctionData("setData", [UPRelay.nameKey(stranger.address), ethers.hexlify(ethers.toUtf8Bytes("intruso"))]));
    check(rr.status === 422 && rr.body.error === "refused" && /^NoPermissionsSet\(/.test(rr.body.reason), "relay: a key that is not the account's is refused before sending (no gas spent), with the Key Manager's reason" + ` [${rr.body.reason}]`);
    rr = await relay(device, UPRelay.UP.encodeFunctionData("setData", [UPRelay.nameKey(device.address), ethers.hexlify(ethers.toUtf8Bytes("Telefono 2"))]));
    check(rr.status === 200 && (await nameOf(device)) === "Telefono 2", "relay: a device key (the extension's access) renames its own computer");
    rr = await relay(device, UPRelay.setName(admin.address, "non mio"));
    check(rr.status === 400 && rr.body.error === "not_allowed", "relay: a device key cannot rename another key");
    rr = await relay(admin, UPRelay.UP.encodeFunctionData("setData", [UPRelay.nameKey(admin.address), ethers.hexlify(ethers.toUtf8Bytes("Di nuovo"))]), { nonce: 0n });
    check(rr.status === 422, "relay: a used nonce is refused (no replay)");
    const old = Math.floor(Date.now() / 1000) - 7200;
    rr = await relay(admin, UPRelay.UP.encodeFunctionData("setData", [UPRelay.nameKey(admin.address), ethers.hexlify(ethers.toUtf8Bytes("Scaduto"))]), { validity: UPRelay.validity(old, old + 600) });
    check(rr.status === 400 && rr.body.problems.includes("validity"), "relay: an expired request is refused");
    rr = await relay(admin, UPRelay.UP.encodeFunctionData("setData", [UPRelay.nameKey(admin.address), ethers.hexlify(ethers.toUtf8Bytes("Altro"))]), { account: stranger.address });
    check(rr.status === 403 && rr.body.error === "unknown_account", "relay: only accounts the service created");
    // ---- a second device on the account: authorized by an administrator, with its own key, and revoked
    const third = ethers.Wallet.createRandom();
    const readP = async (signer) => { const x = await fetch(`http://127.0.0.1:${PORT}/api/profile/read`, { method: "POST", headers: { "content-type": "application/json", "x-real-ip": "10.4.4.4" }, body: JSON.stringify({ account: created, signer }) }); return x.json(); };
    const lookDev = async (address) => { const x = await fetch(`http://127.0.0.1:${PORT}/api/lookup`, { method: "POST", headers: { "content-type": "application/json", "x-real-ip": "10.5.5.5" }, body: JSON.stringify({ address }) }); return { status: x.status, body: await x.json() }; };
    let pr = await readP(admin.address);
    check(pr.role === "admin" && pr.keys.length === 3 && pr.devices.length === 2 && pr.devices.find((d) => d.address === device.address).role === "access",
      "devices: the account's keys are listed with their role (LUKSO's delegate left out)");
    check((await lookDev(third.address)).status === 404, "devices: a new computer's key is unknown before it is authorized");
    const addPayload = UPRelay.addDevice({ length: pr.keys.length, address: third.address, role: "access", name: "Computer ufficio", chainId: 42 });
    rr = await relay(device, addPayload);
    check(rr.status === 422, "devices: a device key cannot authorize another one");
    const parts = UPRelay.UP.decodeFunctionData("setDataBatch", addPayload);
    rr = await relay(admin, UPRelay.UP.encodeFunctionData("setDataBatch", [[...parts[0], UPRelay.LSP3_KEY], [...parts[1], "0x1234"]]));
    check(rr.status === 400 && rr.body.reason === "device_change", "devices: an authorization with anything more written is refused");
    rr = await relay(admin, UPRelay.UP.encodeFunctionData("setDataBatch", [parts[0], [parts[1][0], parts[1][1], ethers.zeroPadValue("0x7f3f07", 32), ...parts[1].slice(3)]]));
    check(rr.status === 400 && rr.body.reason === "device_change", "devices: permissions other than administrator or access are refused");
    rr = await relay(admin, UPRelay.addDevice({ length: pr.keys.length - 1, address: third.address, role: "access", name: "Computer ufficio", chainId: 42 }));
    check(pr.devices.every((d) => d.update === false), "devices: a new access is up to date with the catalog");
    check(rr.status === 409 && rr.body.reason === "keys_changed", "devices: a request made on an outdated list of keys is refused");
    rr = await relay(admin, addPayload);
    const permOf = async (a) => { const v = await read1.getData(UPRelay.permKey(a)); return v === "0x" ? 0n : BigInt(v); };
    check(rr.status === 200 && rr.body.ops[0].op === "addDevice" && (await permOf(third.address)) === UPRelay.ACCESS_PERMS && (await nameOf(third)) === "Computer ufficio",
      "devices: an administrator authorizes a new computer (access), the service pays");
    const lk = await lookDev(third.address);
    check(lk.status === 200 && lk.body.up === created, "devices: the new computer finds the account by itself (lookup on the network)");
    pr = await readP(third.address);
    check(pr.role === "access" && pr.devices.length === 3, "devices: the new computer sees its role and the list");
    rr = await relay(third, UPRelay.setName(third.address, "PC ufficio 2"));
    check(rr.status === 200 && (await nameOf(third)) === "PC ufficio 2", "devices: an access key renames its own computer");
    rr = await relay(third, UPRelay.setProfile(ethers.concat(["0x00006f357c6a0020", ethers.keccak256("0x12"), ethers.toUtf8Bytes("ipfs://bafkreigdyrztktx5b5m2y4sogf2hf5uq3k5knv5c5k2pvx7aq5ekhtest01")])));
    check(rr.status === 422 && /NotAllowedERC725YDataKey/.test(rr.body.reason), "devices: an access key cannot change the profile" + ` [${rr.body.reason}]`);
    rr = await relay(third, UPRelay.addDevice({ length: pr.keys.length, address: stranger.address, role: "admin", name: "x" }));
    check(rr.status === 422 && /NotAuthorised/.test(rr.body.reason), "devices: an access key cannot authorize devices" + ` [${rr.body.reason}]`);
    // An access of 0.5.x (SUPER_CALL, no allowed calls): listed as to update, brought up to date by an administrator.
    check(await direct(admin, UPRelay.UP.encodeFunctionData("setDataBatch", [[UPRelay.permKey(third.address), UPRelay.allowedCallsKey(third.address)], [ethers.zeroPadValue(ethers.toBeHex(UPRelay.OLD_ACCESS_PERMS), 32), "0x"]])), "devices: (an access as 0.5.x made it)");
    pr = await readP(admin.address);
    check(pr.devices.find((d) => d.address === third.address).role === "access" && pr.devices.find((d) => d.address === third.address).update === true && !pr.devices.find((d) => d.address === device.address).update,
      "devices: an access of 0.5.x is listed as access, to update");
    rr = await relay(third, UPRelay.updateDevice({ address: third.address, chainId: 42 }));
    check(rr.status === 422 && /NotAuthorised/.test(rr.body.reason), "devices: an access key cannot update itself" + ` [${rr.body.reason}]`);
    rr = await relay(admin, UPRelay.updateDevice({ address: admin.address, chainId: 42 }));
    check(rr.status === 400 && rr.body.reason === "not_a_device", "devices: an administrator cannot be turned into an access by an update");
    rr = await relay(admin, UPRelay.updateDevice({ address: third.address, chainId: 42 }));
    pr = await readP(admin.address);
    check(rr.status === 200 && rr.body.ops[0].op === "updateDevice" && (await permOf(third.address)) === UPRelay.ACCESS_PERMS && (await read1.getData(UPRelay.allowedCallsKey(third.address))).toLowerCase() === UPCatalog.allowedCalls(42) &&
      pr.devices.find((d) => d.address === third.address).update === false, "devices: an administrator brings the access up to date (permissions and allowed calls), the service pays");
    check(!(await direct(third, UPRelay.UP.encodeFunctionData("execute", [0, token, 0, lsp7]))), "devices: once updated, the access can no longer make other calls");
    rr = await relay(admin, UPRelay.updateDevice({ address: third.address, chainId: 42 }));
    check(rr.status === 409 && rr.body.reason === "up_to_date", "devices: an access already up to date is not written again");
    rr = await relay(admin, UPRelay.removeDevice({ list: pr.keys, address: admin.address }));
    check(rr.status === 400 && rr.body.reason === "own_key", "devices: a computer cannot revoke itself");
    rr = await relay(admin, UPRelay.removeDevice({ list: pr.keys, address: pr.keys[0] }));
    check(rr.status === 400 && rr.body.reason === "not_a_device", "devices: LUKSO's delegate cannot be removed");
    rr = await relay(admin, UPRelay.removeDevice({ list: pr.keys, address: device.address }));
    pr = await readP(admin.address);
    check(rr.status === 200 && (await permOf(device.address)) === 0n && (await nameOf(device)) === "" && pr.keys.length === 3 && pr.keys.includes(third.address) && !pr.keys.includes(device.address),
      "devices: an administrator revokes a device (not the last of the list: the last takes its place)");
    check((await lookDev(device.address)).status === 404, "devices: a revoked key no longer finds the account");
    rr = await relay(device, UPRelay.setName(device.address, "ancora io"));
    check(rr.status === 422, "devices: a revoked key can do nothing more");
    check(!(await direct(device, UPRelay.projectCall(REG, lots))), "devices: a revoked key can make no call on the network");
    rr = await relay(admin, UPRelay.removeDevice({ list: pr.keys, address: third.address, legacy: true }));
    check(rr.status === 200 && (await permOf(third.address)) === 0n, "devices: a revocation as 0.5.x built it is still accepted");
    rr = await relay(admin, UPRelay.UP.encodeFunctionData("setData", [UPRelay.nameKey(admin.address), ethers.hexlify(ethers.toUtf8Bytes("Terzo"))]));
    check(rr.status === 200 && (await nameOf(admin)) === "Terzo", "relay: a third operation, under the cap");
    rr = await relay(admin, UPRelay.UP.encodeFunctionData("setData", [UPRelay.nameKey(admin.address), ethers.hexlify(ethers.toUtf8Bytes("Quarto"))]));
    check(rr.status === 429 && rr.body.error === "daily_limit" && (await nameOf(admin)) === "Terzo", "relay: the daily cap holds");

    r = await post({ invite: code, request, signature: await sign(admin, request) });
    check(r.status === 409 && r.body.error === "invite_used", "a code cannot be used twice");

    const code2 = cli("invite"); cli("revoke", code2);
    r = await post({ invite: code2, request, signature: await sign(admin, request) });
    check(r.status === 403, "a revoked code is refused");

    r = await post({ invite: "AAAA-BBBB-CCCC", request, signature: "0x" }, "9.9.9.9");
    r = await post({ invite: "AAAA-BBBB-CCCC", request, signature: "0x" }, "9.9.9.9");
    r = await post({ invite: "AAAA-BBBB-CCCC", request, signature: "0x" }, "9.9.9.9");
    check(r.status === 429 && r.body.error === "rate_limited", "requests from one address are limited per minute");

    const code3 = cli("invite"), code4 = cli("invite");
    const admin2 = ethers.Wallet.createRandom();
    const req2 = UPRequest.create({ ...request, controllers: [{ address: admin2.address, name: "", role: "admin" }] }).request;
    r = await post({ invite: code3, request: req2, signature: await sign(admin2, req2) });
    check(r.status === 200, "a second account is created");
    const second = r.body.up;
    r = await post({ invite: code4, request: req2, signature: await sign(admin2, req2) });
    check(r.status === 429 && r.body.error === "daily_limit", "the daily limit holds");
    check(/created today 2 of 2/.test(cli("status")), "status counts today's accounts");
    check(cli("invites").split("\n").length === 6, "the codes are listed (4 from the command line, 2 from the page)");

    // ---- a node on another network than the configuration's: the service stops (audit A15)
    {
      fs.writeFileSync(path.join(dir, "config-chain.json"), JSON.stringify({ ...config, port: PORT + 7, chainId: 4201 }));
      const wrong = spawn(process.execPath, [CREATOR, "serve"], { env: { ...env, CREATOR_CONFIG: path.join(dir, "config-chain.json") }, stdio: ["ignore", "ignore", "pipe"] });
      let err = ""; wrong.stderr.on("data", (d) => { err += d; });
      const code = await new Promise((res) => { const t = setTimeout(() => { wrong.kill(); res("running"); }, 20000); wrong.on("exit", (c) => { clearTimeout(t); res(c); }); });
      check(code === 1 && /WRONG NETWORK/.test(err), "a service whose node answers another chain id stops at once (audit A15)" + ` [${code}]`);
    }
    // ---- alerts (alert.js check), e-mails to a file
    const outbox = path.join(dir, "outbox.jsonl");
    const ALERT = path.join(__dirname, "..", "tools", "creator", "alert.js");
    const alert = (...a) => execFileSync(process.execPath, [ALERT, ...a], { env: { ...env, ALERT_OUTBOX: outbox }, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
    const mails = () => (fs.existsSync(outbox) ? fs.readFileSync(outbox, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);
    alert("check");
    const signins = mails().filter((m) => /sign-in to the invitations page/.test(m.subject));
    check(signins.length === 1 && signins[0].text.includes(opw.address), "alerts: a sign-in to the invitations page sends an e-mail (audit U-02)");
    check(mails().length === 2 && /daily cap/.test(mails()[1].text), "alerts: the relay's daily cap sends an e-mail");
    fs.unlinkSync(path.join(dir, "data", "relay.jsonl"));
    alert("check");
    check(mails().length === 3 && /solved/.test(mails()[2].subject), "alerts: and a second when it is over");
    fs.unlinkSync(outbox);
    check(alert("check") === "all good" && mails().length === 0, "alerts: all good, no e-mail");
    svc.kill(); await sleep(500);
    alert("check");
    check(mails().length === 1 && /a problem/.test(mails()[0].subject) && /does not answer/.test(mails()[0].text), "alerts: the service down sends an e-mail");
    alert("check");
    check(mails().length === 1, "alerts: the same problem is not sent again at once");
    svc = spawn(process.execPath, [CREATOR, "serve"], { env, stdio: ["ignore", "inherit", "inherit"] });
    await waitFor(`http://127.0.0.1:${PORT}/api/health`);
    alert("check");
    check(mails().length === 2 && /solved/.test(mails()[1].subject), "alerts: an e-mail when it is solved");
    await prov.send("hardhat_setBalance", [gas.address, "0x" + ethers.parseEther("0.06").toString(16)]);
    alert("check");
    check(mails().length === 3 && /top it up/.test(mails()[2].text), "alerts: a low gas wallet sends an e-mail");
    await prov.send("hardhat_setBalance", [gas.address, "0x" + ethers.parseEther("10").toString(16)]);
    alert("failed", "up-onboarding-creator.service");
    check(/service is down/.test(mails()[3].subject) && /journalctl/.test(mails()[3].text), "alerts: the e-mail when systemd gives up");
    const mine = ethers.Wallet.createRandom().address;
    cli("withdraw", mine, "1.5");
    check((await prov.getBalance(mine)) === ethers.parseEther("1.5"), "withdraw sends an amount to the operator's address");
    cli("withdraw", mine);
    const left = BigInt(await prov.send("eth_getBalance", [gas.address, "latest"])); // not ethers' 250 ms cache
    check(left === 0n && BigInt(await prov.send("eth_getBalance", [mine, "latest"])) > ethers.parseEther("9"), "withdraw sends everything but the fee (nothing left)" + ` [left ${left}]`);
    // ---- an account (Universal Profile) as the operator: its signature checked with ERC-1271 through its Key Manager
    // ---- a creation stopped after its transaction was signed, before it was sent (audit A18): the next start sends
    // the same transaction, lists the account and uses the code; the code is never open again
    const stopCode = cli("invite", "--note", "Fermato");
    const stopKey = ethers.Wallet.createRandom();
    const stopPlan = UPDeploy.plan({ profileValue: "0x", controllers: [{ address: stopKey.address, name: "PC", role: "admin" }], salt: ethers.hexlify(ethers.randomBytes(32)), chainId: 42 });
    const stopAddr = await UPDeploy.addresses(prov, stopPlan);
    await prov.send("hardhat_setBalance", [gas.address, "0x1000000000000000000"]); // (withdrawn above)
    const gasW = gas.connect(new ethers.JsonRpcProvider(RPC, 42, { staticNetwork: true, cacheTimeout: -1 }));
    const stopRaw = await gasW.signTransaction(await gasW.populateTransaction({ to: stopPlan.to, data: stopPlan.data, gasLimit: 3000000 }));
    {
      const invFile = path.join(dir, "data", "invites.json"), all = JSON.parse(fs.readFileSync(invFile, "utf8"));
      const h = require("crypto").createHash("sha256").update(stopCode.replace(/-/g, "")).digest("hex");
      all[h] = { ...all[h], state: "creating", startedAt: new Date().toISOString(), tx: ethers.keccak256(stopRaw), raw: stopRaw, up: stopAddr.up, km: stopAddr.km, keys: [stopKey.address] };
      fs.writeFileSync(invFile, JSON.stringify(all));
    }
    if (created) {
      fs.writeFileSync(path.join(dir, "config-op.json"), JSON.stringify({ ...config, port: PORT + 5, operators: [created] }));
      const svc2 = spawn(process.execPath, [CREATOR, "serve"], { env: { ...env, CREATOR_CONFIG: path.join(dir, "config-op.json") }, stdio: "ignore" });
      try {
        await waitFor(`http://127.0.0.1:${PORT + 5}/api/health`);
        const ch = await adm("challenge", { address: created }, PORT + 5);
        const ok = await adm("session", { nonce: ch.body.nonce, signature: admin.signingKey.sign(ethers.hashMessage(ch.body.message)).serialized }, PORT + 5);
        check(ok.status === 200 && ok.body.operator === created, "invitations: an account signs in through one of its keys with permission to sign (ERC-1271)");
        const ch2 = await adm("challenge", { address: created }, PORT + 5);
        const no = await adm("session", { nonce: ch2.body.nonce, signature: stranger.signingKey.sign(ethers.hashMessage(ch2.body.message)).serialized }, PORT + 5);
        check(no.status === 401, "invitations: a key that is not the account's cannot sign in for it");
        // a non-administrator key of the operator's account (UP Wallet's, for example): the Key Manager accepts its
        // signature (SIGN), so it opens the page (maintainer's decision, 2026-12-14)
        const acc = ethers.Wallet.createRandom();
        check(await direct(admin, UPRelay.addDevice({ length: (await readP(admin.address)).keys.length, address: acc.address, role: "access", name: "Accesso operatore", chainId: 42 })), "invitations: (an access key on the operator's account)");
        const ch3 = await adm("challenge", { address: created }, PORT + 5);
        const acs = await adm("session", { nonce: ch3.body.nonce, signature: acc.signingKey.sign(ethers.hashMessage(ch3.body.message)).serialized }, PORT + 5);
        for (let i = 0; i < 40 && !/"reconciled":true/.test(fs.readFileSync(path.join(dir, "data", "created.jsonl"), "utf8")); i++) await sleep(250);
        const stopInv = JSON.parse(fs.readFileSync(path.join(dir, "data", "invites.json"), "utf8"));
        const stopEntry = Object.values(stopInv).find((i) => i.note === "Fermato");
        check((await prov.getCode(stopAddr.up)) !== "0x" && stopEntry.state === "used" && !stopEntry.raw &&
          fs.readFileSync(path.join(dir, "data", "created.jsonl"), "utf8").includes(stopAddr.up), "creation stopped after signing: at the next start the same transaction is sent, the account listed, the code used (audit A18)");
        check((await lookDev(stopKey.address)).status === 200, "… and the client finds the account");
        check(acs.status === 200 && acs.body.operator === created && /"key":"/.test(fs.readFileSync(path.join(dir, "data", "admin.jsonl"), "utf8").split("\n").filter(Boolean).pop()),
          "invitations: any key the operator's account accepts (SIGN) signs in, recorded with the key that signed");
      } finally { svc2.kill(); }
      // ---- the demo account for Google's reviewers (web/demo.html): a pairing anyone may open, the phone that
      // answers confirmed by the service with the account's own administrator key, as an access; at most maxPhones.
      const today = new Date().toISOString().slice(0, 10);
      const doneToday = (fs.existsSync(path.join(dir, "data", "relay.jsonl")) ? fs.readFileSync(path.join(dir, "data", "relay.jsonl"), "utf8") : "").split("\n").filter((l) => l.includes(`"at":"${today}`) && l.includes(`"account":"${created}"`)).length;
      fs.writeFileSync(path.join(dir, "demo-key"), admin.privateKey + "\n", { mode: 0o600 });
      check(/demo-key exists: not overwritten/.test((() => { try { cli("demo-key", "--out", path.join(dir, "demo-key")); return ""; } catch (e) { return String(e.stderr); } })()), "demo: the key command never overwrites a key");
      const made = cli("demo-key", "--out", path.join(dir, "demo-key-new"));
      check(ethers.isAddress(made) && new ethers.Wallet(fs.readFileSync(path.join(dir, "demo-key-new"), "utf8").trim()).address === made && (fs.statSync(path.join(dir, "demo-key-new")).mode & 0o077) === 0,
        "demo: the key command makes a key readable by the service only and prints its address (for \"Add a computer\")");
      const DP = PORT + 6;
      fs.writeFileSync(path.join(dir, "config-demo.json"), JSON.stringify({ ...config, port: DP, maxRelayPerDay: 500, demo: { account: created, keyFile: "demo-key", maxPhones: 2, opsPerDay: doneToday + 4 } }));
      const svc3 = spawn(process.execPath, [CREATOR, "serve"], { env: { ...env, CREATOR_CONFIG: path.join(dir, "config-demo.json") }, stdio: "ignore" });
      try {
        await waitFor(`http://127.0.0.1:${DP}/api/health`);
        const dpair = async (body, ip = "10.8.8.8") => { const x = await fetch(`http://127.0.0.1:${DP}/api/pair`, { method: "POST", headers: { "content-type": "application/json", "x-real-ip": ip }, body: JSON.stringify(body) }); return { status: x.status, body: await x.json() }; };
        check((await pairApi({ op: "demo" })).status === 404, "demo: off without its configuration");
        const keysOf = async () => (await readP(admin.address)).keys;
        const linkPhone = async (ip) => {
          const ph = ethers.Wallet.createRandom();
          const o = await dpair({ op: "demo" }, ip);
          const parsed = UPPair.parse(o.body.link || "");
          const a = await dpair({ op: "answer", id: o.body.id, address: ph.address, signature: await ph.signMessage(UPPair.answerMessage(o.body.id, ph.address)) }, ip);
          let w = { body: {} };
          for (let i = 0; i < 120 && !["linked", "failed"].includes(w.body.state); i++) { await sleep(250); w = await dpair({ op: "wait", id: o.body.id, token: o.body.token }, ip); }
          return { ph, o, parsed, a, state: w.body.state };
        };
        const p1 = await linkPhone("10.8.8.1");
        const list1 = await keysOf();
        check(p1.o.status === 200 && p1.parsed && p1.parsed.account === created && p1.a.status === 200 && p1.state === "linked" && list1.includes(p1.ph.address),
          "demo: a phone that answers the demo's pairing is authorized on the demo account by the service itself" + ` [${p1.state}]`);
        const dev1 = (await readP(admin.address)).devices.find((d) => d.address === p1.ph.address);
        check(dev1 && dev1.role === "access" && /^Reviewer phone /.test(dev1.name) && (await lookDev(p1.ph.address)).body.up === created, "demo: … as an access (never an administrator), named, and the app finds the account");
        const p2 = await linkPhone("10.8.8.2");
        const p3 = await linkPhone("10.8.8.3");
        const list3 = await keysOf();
        check(p2.state === "linked" && p3.state === "linked" && !list3.includes(p1.ph.address) && list3.includes(p2.ph.address) && list3.includes(p3.ph.address) && list3.includes(admin.address),
          "demo: at most maxPhones: the oldest demo phone is removed for a new one, the account's own keys stay");
        const p4 = await linkPhone("10.8.8.4");
        check(p4.state === "failed" && !(await keysOf()).includes(p4.ph.address), "demo: the demo account's daily limit of operations stops new phones" + ` [${p4.state}]`);
        const w0 = await dpair({ op: "wait", id: p2.o.body.id, token: "00".repeat(32) });
        check(w0.status === 404, "demo: a pairing's state only with its token");
      } finally { svc3.kill(); }
    }
    // ---- an account deleted by its owner (closeAccount), then an account made as the phone does: its own key and the
    // recovery file's, both administrators
    {
      svc.kill(); await sleep(500);
      const EP = PORT + 8, data = (f) => fs.readFileSync(path.join(dir, "data", f), "utf8");
      fs.writeFileSync(path.join(dir, "config-end.json"), JSON.stringify({ ...config, port: EP, maxPerDay: 50, maxRelayPerDay: 500, operators: [opw.address, created] }));
      const start = () => spawn(process.execPath, [CREATOR, "serve"], { env: { ...env, CREATOR_CONFIG: path.join(dir, "config-end.json") }, stdio: "ignore" });
      let svc4 = start(), n = 0;
      const api = async (p, body) => { const x = await fetch(`http://127.0.0.1:${EP}${p}`, { method: "POST", headers: { "content-type": "application/json", "x-real-ip": `10.5.0.${++n}` }, body: JSON.stringify(body) }); return { status: x.status, body: await x.json() }; };
      const keysOf = async (up, signer) => (await api("/api/profile/read", { account: up, signer })).body.keys;
      const send = async (w, up, payload) => {
        const x = (await api("/api/relay/nonce", { account: up, signer: w.address })).body, validity = UPRelay.validity(0, x.time + 600);
        const digest = UPRelay.digest({ chainId: 42, keyManager: x.keyManager, nonce: BigInt(x.nonce), validity, payload });
        return api("/api/relay", { account: up, nonce: x.nonce, validity: validity.toString(), payload, signature: w.signingKey.sign(digest).serialized });
      };
      const until = async (f) => { for (let i = 0; i < 60 && !f(); i++) await sleep(250); return f(); };
      try {
        await waitFor(`http://127.0.0.1:${EP}/api/health`);
        // as the phone: a picture of its own, an update of the profile, so two versions to remove
        const phoneKey = ethers.Wallet.createRandom(), recovery = ethers.Wallet.createRandom(), newPhone = ethers.Wallet.createRandom();
        const own = "data:image/png;base64," + Buffer.from("\x89PNG own picture", "latin1").toString("base64");
        const asPhone = UPRequest.create({ network: "lukso", profile: { name: "maria-verdi", description: "", tags: [], links: [] }, images: { avatar: { dataUrl: own, w: 10, h: 10 }, cover: null },
          controllers: [{ address: phoneKey.address, name: "Telefono di Maria", role: "admin" }, { address: recovery.address, name: "File di recupero", role: "admin" }], terms: UPRequest.TERMS }).request;
        const phoneCode = cli("invite", "--note", "Maria Verdi", "--projects", "cartrace");
        const made = await api("/api/create", { invite: phoneCode, request: asPhone, signature: await sign(phoneKey, asPhone) });
        const mine = made.body.up;
        let keys = await keysOf(mine, phoneKey.address);
        check(made.status === 200 && keys.includes(phoneKey.address) && keys.includes(recovery.address) && (await api("/api/lookup", { address: recovery.address })).body.up === mine,
          "from the phone: the account is created with the phone and the recovery file as administrators; the recovery key finds it");
        // the recovery file authorizes a new phone, then removes the lost one
        let x = await send(recovery, mine, UPRelay.addDevice({ length: keys.length, address: newPhone.address, role: "admin", name: "Telefono nuovo", chainId: 42 }));
        keys = await keysOf(mine, newPhone.address);
        const gone = await send(recovery, mine, UPRelay.removeDevice({ list: keys, address: phoneKey.address }));
        keys = await keysOf(mine, newPhone.address);
        check(x.status === 200 && gone.status === 200 && keys.includes(newPhone.address) && !keys.includes(phoneKey.address), "from the phone: the recovery key authorizes a new phone and removes the lost one");

        const secondKeys = await keysOf(second, admin2.address);
        x = await send(admin2, second, UPRelay.closeAccount({ list: secondKeys.slice(1) }));
        check(x.status === 409 && x.body.reason === "keys_changed" && (await keysOf(second, admin2.address)).length === secondKeys.length, "deletion: a list of keys that is not the account's is refused");
        x = await send(stranger, second, UPRelay.closeAccount({ list: secondKeys }));
        check(x.status === 400 && x.body.reason === "not_a_key", "deletion: refused to a key that is not the account's");
        // a company's account: one administrator alone does not delete it
        const mark = (company) => { const d = path.join(dir, "data", "companies.json"); fs.writeFileSync(d, JSON.stringify(company ? { [second]: true } : {})); };
        mark(true);
        x = await send(admin2, second, UPRelay.closeAccount({ list: secondKeys }));
        const shown = (await api("/api/profile/read", { account: second, signer: admin2.address })).body.company;
        check(x.status === 403 && x.body.reason === "company_account" && shown === true && (await keysOf(second, admin2.address)).length === secondKeys.length, "deletion: refused for a company's account, which stays as it was");
        mark(false);
        const forged = UPRelay.UP.encodeFunctionData("setDataBatch", [[UPDeploy.LSP3_KEY, UPRelay.ARRAY_KEY, UPRelay.permKey(admin2.address)], ["0x", ethers.toBeHex(0, 16), "0x"]]);
        x = await send(admin2, second, forged);
        check(x.status === 400, "deletion: a batch that is not exactly the deletion is refused" + ` [${x.body.reason}]`);
        x = await send(admin, created, UPRelay.closeAccount({ list: await keysOf(created, admin.address) }));
        check(x.status === 403 && x.body.reason === "account_kept", "deletion: never an operator's account");

        const lspOf = async (up) => (await new ethers.Contract(up, ["function getData(bytes32) view returns (bytes)"], prov).getData(UPDeploy.LSP3_KEY));
        const cidOf = (v) => ethers.toUtf8String(ethers.dataSlice(v, 40)).slice(7);
        const mineCid = cidOf(await lspOf(mine)), pics = (cid) => JSON.parse(ipfsFiles.get(cid).toString()).LSP3Profile.profileImage.map((e) => e.url.slice(7));
        const minePic = pics(mineCid)[0];
        // the node refuses at first: what is left is kept and finished at the next start
        unpinFails = true;
        x = await send(newPhone, mine, UPRelay.closeAccount({ list: keys }));
        check(x.status === 200 && x.body.ops[0].op === "closeAccount" && (await lspOf(mine)) === "0x", "deletion: an administrator deletes the account, the service pays; the profile is cleared");
        const after = new ethers.Contract(mine, ["function getData(bytes32) view returns (bytes)"], prov);
        const perms = await Promise.all(keys.map((k) => after.getData(UPRelay.permKey(k))));
        check(perms.every((v) => v === "0x") && BigInt(await after.getData(UPRelay.ARRAY_KEY)) === 0n, "deletion: no key is left on the account, the recovery file's included");
        check((await api("/api/lookup", { address: newPhone.address })).status === 404 && (await api("/api/profile/read", { account: mine, signer: newPhone.address })).status === 403, "deletion: the service no longer knows the account");
        await until(() => unpinned.length > 0);
        check(["created.jsonl", "relay.jsonl", "projects.json", "invites.json"].every((f) => !data(f).includes(mine) && !data(f).includes("Maria Verdi") && !data(f).includes(phoneKey.address)) && data("deletions.json").includes(mine),
          "deletion: the account, its keys and its code's note are gone from the service's files; the files still to remove are remembered");
        check((await api("/api/create", { invite: phoneCode, request: asPhone, signature: await sign(phoneKey, asPhone) })).body.error === "invite_used", "deletion: the code stays used");
        svc4.kill(); await sleep(500); unpinFails = false; unpinned.length = 0;
        svc4 = start(); await waitFor(`http://127.0.0.1:${EP}/api/health`);
        await until(() => data("deletions.json").trim() === "{}");
        check(unpinned.includes(mineCid) && unpinned.includes(minePic) && data("deletions.json").trim() === "{}", "deletion: at the next start the profile and the picture are unpinned, and nothing is left to do");
        unpinned.length = 0;
        const secondCid = cidOf(await lspOf(second)), sharedPic = pics(secondCid)[0];
        // asked by writing to ChainIntegrate: the service's data and the files go, the account's keys are its owner's
        const copies = ["created.jsonl", "relay.jsonl", "invites.json"].map((f) => [path.join(dir, "data", f), data(f)]);
        await cliAsync("forget", second).then(() => check(false, "forget without --yes"), (e) => check(/cannot be undone/.test(e.message) && data("created.jsonl").includes(second), "forget: asks for --yes"));
        await cliAsync("forget", second, "--yes");
        check(!copies.some(([f]) => fs.readFileSync(f, "utf8").includes(second)) && JSON.parse(data("deletions.json"))[second].data === true, "forget: nothing about the account is kept, its files are to be removed");
        const back2 = await cliAsync("rebuild", "--dry-run");
        check(new RegExp(`${mine}: deleted, skipped|not a creation`).test(back2) || !back2.includes(mine), "rebuild: an account deleted by its owner does not come back");
        for (const [f, text] of copies) fs.writeFileSync(f, text); fs.writeFileSync(path.join(dir, "data", "deletions.json"), "{}");
        check((await keysOf(second, admin2.address)).length === secondKeys.length, "forget: the account's keys are untouched");
        x = await send(admin2, second, UPRelay.closeAccount({ list: secondKeys }));
        await until(() => data("deletions.json").trim() === "{}");
        check(x.status === 200 && unpinned.includes(secondCid) && unpinned.includes(sharedPic), "deletion: a second account deleted, its files unpinned at once");
      } finally { svc4.kill(); }
    }
  } finally {
    if (svc) svc.kill();
    try { process.kill(-node.pid); } catch (e) { node.kill(); } ipfs.close(); explorer.close(); // npx and the node it starts
  }
  console.log(failures ? `${failures} check(s) failed` : "all checks passed");
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
