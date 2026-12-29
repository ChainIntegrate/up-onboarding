#!/usr/bin/env node
// The account service: creates a client's account (a LUKSO Universal Profile) as soon as their extension asks, and
// sends the operations one of the account's keys signs (LSP25 relay: the profile, the computers' names, the
// account's computers, the projects' catalog), paying the gas with the service's own wallet, as LUKSO's relayer does
// for Universal Everything; reads the network for the extension from ChainIntegrate's node. Accounts only with an
// invitation code from ChainIntegrate, everything within the limits of the configuration. The endpoints and their
// checks: README.md next to this file.
//
//   node creator.js serve                       the HTTP service (behind nginx, at /api/)
//   node creator.js invite [--days 30] [--note "Rossi Srl"]   a new invitation code, printed once, and the
//                                               invitation link to send the client (…/#invito=<code>)
//   node creator.js invites                     the codes: state, expiry, note, account created
//   node creator.js revoke <code>               a code that may no longer be used
//   node creator.js status                      the gas wallet's address and balance, today's count
//   node creator.js inspect <account>           the account's profile: its value on the network, the JSON and the
//                                               images on the IPFS node and on public gateways, their hashes
//   node creator.js withdraw <address> [amount]  sends the gas wallet's LYX (all of it, minus the fee, or the
//                                               amount) to an address of yours: the key never leaves the server
//   node creator.js backup                      a dated copy of the data folder in backupDir (the latest 30 kept);
//                                               every night by up-onboarding-backup.timer
//   node creator.js rebuild [--dry-run]         the list of created accounts (created.jsonl) rebuilt from the network:
//                                               the gas wallet's creations, read from LUKSO's explorer, each checked
//                                               on the network; adds the accounts missing from the list
// The configuration is ./config.json, or the file named by CREATOR_CONFIG (see config.example.json).
//
// POST /api/create  { invite, request, signature }
//   request:   the request of shared/request.js (profile, images, the client's keys);
//   signature: personal_sign of UPRequest.signingMessage(request) by one of its administrator keys, so an account
//              is only created for keys their owner holds.
// The service checks the code, the limits, the request and the signature; stores the images and the profile on
// IPFS (ChainIntegrate's node, shared/ipfs.js); sends the LSP23 call of shared/deploy.js with a random salt; waits for it; reads the account
// back (UPDeploy.verify); marks the code used. Answers { up, km, tx } or { error } with an HTTP status:
//   400 bad_request (with `problems`) or bad_signature, 403 invite_invalid, 409 invite_used, 410 invite_expired,
//   429 rate_limited or daily_limit, 503 unavailable (wallet too low, network unreachable), 502 failed.
// POST /api/lookup  { address }  ->  { up, network } of the account this service created where that key has
//   permissions today (read on the network), or 404 not_found. Used by the extension after a restore and by a
//   computer added to an account. The keys of a profile are public on the network anyway.
// POST /api/account/check  { address }, with "Authorization: Bearer <key>" of a project's server (projectKeysFile)
//   ->  { account: true|false, network }: whether this service created that account. Lets a project's own server
//   serve ChainIntegrate Accounts only (CarTrace's /api/). Without the key, 401; with no keys configured, 404.
// POST /api/relay/nonce, /api/relay, /api/profile, /api/profile/read, /api/rpc: see README.md.
// Codes are stored only as SHA-256 hashes; nothing about the client is logged but the account's address.
"use strict";
const fs = require("fs");
const path = require("path");
const http = require("http");
const crypto = require("crypto");
const { ethers } = require("ethers");
// The shared files take ethers from globalThis first: on the server ethers is installed in tools/creator only,
// and a require("ethers") from shared/ would not find it.
globalThis.ethers = ethers;
const UPRequest = require("../../shared/request.js");
const UPDeploy = require("../../shared/deploy.js");
const UPCatalog = require("../../shared/catalog.js");
const UPIpfs = require("../../shared/ipfs.js");
const UPRelay = require("../../shared/relay.js");
const UPPair = require("../../shared/pair.js");

// ---------------------------------------------------------------- configuration
function loadConfig() {
  const file = process.env.CREATOR_CONFIG || path.join(__dirname, "config.json");
  const c = JSON.parse(fs.readFileSync(file, "utf8"));
  const base = path.dirname(file);
  const abs = (p) => (path.isAbsolute(p) ? p : path.join(base, p));
  const need = ["network", "chainId", "gasKeyFile", "ipfsApi", "dataDir"];
  for (const k of need) if (c[k] === undefined) throw new Error(`config: ${k} is missing`);
  // The node: `rpcFile`, a file holding its URL when the URL carries an access key (ChainIntegrate's node:
  // https://rpc.chainintegrate.it/rpc/<key>), so the key is not in the configuration; else `rpc`.
  if (c.rpc === undefined && c.rpcFile === undefined) throw new Error("config: rpc or rpcFile is missing");
  const rpc = c.rpcFile ? fs.readFileSync(abs(c.rpcFile), "utf8").trim() : c.rpc;
  if (!/^https?:\/\//.test(rpc)) throw new Error("config: the node's URL must start with http(s)://");
  if (!UPRequest.NETWORKS.includes(c.network)) throw new Error("config: network must be lukso or lukso-testnet");
  return {
    network: c.network, rpc, rpcHost: new URL(rpc).host, chainId: Number(c.chainId),
    gasKeyFile: abs(c.gasKeyFile), dataDir: abs(c.dataDir),
    ipfsApi: c.ipfsApi, ipfsAuthFile: c.ipfsAuthFile ? abs(c.ipfsAuthFile) : null,
    host: c.host || "127.0.0.1", port: Number(c.port || 8811),
    maxPerDay: Number(c.maxPerDay ?? 20), perIpPerMinute: Number(c.perIpPerMinute ?? 1),
    maxControllers: Number(c.maxControllers ?? 5), inviteDays: Number(c.inviteDays ?? 30),
    minBalance: c.minBalance || "0.05", confirmSeconds: Number(c.confirmSeconds ?? 180),
    maxRelayPerDay: Number(c.maxRelayPerDay ?? 200), relayPerIpPerMinute: Number(c.relayPerIpPerMinute ?? 20),
    rpcPerIpPerMinute: Number(c.rpcPerIpPerMinute ?? 60),
    // /api/rpc answers only the extension (the Origin its requests carry; audit U-03): its ID is fixed by the
    // manifest's key.
    rpcOrigins: Array.isArray(c.rpcOrigins) ? c.rpcOrigins.map(String) : ["chrome-extension://djmmccacningahefoaepjgefdojohmbj"],
    // Per account, so that one client (or one stolen key) cannot use up the day for everyone (audit U-01, A13):
    // operations relayed, profiles stored on IPFS; and the gas one relayed operation may cost at most.
    maxRelayPerAccountPerDay: Number(c.maxRelayPerAccountPerDay ?? 40), maxPinsPerAccountPerDay: Number(c.maxPinsPerAccountPerDay ?? 10),
    maxRelayGas: BigInt(c.maxRelayGas ?? 2000000),
    // ChainIntegrate's keys that may use the invitations page (web/invites.html): an address (a key, or an
    // account checked with ERC-1271). None: the page is off.
    operators: Array.isArray(c.operators) ? c.operators.filter((a) => ethers.isAddress(a)).map((a) => ethers.getAddress(a)) : [],
    maxInvitesPerDay: Number(c.maxInvitesPerDay ?? 20),
    // The projects' servers that may ask whether an address is an account this service created
    // (/api/account/check): a file of "<name> <key>" lines, one per server, each key at least 32 characters.
    projectKeys: c.projectKeysFile ? readProjectKeys(abs(c.projectKeysFile)) : [],
    siteUrl: String(c.siteUrl || "https://account.chainintegrate.it/").replace(/\/*$/, "/"),
    warmGateways: Array.isArray(c.warmGateways) ? c.warmGateways.map(String) : ["https://api.universalprofile.cloud/ipfs/"],
    backupDir: abs(c.backupDir || "/var/backups/up-onboarding"), backupKeep: Number(c.backupKeep ?? 30),
    // The demo account for Google's reviewers (docs/store/google-play.md, "Dettagli di accesso"): web/demo.html shows
    // a pairing QR for it, and the service itself confirms the phone that answers, with that account's own
    // administrator key (keyFile, on the server only), as an access, never an administrator; at most maxPhones,
    // each removed after `days`; opsPerDay operations a day on that account. Absent: the page is off.
    demo: c.demo && ethers.isAddress(c.demo.account) && c.demo.keyFile ? { account: ethers.getAddress(c.demo.account), keyFile: abs(c.demo.keyFile),
      maxPhones: Number(c.demo.maxPhones ?? 10), days: Number(c.demo.days ?? 30), opsPerDay: Number(c.demo.opsPerDay ?? 30) } : null,
    explorerApi: String(c.explorerApi || (c.network === "lukso" ? "https://explorer.execution.mainnet.lukso.network/api/v2" : "https://explorer.execution.testnet.lukso.network/api/v2")).replace(/\/+$/, ""),
  };
}
const secret = (file) => fs.readFileSync(file, "utf8").trim();
function readProjectKeys(file) {
  const keys = [];
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const [name, key] = t.split(/\s+/);
    if (!name || !key || key.length < 32) throw new Error(`projectKeysFile: "${name || t.slice(0, 12)}" needs a key of at least 32 characters`);
    keys.push({ name, key: crypto.createHash("sha256").update(key).digest() });
  }
  return keys;
}

// ---------------------------------------------------------------- invitation codes
// 12 characters from Crockford's base32 (no I, L, O, U), shown as XXXX-XXXX-XXXX; typing mistakes between
// O/0 and I/L/1 are forgiven. Only the SHA-256 of a code is stored.
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
function newCode() {
  const b = crypto.randomBytes(12);
  const s = [...b].map((x) => ALPHABET[x % 32]).join("");
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8)}`;
}
const normalize = (code) => String(code || "").toUpperCase().replace(/[\s-]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");
const hashCode = (code) => crypto.createHash("sha256").update(normalize(code)).digest("hex");

class Store {
  constructor(dir) { this.dir = dir; fs.mkdirSync(dir, { recursive: true, mode: 0o700 }); this.file = path.join(dir, "invites.json"); }
  load() { try { return JSON.parse(fs.readFileSync(this.file, "utf8")); } catch (e) { if (e.code === "ENOENT") return {}; throw e; } }
  save(all) { const tmp = this.file + ".tmp"; fs.writeFileSync(tmp, JSON.stringify(all, null, 1), { mode: 0o600 }); fs.renameSync(tmp, this.file); }
  update(hash, fields) { const all = this.load(); all[hash] = { ...all[hash], ...fields }; this.save(all); return all[hash]; }
  // A new invitation code: only its SHA-256 is stored; the code is returned once.
  // `projects`: the projects the account will see (catalog ids), or null for all of them.
  // `company`: the account will be a company's (setCompany).
  newInvite({ days, note = "", by = null, projects = null, company = false }) {
    const code = newCode();
    const created = new Date().toISOString(), expires = new Date(Date.now() + days * 86400000).toISOString();
    const id = crypto.randomBytes(3).toString("hex");
    this.update(hashCode(code), { state: "open", created, expires, note: String(note).slice(0, 80), id, ...(by ? { by } : {}), ...(projects ? { projects } : {}), ...(company ? { company: true } : {}) });
    return { code, id, created, expires };
  }
  // The projects an account sees (its app's icons) and may use through the relay, chosen by ChainIntegrate
  // (projects.json: account -> catalog ids). An account not listed sees them all (every account made before, decided
  // by the maintainer on 2026-12-18).
  projectsAll() { try { return JSON.parse(fs.readFileSync(path.join(this.dir, "projects.json"), "utf8")); } catch (e) { if (e.code === "ENOENT") return {}; throw e; } }
  projectsOf(account) { const l = this.projectsAll()[ethers.getAddress(account)]; return Array.isArray(l) ? l : null; }
  setProjects(account, list) {
    const all = this.projectsAll(), a = ethers.getAddress(account);
    if (list === null) delete all[a]; else all[a] = list;
    const f = path.join(this.dir, "projects.json"), tmp = f + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(all, null, 1), { mode: 0o600 }); fs.renameSync(tmp, f);
  }
  // The companies' accounts (companies.json: account -> true), marked by ChainIntegrate: the relay does not delete them
  // at the request of one administrator alone (maintainer's decision, 2026-12-29); ChainIntegrate takes the mark off
  // when the company asks.
  companies() { try { return JSON.parse(fs.readFileSync(path.join(this.dir, "companies.json"), "utf8")); } catch (e) { if (e.code === "ENOENT") return {}; throw e; } }
  isCompany(account) { return this.companies()[ethers.getAddress(account)] === true; }
  setCompany(account, on) {
    const all = this.companies(), a = ethers.getAddress(account);
    if ((all[a] === true) === on) return;
    if (on) all[a] = true; else delete all[a];
    const f = path.join(this.dir, "companies.json"), tmp = f + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(all, null, 1), { mode: 0o600 }); fs.renameSync(tmp, f);
  }
  // The codes, oldest first, an expired open code shown as "expired".
  invites() {
    return Object.values(this.load()).sort((a, b) => a.created.localeCompare(b.created))
      .map((i) => ({ ...i, state: i.state === "open" && Date.parse(i.expires) < Date.now() ? "expired" : i.state }));
  }
  // { ok: true } or { error: "unknown" } or { error: "not_open", state }.
  revoke(codeOrId) {
    const all = this.load(); const h = hashCode(codeOrId);
    const key = all[h] ? h : Object.keys(all).find((k) => all[k].id === codeOrId);
    if (!key) return { error: "unknown" };
    if (all[key].state !== "open") return { error: "not_open", state: all[key].state };
    this.update(key, { state: "revoked" }); return { ok: true };
  }
  log(entry) { fs.appendFileSync(path.join(this.dir, "created.jsonl"), JSON.stringify({ at: new Date().toISOString(), ...entry }) + "\n", { mode: 0o600 }); }
  created() {
    try { return fs.readFileSync(path.join(this.dir, "created.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)); }
    catch (e) { if (e.code === "ENOENT") return []; throw e; }
  }
  relayLog(entry) {
    const line = JSON.stringify({ at: new Date().toISOString(), ...entry });
    fs.appendFileSync(path.join(this.dir, "relay.jsonl"), line + "\n", { mode: 0o600 });
    if (this.today && line.includes(`"at":"${this.today.day}`)) this.today.lines.push(line);
  }
  // Today's lines: the file read once a day by this process, then kept in memory (it only grows; audit U-08).
  relayLines() {
    const day = new Date().toISOString().slice(0, 10);
    if (this.today && this.today.day === day) return this.today.lines;
    let lines = [];
    try { lines = fs.readFileSync(path.join(this.dir, "relay.jsonl"), "utf8").split("\n").filter((l) => l.includes(`"at":"${day}`)); }
    catch (e) { if (e.code !== "ENOENT") throw e; }
    this.today = { day, lines };
    return lines;
  }
  relayToday() { return this.relayLines().length; }
  // Today's lines of one account: { relayed, pins }.
  relayTodayFor(account) {
    const mine = this.relayLines().filter((l) => l.includes(`"account":"${account}"`));
    return { relayed: mine.length, pins: mine.filter((l) => l.includes(`"ops":["pin"]`)).length };
  }
  // The accounts being deleted (deletions.json: account -> { at, tx, from, data, cids }): written before the network's
  // operation, so a stop at any point leaves what is still to do; removed once nothing is left.
  deletions() { try { return JSON.parse(fs.readFileSync(path.join(this.dir, "deletions.json"), "utf8")); } catch (e) { if (e.code === "ENOENT") return {}; throw e; } }
  setDeletion(account, fields) {
    const all = this.deletions();
    if (fields === null) delete all[account]; else all[account] = { ...all[account], ...fields };
    const f = path.join(this.dir, "deletions.json"), tmp = f + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(all, null, 1), { mode: 0o600 }); fs.renameSync(tmp, f);
  }
  // What this service keeps about an account, deleted: the created account, its projects, its code's note and
  // addresses (the code stays used, without them), its address in the relay's log (the lines stay, for the limits).
  forget(account) {
    const same = (a) => typeof a === "string" && ethers.isAddress(a) && ethers.getAddress(a) === account;
    const rewrite = (name, line) => {
      const f = path.join(this.dir, name);
      let text; try { text = fs.readFileSync(f, "utf8"); } catch (e) { if (e.code === "ENOENT") return; throw e; }
      const out = text.split("\n").filter(Boolean).map((l) => { let o; try { o = JSON.parse(l); } catch (e) { return l; } return line(o, l); }).filter((l) => l !== null);
      fs.writeFileSync(f + ".tmp", out.map((l) => l + "\n").join(""), { mode: 0o600 }); fs.renameSync(f + ".tmp", f);
    };
    rewrite("created.jsonl", (o, l) => (same(o.up) ? null : l));
    rewrite("relay.jsonl", (o, l) => (same(o.account) ? JSON.stringify({ at: o.at, ops: (o.ops || []).map((x) => String(x).split(":0x")[0]), ok: o.ok }) : l));
    this.today = null;
    const all = this.load();
    for (const [h, i] of Object.entries(all)) if (same(i.up)) all[h] = { state: "used", id: i.id, created: i.created, expires: i.expires, usedAt: i.usedAt, deleted: true };
    this.save(all);
    this.setProjects(account, null);
    this.setCompany(account, false);
  }
  // The profile updates already served (the hash of their signed message): each is served once (audit A13).
  updateUsed(hash) {
    try { return fs.readFileSync(path.join(this.dir, "profile-updates.txt"), "utf8").split("\n").includes(hash); }
    catch (e) { if (e.code === "ENOENT") return false; throw e; }
  }
  markUpdate(hash) { fs.appendFileSync(path.join(this.dir, "profile-updates.txt"), hash + "\n", { mode: 0o600 }); }
  usedToday() {
    const day = new Date().toISOString().slice(0, 10);
    return Object.values(this.load()).filter((i) => i.usedAt && i.usedAt.slice(0, 10) === day).length;
  }
}

// ---------------------------------------------------------------- IPFS
const pin = (cfg, bytes, filename, type) => UPIpfs.add(cfg.ipfsApi, bytes, { filename, type, auth: cfg.ipfsAuthFile ? secret(cfg.ipfsAuthFile) : "" });
const dataUrlBytes = (u) => ethers.getBytes(ethers.decodeBase64(u.slice(u.indexOf(",") + 1)));
const dataUrlType = (u) => u.slice(5, u.indexOf(";"));
const EXT = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif" };

// ---------------------------------------------------------------- the service
// The receipt of a transaction, asked every 1.5 seconds until it comes or the time is up (null then). Not ethers'
// waitForTransaction, which looks once and then waits for the next block: on a chain that makes blocks only for
// transactions (the tests) that block may never come.
async function waitReceipt(provider, hash, ms) {
  const until = Date.now() + ms;
  for (;;) {
    try { const rc = await provider.getTransactionReceipt(hash); if (rc && rc.blockNumber) return rc; } catch (e) { /* the RPC failed once: ask again */ }
    if (Date.now() > until) return null;
    await new Promise((r) => setTimeout(r, 1500));
  }
}

class HttpError extends Error { constructor(status, code, extra) { super(code); this.status = status; this.code = code; this.extra = extra || {}; } }

function makeService(cfg) {
  const store = new Store(cfg.dataDir);
  // A code left "creating" by a stop before any transaction is open again; one with a signed transaction is
  // finished by reconcile() once the network can be read.
  { const all = store.load(); let n = 0; for (const k of Object.keys(all)) if (all[k].state === "creating" && !all[k].tx) { all[k].state = "open"; delete all[k].startedAt; n++; } if (n) store.save(all); }
  // cacheTimeout -1: ethers would otherwise answer identical RPC calls from a 250 ms cache, the gas wallet's
  // transaction count included, and two sends close together would reuse a nonce.
  const provider = new ethers.JsonRpcProvider(cfg.rpc, cfg.chainId, { staticNetwork: true, cacheTimeout: -1 });
  const wallet = new ethers.Wallet(secret(cfg.gasKeyFile), provider);
  // A creation stopped after its transaction was signed (audit A18): sent again if the network does not know it
  // (the same bytes: one account at most); once mined, the account is checked and listed (so the client finds it)
  // and the code used; else the code stays "creating" and alert.js reports it.
  async function reconcile() {
    const all = store.load();
    for (const [h, i] of Object.entries(all)) {
      if (!(i.state === "creating" || (i.state === "review" && i.unsent)) || !i.tx || !i.up) continue;
      try {
        let rc = await provider.getTransactionReceipt(i.tx);
        if (!rc && i.raw && i.state === "creating") { try { await provider.broadcastTransaction(i.raw); } catch (e) { console.error(`reconcile ${i.id}: sending again: ${e.shortMessage || e.message}`); } rc = await waitReceipt(provider, i.tx, cfg.confirmSeconds * 1000); }
        if (!rc) continue;
        if (rc.status === 1 && (await provider.getCode(i.up)) !== "0x") {
          if (!store.created().some((e) => e.up && ethers.getAddress(e.up) === ethers.getAddress(i.up))) store.log({ up: i.up, km: i.km, tx: i.tx, network: cfg.network, keys: i.keys || [], reconciled: true });
          store.update(h, { state: "used", usedAt: i.usedAt || new Date().toISOString(), raw: undefined, unsent: undefined });
          if (Array.isArray(i.projects) && store.projectsOf(i.up) === null) store.setProjects(i.up, i.projects);
          if (i.company === true) store.setCompany(i.up, true);
          console.log(`reconciled: ${i.up} created (tx ${i.tx}), code ${i.id} used`);
        } else { store.update(h, { state: "review", raw: undefined, unsent: undefined }); console.error(`reconciled: tx ${i.tx} of code ${i.id} failed: in review`); }
      } catch (e) { console.error(`reconcile ${i.id}: ${e.shortMessage || e.message}`); }
    }
  }
  const recent = new Map(); // ip -> [timestamps of the last minute]
  let queue = Promise.resolve(); // one creation at a time: one nonce sequence for the gas wallet

  function rateLimit(ip) {
    const now = Date.now();
    const list = (recent.get(ip) || []).filter((t) => now - t < 60000);
    if (list.length >= cfg.perIpPerMinute) throw new HttpError(429, "rate_limited");
    list.push(now); recent.set(ip, list);
  }
  // IP addresses are kept in memory for at most a minute (the privacy notice says so): forgotten every 30 seconds
  // once their last request is a minute old.
  const forget = setInterval(() => {
    const now = Date.now();
    for (const m of [recent, recentLookups, recentRelays, recentPairs, recentPairWaits]) for (const [k, v] of m) if (!v.some((t) => now - t < 60000)) m.delete(k);
    for (const [id, p] of pairs) if (p.expires < now) pairs.delete(id);
  }, 30000);
  forget.unref();

  function checkInvite(code) {
    const hash = hashCode(code);
    const inv = normalize(code).length === 12 ? store.load()[hash] : null;
    if (!inv || inv.state === "revoked") throw new HttpError(403, "invite_invalid");
    if (inv.state !== "open") throw new HttpError(409, "invite_used");
    if (Date.parse(inv.expires) < Date.now()) throw new HttpError(410, "invite_expired");
    return hash;
  }

  function checkRequest(body) {
    const { request, errors } = UPRequest.parse(body.request);
    const problems = errors.slice();
    if (request && request.network !== cfg.network) problems.push("network");
    if (request && request.controllers.length > cfg.maxControllers) problems.push("controllers");
    if (problems.length) throw new HttpError(400, "bad_request", { problems });
    let signer;
    try { signer = ethers.verifyMessage(UPRequest.signingMessage(request), body.signature); } catch (e) { throw new HttpError(400, "bad_signature"); }
    if (!request.controllers.some((c) => c.role === "admin" && c.address === signer)) throw new HttpError(400, "bad_signature");
    return request;
  }

  // The images and the LSP3Profile JSON on IPFS: the profile value (VerifiableURI) and its URL.
  // A file just added is announced to the IPFS network at once (Kubo's routing/provide, half a minute at most): on its
  // own the node announces it much later, and nobody finds it until then. Never fatal.
  async function announce(cid) {
    try {
      const r = await ipfsApi("routing/provide", cid, 30000);
      await r.arrayBuffer(); // answered as it goes: finished when the body ends
      if (!r.ok) console.error(`announce: ${cid}: HTTP ${r.status}`);
    } catch (e) { console.error(`announce: ${cid}: ${e.message}`); }
  }
  // One file announced, then asked from each public gateway in warmGateways until it answers (about a minute at
  // most); never fatal.
  async function warm(ipfsUrl) {
    const cid = String(ipfsUrl).replace(/^ipfs:\/\//, "");
    await announce(cid);
    for (const gw of cfg.warmGateways) {
      let ok = false;
      for (let i = 0; i < 4 && !ok; i++) {
        try { const r = await fetch(gw + cid, { signal: AbortSignal.timeout(15000) }); ok = r.ok; await r.arrayBuffer(); } catch (e) { ok = false; }
        if (!ok && i < 3) await new Promise((r) => setTimeout(r, 3000));
      }
      if (!ok) console.error(`warm: ${cid} not yet on ${new URL(gw).host}`);
    }
  }
  async function pinProfile(profile, imgs) {
    const images = {};
    for (const [kind, name] of [["avatar", "profile-image"], ["cover", "background-image"]]) {
      const im = imgs[kind];
      if (!im) continue;
      if (Array.isArray(im.entries)) { images[kind] = im.entries.length ? { entries: im.entries } : null; continue; }
      const bytes = dataUrlBytes(im.dataUrl), type = dataUrlType(im.dataUrl);
      images[kind] = { bytes, width: im.w, height: im.h, url: await pin(cfg, bytes, `${name}.${EXT[type]}`, type) };
    }
    const json = ethers.toUtf8Bytes(UPDeploy.lsp3Json(profile, images));
    const url = await pin(cfg, json, "LSP3Profile.json", "application/json");
    // Before the value is written on the account: the gateway of LUKSO's indexer (Universal Everything) asked for
    // the new files, so it has them when the change is seen. Content just added to ChainIntegrate's node is found by
    // others only once announced, and the indexer does not retry: a profile it could not fetch stays "anonymous".
    const urls = [url, ...Object.values(images).filter((im) => im && im.url).map((im) => im.url)];
    await Promise.all(urls.map(warm));
    return { value: UPDeploy.profileValue(json, url), url };
  }

  // `record(fields)` is called with the transaction already signed, before it is broadcast: the code's journal then
  // holds the account's address and the transaction (hash and bytes), so a stop at any point after cannot open the
  // code again for a second account (audit A18); at the next start reconcile() finishes it.
  async function create(request, record) {
    const { value } = await pinProfile(request.profile, request.images);
    const plan = UPDeploy.plan({ profileValue: value, controllers: request.controllers, salt: ethers.hexlify(crypto.randomBytes(32)), chainId: cfg.chainId });
    const { up, km } = await UPDeploy.addresses(provider, plan);
    if ((await provider.getCode(up)) !== "0x") throw new HttpError(502, "failed", { reason: "exists" });
    // Gas: estimated, with a margin; refused when the wallet would drop under minBalance.
    const gas = await provider.estimateGas({ from: wallet.address, to: plan.to, data: plan.data });
    const fee = await provider.getFeeData();
    const price = fee.maxFeePerGas || fee.gasPrice;
    const balance = await provider.getBalance(wallet.address);
    if (balance < gas * price * 2n + ethers.parseEther(cfg.minBalance)) {
      console.error(`LOW BALANCE: ${ethers.formatEther(balance)} on ${wallet.address}`);
      throw new HttpError(503, "unavailable");
    }
    const populated = await wallet.populateTransaction({ to: plan.to, data: plan.data, gasLimit: (gas * 12n) / 10n });
    const raw = await wallet.signTransaction(populated);
    const hash = ethers.keccak256(raw);
    record({ tx: hash, raw, up, km, keys: request.controllers.map((c) => c.address) });
    const tx = await provider.broadcastTransaction(raw);
    return { up, km, tx, plan };
  }

  async function handleCreate(body, ip) {
    rateLimit(ip);
    if (!body || typeof body.invite !== "string" || typeof body.signature !== "string") throw new HttpError(400, "bad_request", { problems: ["body"] });
    const hash = checkInvite(body.invite);
    const request = checkRequest(body);
    // Serial from here: the daily count, the code's state and the gas wallet's nonce.
    const run = queue.then(async () => {
      checkInvite(body.invite);
      if (store.usedToday() >= cfg.maxPerDay) { console.error("DAILY LIMIT reached"); throw new HttpError(429, "daily_limit"); }
      store.update(hash, { state: "creating", startedAt: new Date().toISOString() });
      let sent = null, signed = null;
      try {
        sent = await create(request, (f) => { signed = f; store.update(hash, { tx: f.tx, raw: f.raw, up: f.up, km: f.km, keys: f.keys }); });
        store.update(hash, { state: "review", tx: sent.tx.hash, up: sent.up, usedAt: new Date().toISOString(), raw: undefined });
        const rc = await waitReceipt(provider, sent.tx.hash, cfg.confirmSeconds * 1000);
        if (!rc || rc.status !== 1) throw new HttpError(502, "failed", { tx: sent.tx.hash });
        const problems = await UPDeploy.verify(provider, sent.plan, sent.up, sent.km, { blockTag: rc.blockNumber });
        if (problems.length) { store.log({ up: sent.up, tx: sent.tx.hash, problems }); throw new HttpError(502, "failed", { tx: sent.tx.hash }); }
        store.update(hash, { state: "used" });
        store.log({ up: sent.up, km: sent.km, tx: sent.tx.hash, network: cfg.network, keys: request.controllers.map((c) => c.address), ...(request.terms ? { terms: request.terms } : {}) });
        const inv = store.load()[hash];
        if (inv && Array.isArray(inv.projects)) store.setProjects(sent.up, inv.projects);
        if (inv && inv.company === true) store.setCompany(sent.up, true);
        console.log(`created ${sent.up} (${cfg.network}) tx ${sent.tx.hash}`);
        return { up: sent.up, km: sent.km, tx: sent.tx.hash, network: cfg.network };
      } catch (e) {
        // Before a signed transaction, the code is open again; after one (even if its sending failed or is unknown),
        // it stays in "review" for the operator, with the transaction.
        if (!signed) store.update(hash, { state: "open", startedAt: undefined });
        else if (!sent) store.update(hash, { state: "review", unsent: true, usedAt: new Date().toISOString() });
        if (e instanceof HttpError) throw e;
        console.error("create failed:", e.shortMessage || e.message);
        throw new HttpError(signed ? 502 : 503, signed ? "failed" : "unavailable", signed ? { tx: signed.tx } : {});
      }
    });
    queue = run.catch(() => {});
    return run;
  }

  // The account a key controls today: among the accounts this service created, the one where the key has
  // permissions on the network (so a device authorized later is found, and a revoked one is not). Without the
  // network, the keys written at the creation.
  async function handleLookup(body, ip) {
    rateLimitLookup(ip);
    if (!body || typeof body.address !== "string" || !ethers.isAddress(body.address)) throw new HttpError(400, "bad_request", { problems: ["address"] });
    const want = ethers.getAddress(body.address);
    const created = store.created().filter((e) => e.up).reverse();
    // The accounts where this key is likely first (written at the creation, or authorized through this service), then
    // the others: an unknown key still reads every account, but a known one costs one or two readings (audit U-08).
    const likely = new Set(created.filter((e) => Array.isArray(e.keys) && e.keys.includes(want)).map((e) => ethers.getAddress(e.up)));
    try { for (const l of fs.readFileSync(path.join(cfg.dataDir, "relay.jsonl"), "utf8").split("\n")) if (l.includes(`addDevice:`) && l.includes(want)) { try { likely.add(ethers.getAddress(JSON.parse(l).account)); } catch (e) { /* a broken line */ } } } catch (e) { /* none yet */ }
    const accounts = [...new Map(created.map((e) => [ethers.getAddress(e.up), e])).values()].sort((a, b) => likely.has(ethers.getAddress(b.up)) - likely.has(ethers.getAddress(a.up)));
    try {
      const data = UP_DATA.encodeFunctionData("getData", [UPRelay.permKey(want)]);
      for (const e of accounts) {
        const v = UP_DATA.decodeFunctionResult("getData", await provider.call({ to: e.up, data }))[0];
        if (v && v !== "0x" && BigInt(v) !== 0n) return { up: ethers.getAddress(e.up), network: e.network };
      }
      throw new HttpError(404, "not_found");
    } catch (err) {
      if (err instanceof HttpError) throw err;
      const hit = created.find((e) => Array.isArray(e.keys) && e.keys.includes(want));
      if (!hit) throw new HttpError(404, "not_found");
      return { up: hit.up, network: hit.network };
    }
  }
  // Whether this service created the account `address` (the account's own address, not a key's). Only for the
  // projects' servers (their key, compared in constant time); nothing is logged.
  async function handleAccountCheck(body, ip, ua, origin, headers = {}) {
    if (!cfg.projectKeys.length) throw new HttpError(404, "not_found");
    const m = /^Bearer\s+(\S+)$/.exec(String(headers.authorization || ""));
    const given = m ? crypto.createHash("sha256").update(m[1]).digest() : null;
    if (!given || !cfg.projectKeys.some((k) => crypto.timingSafeEqual(k.key, given))) throw new HttpError(401, "unauthorized");
    if (!body || typeof body.address !== "string" || !ethers.isAddress(body.address)) throw new HttpError(400, "bad_request", { problems: ["address"] });
    const want = ethers.getAddress(body.address);
    const account = store.created().some((e) => e.up && ethers.isAddress(e.up) && ethers.getAddress(e.up) === want && (!e.network || e.network === cfg.network));
    return { account, network: cfg.network, ...(account ? { projects: store.projectsOf(want) } : {}) };
  }
  const recentLookups = new Map();
  function rateLimitLookup(ip) {
    const now = Date.now();
    const list = (recentLookups.get(ip) || []).filter((t) => now - t < 60000);
    if (list.length >= 10) throw new HttpError(429, "rate_limited");
    list.push(now); recentLookups.set(ip, list);
  }

  // ---- operations on an account, gas paid by the service (LSP25 executeRelayCall; shared/relay.js)
  // Only accounts this service created; only what UPRelay.check allows (the profile, the signer's own name, the
  // calls in the projects' catalog, with its on-chain checks); simulated before sending, so a call the account's Key Manager or the target contract
  // would refuse costs nothing; a daily cap for the whole service, against a fault that repeats.
  const recentRelays = new Map();
  // Per account: today's operations and stored profiles, plus those in progress (reserved at once, so requests
  // arriving together cannot pass the limit). Returns the function that frees the reservation.
  const inFlight = new Map();
  function reserve(account, kind) {
    const t = store.relayTodayFor(account), f = inFlight.get(account) || { relayed: 0, pins: 0 };
    const max = cfg.demo && account === cfg.demo.account ? Math.min(cfg.demo.opsPerDay, cfg.maxRelayPerAccountPerDay) : cfg.maxRelayPerAccountPerDay;
    if (t.relayed + f.relayed >= max) throw new HttpError(429, "daily_limit", { reason: "account" });
    if (kind === "pin" && t.pins + f.pins >= cfg.maxPinsPerAccountPerDay) throw new HttpError(429, "daily_limit", { reason: "account_pins" });
    f.relayed++; if (kind === "pin") f.pins++;
    inFlight.set(account, f);
    let done = false;
    return () => { if (done) return; done = true; f.relayed--; if (kind === "pin") f.pins--; if (!f.relayed && !f.pins) inFlight.delete(account); };
  }
  function rateLimitRelay(ip) {
    const now = Date.now();
    const list = (recentRelays.get(ip) || []).filter((t) => now - t < 60000);
    if (list.length >= cfg.relayPerIpPerMinute) throw new HttpError(429, "rate_limited");
    list.push(now); recentRelays.set(ip, list);
  }
  const UP_OWNER = new ethers.Interface(["function owner() view returns (address)"]);
  // The account's keys, read from the network: [{ address, perms, name, index }] in the list's order.
  const UP_DATA = new ethers.Interface(["function getData(bytes32) view returns (bytes)", "function getDataBatch(bytes32[]) view returns (bytes[])"]);
  async function readControllers(account) {
    const call = async (fn, args) => UP_DATA.decodeFunctionResult(fn, await provider.call({ to: account, data: UP_DATA.encodeFunctionData(fn, args) }))[0];
    const lv = await call("getData", [UPRelay.ARRAY_KEY]);
    const n = lv && lv !== "0x" ? Number(BigInt(lv)) : 0;
    if (!n) return [];
    if (n > 50) throw new HttpError(409, "too_many_keys");
    const addrs = (await call("getDataBatch", [[...Array(n).keys()].map((i) => UPRelay.indexKey(i))])).map((v) => ethers.getAddress(ethers.dataSlice(v, 0, 20)));
    const more = await call("getDataBatch", [[...addrs.map((a) => UPRelay.permKey(a)), ...addrs.map((a) => UPRelay.nameKey(a)), ...addrs.map((a) => UPRelay.allowedCallsKey(a))]]);
    return addrs.map((address, i) => {
      const pv = more[i], nv = more[n + i], cv = more[2 * n + i];
      let name = "";
      try { name = nv && nv !== "0x" ? ethers.toUtf8String(nv).slice(0, 64) : ""; } catch (e) { name = ""; }
      return { address, perms: pv && pv !== "0x" ? BigInt(pv) : 0n, name, calls: String(cv || "0x").toLowerCase(), index: i };
    });
  }
  // "device": the permissions a device had at the creation before 0.5.0 (as UP Wallet's), still revocable. An access
  // of 0.5.x (SUPER_CALL) is an access to bring up to date (UPRelay.updateDevice), as one whose allowed calls are not
  // the catalog's of today.
  const OLD_DEVICE_PERMS = 0x100n | 0x400n | 0x40000n | 0x200000n | (1n << 23n);
  const roleOf = (perms) => (perms === UPRelay.ADMIN_PERMS ? "admin" : perms === UPRelay.ACCESS_PERMS || perms === UPRelay.OLD_ACCESS_PERMS ? "access"
    : perms === OLD_DEVICE_PERMS ? "device" : null);
  const toUpdate = (c) => roleOf(c.perms) === "access" && !UPRelay.accessUpToDate(c, cfg.chainId);
  async function knownAccount(body) {
    if (!body || typeof body.account !== "string" || !ethers.isAddress(body.account)) throw new HttpError(400, "bad_request", { problems: ["account"] });
    const account = ethers.getAddress(body.account);
    if (!store.created().some((e) => e.up && ethers.getAddress(e.up) === account)) throw new HttpError(403, "unknown_account");
    const keyManager = UP_OWNER.decodeFunctionResult("owner", await provider.call({ to: account, data: UP_OWNER.encodeFunctionData("owner") }))[0];
    return { account, keyManager: ethers.getAddress(keyManager) };
  }

  async function handleRelayNonce(body, ip) {
    rateLimitRelay(ip);
    const { account, keyManager } = await knownAccount(body);
    if (typeof body.signer !== "string" || !ethers.isAddress(body.signer)) throw new HttpError(400, "bad_request", { problems: ["signer"] });
    const raw = await provider.call({ to: keyManager, data: UPRelay.KM.encodeFunctionData("getNonce", [ethers.getAddress(body.signer), 0]) });
    const nonce = UPRelay.KM.decodeFunctionResult("getNonce", raw)[0];
    // The network's time (the latest block's), for the validity of what the key signs: the Key Manager checks it
    // against the block's time, not against the client's clock.
    const latest = await provider.getBlock("latest");
    return { account, keyManager, nonce: nonce.toString(), chainId: cfg.chainId, time: latest ? Number(latest.timestamp) : Math.floor(Date.now() / 1000) };
  }

  // Why the account's Key Manager (LSP6, LSP25) or the account refused: its custom error by name, else the raw data.
  const KM_ERRORS = new ethers.Interface([
    "error NoPermissionsSet(address from)", "error NotAuthorised(address from, string permission)",
    "error NotAllowedCall(address from, address to, bytes4 selector)", "error NotAllowedERC725YDataKey(address from, bytes32 dataKey)",
    "error NoERC725YDataKeysAllowed(address from)", "error NoCallsAllowed(address from)",
    "error InvalidRelayNonce(address signer, uint256 invalidNonce, bytes signature)", "error RelayCallBeforeStartTime()", "error RelayCallExpired()",
    "error InvalidPayload(bytes payload)", "error InvalidERC725Function(bytes4 invalidFunction)", "error CannotSendValueToSetData()",
    "error InvalidLSP6Target()", "error LSP6BatchExcessiveValueSent(uint256 totalValues, uint256 msgValue)",
    "error ERC725Y_DataKeysValuesLengthMismatch()", "error ERC725Y_MsgValueDisallowed()", "error ERC725X_InsufficientBalance(uint256 balance, uint256 value)",
  ]);
  function refusal(e) {
    let data = e && (e.data || (e.info && e.info.error && e.info.error.data) || (e.error && e.error.data));
    if (data && typeof data === "object" && data.data) data = data.data;
    if (typeof data === "string" && /^0x[0-9a-fA-F]{8}/.test(data)) {
      try {
        const err = KM_ERRORS.parseError(data);
        if (err) return `${err.name}(${err.args.map((x) => (typeof x === "string" && x.length > 70 ? x.slice(0, 18) + "…" : String(x))).join(", ")})`.slice(0, 200);
      } catch (x) { /* not one of these */ }
      return `revert ${data.slice(0, 74)}`;
    }
    return String((e && (e.shortMessage || e.reason)) || "reverted").slice(0, 200);
  }
  const opName = (i) => (i.op === "project" ? `${i.project}:${i.fn.split("(")[0]}` : i.op === "addDevice" ? `addDevice:${i.role}:${i.address}` : i.op === "removeDevice" || i.op === "updateDevice" ? `${i.op}:${i.address}` : i.op);

  // ---- an account deleted by its owner (docs/mobile-onboarding.md, 8; asked in the Android app): the relay's
  // closeAccount leaves the account with no key; then what this service keeps about it is deleted, and its profiles
  // and pictures are unpinned from the IPFS node, the earlier versions included (found from the account's own events).
  // Never ChainIntegrate's own accounts nor the demo's.
  const closable = (account) => !cfg.operators.includes(account) && !(cfg.demo && cfg.demo.account === account);
  const DATA_CHANGED = new ethers.Interface(["event DataChanged(bytes32 indexed dataKey, bytes dataValue)"]);
  const ipfsApi = (what, cid, ms) => fetch(`${cfg.ipfsApi.replace(/\/+$/, "")}/api/v0/${what}?arg=${encodeURIComponent(cid)}`,
    { method: "POST", headers: cfg.ipfsAuthFile ? { Authorization: secret(cfg.ipfsAuthFile) } : {}, signal: AbortSignal.timeout(ms) });
  const cidOf = (url) => { const m = /^ipfs:\/\/([a-zA-Z0-9]{46,100})$/.exec(String(url)); return m ? m[1] : null; };
  // A profile value's files: its JSON and the pictures it names. Throws when the JSON cannot be read.
  async function profileFiles(value) {
    const v = UPRelay.profileValue(value), cid = v && cidOf(v.url);
    if (!cid) return [];
    const r = await ipfsApi("cat", cid, 20000);
    if (!r.ok) throw new Error(`cat ${r.status}`);
    const bytes = new Uint8Array(await r.arrayBuffer());
    if (ethers.keccak256(bytes) !== v.hash) throw new Error("hash");
    const p = JSON.parse(ethers.toUtf8String(bytes)).LSP3Profile || {};
    return [cid, ...[p.profileImage, p.backgroundImage].flatMap((l) => (Array.isArray(l) ? l : [])).map((e) => cidOf(e && e.url)).filter(Boolean)];
  }
  const profileNow = async (account) => UP_DATA.decodeFunctionResult("getData", await provider.call({ to: account, data: UP_DATA.encodeFunctionData("getData", [UPDeploy.LSP3_KEY]) }))[0];
  // Every profile the account had, from its DataChanged events, 50,000 blocks at a time.
  async function profileHistory(account, from) {
    const values = new Set(), last = await provider.getBlockNumber();
    for (let a = from; a <= last; a += 50000) {
      const logs = await provider.getLogs({ address: account, fromBlock: a, toBlock: Math.min(a + 49999, last), topics: [DATA_CHANGED.getEvent("DataChanged").topicHash, UPDeploy.LSP3_KEY] });
      for (const l of logs) { const v = DATA_CHANGED.parseLog(l).args.dataValue; if (v && v !== "0x") values.add(v); }
    }
    return [...values];
  }
  let cleaning = Promise.resolve();
  const finishDeletions = () => (cleaning = cleaning.then(async () => {
    for (const [account, d] of Object.entries(store.deletions())) {
      try {
        if (!d.data) {
          // Stopped around the network's operation: done only if the account has no key left.
          if ((await readControllers(account)).length) { if (Date.now() - Date.parse(d.at) > 2 * 3600000) store.setDeletion(account, null); continue; }
          store.forget(account); store.setDeletion(account, { data: true });
        }
        let cids = d.cids;
        if (!cids) {
          cids = [];
          // A version whose file cannot be read is asked again for some hours, then only the file itself is removed.
          for (const v of await profileHistory(account, d.from || 0)) {
            try { cids.push(...await profileFiles(v)); }
            catch (e) { if ((d.tries || 0) < 5) throw e; cids.push(cidOf(UPRelay.profileValue(v).url)); }
          }
          store.setDeletion(account, { cids: (cids = [...new Set(cids)]) });
        }
        if (cids.length) {
          // A file another account's profile uses (the same picture) stays.
          const kept = new Set();
          for (const up of new Set(store.created().filter((e) => e.up).map((e) => ethers.getAddress(e.up)))) {
            let files = [];
            const now = await profileNow(up);
            try { files = await profileFiles(now); } catch (e) { /* not on this node: nothing of it to keep here */ }
            for (const c of files) kept.add(c);
          }
          for (const c of cids) {
            if (kept.has(c)) continue;
            const r = await ipfsApi("pin/rm", c, 20000);
            if (!r.ok && !/not pinned/.test(await r.text())) throw new Error(`pin/rm ${r.status}`);
          }
        }
        store.setDeletion(account, null);
        console.log("an account deleted: its data and files removed");
      } catch (e) { store.setDeletion(account, { tries: (d.tries || 0) + 1 }); console.error(`deletion not finished, tried again later: ${e.shortMessage || e.message}`); }
    }
  }).catch((e) => console.error("deletions:", e.message)));
  setInterval(finishDeletions, 3600000).unref();
  async function handleRelay(body, ip) {
    rateLimitRelay(ip);
    const { account, keyManager } = await knownAccount(body);
    let nonce, validity, payload, signature;
    try {
      nonce = BigInt(body.nonce); validity = BigInt(body.validity);
      payload = ethers.hexlify(body.payload); signature = ethers.Signature.from(body.signature).serialized;
    } catch (e) { throw new HttpError(400, "bad_request", { problems: ["fields"] }); }
    const { start, end } = UPRelay.splitValidity(validity);
    const now = BigInt(Math.floor(Date.now() / 1000));
    if (start > now + 60n || end <= now || end > now + 3600n) throw new HttpError(400, "bad_request", { problems: ["validity"] });
    const digest = UPRelay.digest({ chainId: cfg.chainId, keyManager, nonce, validity, value: 0n, payload });
    const signer = ethers.recoverAddress(digest, signature);
    const allowed = UPRelay.check(payload, { signer, chainId: cfg.chainId, account });
    if (!allowed.ok) throw new HttpError(400, "not_allowed", { reason: allowed.error });
    // A project's operation only for an account that has the project (projects.json; an account not listed has all).
    const assigned = store.projectsOf(account);
    // (but not one given by name only, `optIn`).
    if (allowed.items[0] && allowed.items[0].op === "project" && !UPCatalog.mayUse(UPCatalog.projectById(allowed.items[0].project), assigned)) throw new HttpError(403, "not_allowed", { reason: "project_not_assigned" });
    // A device authorized or revoked: checked against the account's current list of keys, and the payload must be
    // exactly the one shared/relay.js builds from it (nothing else written).
    const closing = !!allowed.items[0] && allowed.items[0].op === "closeAccount";
    if (closing) {
      if (!closable(account)) throw new HttpError(403, "not_allowed", { reason: "account_kept" });
      if (store.isCompany(account)) { console.error(`deletion refused: ${account} is a company's account (signer ${signer})`); throw new HttpError(403, "not_allowed", { reason: "company_account" }); }
      const list = await readControllers(account), me = list.find((c) => c.address === signer);
      if (!me || roleOf(me.perms) !== "admin") throw new HttpError(403, "not_allowed", { reason: "admin_only" });
      if (UPRelay.closeAccount({ list: list.map((c) => c.address) }).toLowerCase() !== payload.toLowerCase()) throw new HttpError(409, "not_allowed", { reason: "keys_changed" });
    }
    const dc = allowed.items[0] && ["addDevice", "removeDevice", "updateDevice"].includes(allowed.items[0].op) ? allowed.items[0] : null;
    if (dc && dc.op === "updateDevice") {
      const it = (await readControllers(account)).find((c) => c.address === dc.address);
      if (!it || roleOf(it.perms) !== "access") throw new HttpError(400, "not_allowed", { reason: "not_a_device" });
      if (!toUpdate(it)) throw new HttpError(409, "not_allowed", { reason: "up_to_date" });
    } else if (dc) {
      const list = await readControllers(account);
      const addrs = list.map((c) => c.address);
      if (list.length !== dc.length) throw new HttpError(409, "not_allowed", { reason: "keys_changed" });
      if (dc.op === "addDevice" && addrs.includes(dc.address)) throw new HttpError(409, "not_allowed", { reason: "already_a_key" });
      if (dc.op === "removeDevice") {
        const it = list.find((c) => c.address === dc.address);
        if (!it || !roleOf(it.perms)) throw new HttpError(400, "not_allowed", { reason: "not_a_device" });
        const same = (legacy) => UPRelay.removeDevice({ list: addrs, address: dc.address, legacy }).toLowerCase() === payload.toLowerCase();
        if (!same(false) && !same(true)) throw new HttpError(400, "not_allowed", { reason: "device_change" });
      }
    }
    let met;
    try { met = await UPCatalog.checkNeeds(provider, allowed.needs); } catch (e) { throw new HttpError(503, "unavailable"); }
    if (!met.ok) throw new HttpError(400, "not_allowed", { reason: met.reason });
    const data = UPRelay.KM.encodeFunctionData("executeRelayCall", [signature, nonce, validity, payload]);
    const release = reserve(account, "relay");
    // A validity that starts after the latest block (a client clock a little ahead; blocks come every ~12 s): wait,
    // within a minute and a half, for the network to reach it, else the Key Manager refuses it (RelayCallBeforeStartTime).
    if (start > 0n) {
      for (let i = 0; i < 30; i++) {
        const b = await provider.getBlock("latest");
        if (!b || BigInt(b.timestamp) >= start) break;
        await new Promise((r) => setTimeout(r, 3000));
      }
    }
    const run = queue.then(async () => {
      if (store.relayToday() >= cfg.maxRelayPerDay) { console.error("RELAY DAILY LIMIT reached"); throw new HttpError(429, "daily_limit"); }
      // The Key Manager checks the signer's permissions and the nonce, the account checks the call: a refusal shows here.
      let gas;
      try { gas = await provider.estimateGas({ from: wallet.address, to: keyManager, data }); }
      catch (e) {
        const reason = refusal(e);
        console.error(`relay refused ${account} signer ${signer}: ${reason}`);
        throw new HttpError(422, "refused", { reason });
      }
      // One operation never costs more than maxRelayGas (audit U-01).
      if (gas > cfg.maxRelayGas) { console.error(`relay refused ${account}: gas ${gas}`); throw new HttpError(422, "refused", { reason: "too_much_gas" }); }
      const fee = await provider.getFeeData();
      const balance = await provider.getBalance(wallet.address);
      if (balance < gas * (fee.maxFeePerGas || fee.gasPrice) * 2n + ethers.parseEther(cfg.minBalance)) {
        console.error(`LOW BALANCE: ${ethers.formatEther(balance)} on ${wallet.address}`);
        throw new HttpError(503, "unavailable");
      }
      if (closing) {
        const made = store.created().find((e) => e.up && ethers.getAddress(e.up) === account);
        const rc = made && made.tx ? await provider.getTransactionReceipt(made.tx).catch(() => null) : null;
        store.setDeletion(account, { at: new Date().toISOString(), from: rc ? rc.blockNumber : 0 });
      }
      const tx = await wallet.sendTransaction({ to: keyManager, data, gasLimit: (gas * 13n) / 10n });
      const rc = await waitReceipt(provider, tx.hash, cfg.confirmSeconds * 1000);
      const ok = !!rc && rc.status === 1;
      store.relayLog({ account, signer, ops: allowed.items.map(opName), tx: tx.hash, ok });
      console.log(`relay ${account} ${allowed.items.map(opName).join("+")} tx ${tx.hash} ${ok ? "ok" : "FAILED"}`);
      if (closing && rc) {
        if (ok) { store.forget(account); store.setDeletion(account, { data: true }); finishDeletions(); }
        else store.setDeletion(account, null);
      }
      if (!ok) throw new HttpError(502, "failed", { tx: tx.hash });
      return { tx: tx.hash, ops: allowed.items };
    }).finally(release);
    queue = run.catch(() => {});
    return run;
  }

  // ---- invitations from ChainIntegrate's page (web/invites.html), for the keys in `operators` only.
  // One signature opens a session of 2 hours, for that browser only (its address and user agent): the page asks a
  // challenge for its address, a sign-in message in the EIP-4361 (SIWE) format, so wallets check it comes from this
  // site; the operator signs it (personal_sign, a key, or an account checked with ERC-1271: whatever key the
  // account's Key Manager accepts, SIGN, decides; a key no longer fit is revoked on the account. Maintainer's
  // decision and assessment, 2026-12-14: no decrease in security, the main control being that the signature is
  // the operator account's, accepted by its own Key Manager for a key it authorized to sign); the service answers a session token kept in memory only. Each
  // sign-in is written to admin.jsonl, and alert.js e-mails it; each action names its operator in the journal; a
  // daily limit on the codes made this way (audit U-02).
  const SESSION_MS = 2 * 3600000;
  const browserOf = (ip, ua) => crypto.createHash("sha256").update(`${ip}\n${String(ua || "")}`).digest("hex");
  const challenges = new Map(); // nonce -> { address, message, at }
  const sessions = new Map();   // token -> { operator, until }
  const recentAdmin = new Map();
  function rateLimitAdmin(ip) {
    const now = Date.now();
    const list = (recentAdmin.get(ip) || []).filter((t) => now - t < 60000);
    if (list.length >= 30) throw new HttpError(429, "rate_limited");
    list.push(now); recentAdmin.set(ip, list);
  }
  const adminOn = () => { if (!cfg.operators.length) throw new HttpError(403, "disabled"); };
  const operatorOf = (a) => (typeof a === "string" && ethers.isAddress(a) ? cfg.operators.find((o) => o === ethers.getAddress(a)) : null);
  const ERC1271 = new ethers.Interface(["function isValidSignature(bytes32, bytes) view returns (bytes4)"]);
  async function handleAdminChallenge(body, ip) {
    rateLimitAdmin(ip); adminOn();
    const operator = operatorOf(body && body.address);
    if (!operator) throw new HttpError(403, "not_an_operator");
    const nonce = crypto.randomBytes(16).toString("hex");
    const site = new URL(cfg.siteUrl), now = new Date();
    const message = `${site.host} wants you to sign in with your Ethereum account:\n${operator}\n\n` +
      `Sign in to ChainIntegrate's invitations page.\n\nURI: ${site.origin}/invites.html\nVersion: 1\nChain ID: ${cfg.chainId}\n` +
      `Nonce: ${nonce}\nIssued At: ${now.toISOString()}\nExpiration Time: ${new Date(now.getTime() + 5 * 60000).toISOString()}`;
    challenges.set(nonce, { operator, message, at: Date.now() });
    return { nonce, message };
  }
  async function handleAdminSession(body, ip, ua) {
    rateLimitAdmin(ip); adminOn();
    const ch = body && challenges.get(String(body.nonce || ""));
    if (ch) challenges.delete(String(body.nonce));
    if (!ch || Date.now() - ch.at > 5 * 60000) throw new HttpError(401, "challenge_expired");
    let ok = false, signedBy = null;
    try {
      const sig = ethers.Signature.from(body.signature).serialized;
      const key = ethers.verifyMessage(ch.message, sig);
      if (key === ch.operator) { ok = true; signedBy = key; }
      else if ((await provider.getCode(ch.operator)) !== "0x") {
        const r = ERC1271.decodeFunctionResult("isValidSignature", await provider.call({ to: ch.operator, data: ERC1271.encodeFunctionData("isValidSignature", [ethers.hashMessage(ch.message), sig]) }))[0];
        ok = r === "0x1626ba7e"; signedBy = key;
      }
    } catch (e) { ok = false; }
    if (!ok) { console.error(`invitations: a failed sign-in for ${ch.operator}`); throw new HttpError(401, "bad_signature"); }
    const token = crypto.randomBytes(32).toString("hex");
    sessions.set(token, { operator: ch.operator, until: Date.now() + SESSION_MS, browser: browserOf(ip, ua) });
    adminLog({ event: "signin", operator: ch.operator, key: signedBy });
    console.log(`invitations: ${ch.operator} signed in (key ${signedBy})`);
    return { token, operator: ch.operator, until: new Date(Date.now() + SESSION_MS).toISOString() };
  }
  const adminLog = (entry) => fs.appendFileSync(path.join(cfg.dataDir, "admin.jsonl"), JSON.stringify({ at: new Date().toISOString(), ...entry }) + "\n", { mode: 0o600 });
  async function handleAdminInvites(body, ip, ua) {
    rateLimitAdmin(ip); adminOn();
    const s = body && typeof body.token === "string" ? sessions.get(body.token) : null;
    if (!s || s.until < Date.now() || !cfg.operators.includes(s.operator)) { if (s) sessions.delete(body.token); throw new HttpError(401, "signed_out"); }
    if (s.browser !== browserOf(ip, ua)) { console.error(`invitations: ${s.operator}'s session used from another browser`); throw new HttpError(401, "signed_out"); }
    const list = () => store.invites().reverse().slice(0, 200).map((i) => ({ id: i.id, state: i.state, created: i.created, expires: i.expires, note: i.note || "", up: i.up || null, by: i.by || null, projects: Array.isArray(i.projects) ? i.projects : null }));
    // The projects chosen: catalog ids, none twice, at least one; null for all of them.
    const projectsIn = (v) => {
      if (v === null || v === undefined) return null;
      const ids = new Set(UPCatalog.PROJECTS.map((p) => p.id));
      if (!Array.isArray(v) || !v.length || v.some((x) => !ids.has(x)) || new Set(v).size !== v.length) throw new HttpError(400, "bad_request", { problems: ["projects"] });
      return UPCatalog.PROJECTS.map((p) => p.id).filter((id) => v.includes(id));
    };
    // Whether it is a company's account: true or false, undefined to leave it as it is.
    const companyIn = (v) => { if (v !== undefined && typeof v !== "boolean") throw new HttpError(400, "bad_request", { problems: ["company"] }); return v; };
    // The accounts this service created, newest first, with their code's note, their projects and the company's mark.
    const accounts = () => {
      const notes = new Map(store.invites().filter((i) => i.up).map((i) => [ethers.getAddress(i.up), i.note || ""]));
      const assigned = store.projectsAll(), companies = store.companies();
      return [...new Map(store.created().filter((e) => e.up && ethers.isAddress(e.up)).map((e) => [ethers.getAddress(e.up), e])).values()].reverse().slice(0, 500)
        .map((e) => { const up = ethers.getAddress(e.up); return { up, created: e.at, note: notes.get(up) || "", projects: Array.isArray(assigned[up]) ? assigned[up] : null, company: companies[up] === true }; });
    };
    const catalog = () => UPCatalog.PROJECTS.map((p) => ({ id: p.id, name: p.name, ...(p.optIn ? { optIn: true } : {}) }));
    if (body.action === "list") return { invites: list(), accounts: accounts(), projects: catalog() };
    if (body.action === "projects") {
      if (typeof body.account !== "string" || !ethers.isAddress(body.account)) throw new HttpError(400, "bad_request", { problems: ["account"] });
      const up = ethers.getAddress(body.account);
      if (!store.created().some((e) => e.up && ethers.isAddress(e.up) && ethers.getAddress(e.up) === up)) throw new HttpError(404, "not_found");
      const projects = projectsIn(body.projects), company = companyIn(body.company);
      store.setProjects(up, projects);
      console.log(`invitations: ${s.operator} set the projects of ${up}: ${projects ? projects.join(",") : "all"}`);
      if (company !== undefined && company !== store.isCompany(up)) { store.setCompany(up, company); console.log(`invitations: ${s.operator} marked ${up} as ${company ? "a company's account" : "a person's account"}`); }
      return { invites: list(), accounts: accounts(), projects: catalog() };
    }
    if (body.action === "create") {
      const days = Math.round(Number(body.days || cfg.inviteDays));
      if (!(days >= 1 && days <= 90)) throw new HttpError(400, "bad_request", { problems: ["days"] });
      const today = new Date().toISOString().slice(0, 10);
      if (store.invites().filter((i) => i.by && i.created.startsWith(today)).length >= cfg.maxInvitesPerDay) throw new HttpError(429, "daily_limit");
      const note = String(body.note || "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 80);
      const inv = store.newInvite({ days, note, by: s.operator, projects: projectsIn(body.projects), company: companyIn(body.company) === true });
      // The code's id only: its note often names the client, and the journal is no place for it (audit U-08).
      console.log(`invitations: ${s.operator} made code ${inv.id}`);
      return { ...inv, link: `${cfg.siteUrl}#invito=${inv.code}`, invites: list(), accounts: accounts(), projects: catalog() };
    }
    if (body.action === "revoke") {
      const r = store.revoke(String(body.id || ""));
      if (r.error === "unknown") throw new HttpError(404, "not_found");
      if (!r.ok) throw new HttpError(409, "not_open", { state: r.state });
      console.log(`invitations: ${s.operator} revoked code ${body.id}`);
      return { invites: list(), accounts: accounts(), projects: catalog() };
    }
    throw new HttpError(400, "bad_request", { problems: ["action"] });
  }
  setInterval(() => {
    const now = Date.now();
    for (const [k, v] of challenges) if (now - v.at > 5 * 60000) challenges.delete(k);
    for (const [k, v] of sessions) if (v.until < now) sessions.delete(k);
    for (const [ip, l] of recentAdmin) if (!l.some((t) => now - t < 60000)) recentAdmin.delete(ip);
  }, 60000).unref();

  // ---- reading the network for the extension (the projects' pages and the confirmation window): the extension is
  // public code and cannot hold the node's access key, so it reads through here. Only reading methods, one call per
  // request, small, limited per IP; nothing is logged.
  const RPC_READ = new Set(["eth_chainId", "eth_blockNumber", "eth_call", "eth_estimateGas", "eth_gasPrice", "eth_feeHistory", "eth_maxPriorityFeePerGas",
    "eth_getBalance", "eth_getCode", "eth_getStorageAt", "eth_getTransactionCount", "eth_getTransactionByHash", "eth_getTransactionReceipt",
    "eth_getBlockByNumber", "eth_getBlockByHash", "eth_getLogs"]);
  const MAX_LOG_BLOCKS = 100000n;
  const recentRpc = new Map();
  function logsFilterOk(f) {
    if (!f || typeof f !== "object" || !f.address) return false;
    if (f.blockHash) return f.fromBlock === undefined && f.toBlock === undefined;
    try { const a = BigInt(f.fromBlock), b = BigInt(f.toBlock); return a <= b && b - a <= MAX_LOG_BLOCKS; } catch (e) { return false; }
  }
  // From the extension (its origin) or the Android app (no browser origin; its native code says
  // "x-chainintegrate-client: android"). Neither is a secret, and none could be (an APK or an extension is public):
  // what protects the node is that only reads pass, with these limits, and that its address and key stay here.
  async function handleRpc(body, ip, ua, origin, headers = {}) {
    const fromApp = !origin && String(headers["x-chainintegrate-client"] || "") === "android";
    if (!fromApp && !cfg.rpcOrigins.includes(String(origin || ""))) throw new HttpError(403, "not_allowed", { reason: "rpc_origin" });
    const now = Date.now();
    const list = (recentRpc.get(ip) || []).filter((t) => now - t < 60000);
    if (list.length >= cfg.rpcPerIpPerMinute) throw new HttpError(429, "rate_limited");
    list.push(now); recentRpc.set(ip, list);
    const id = body && (typeof body.id === "number" || typeof body.id === "string") ? body.id : 1;
    if (!body || typeof body !== "object" || Array.isArray(body) || !RPC_READ.has(body.method) || !Array.isArray(body.params || []) || JSON.stringify(body).length > 16384)
      throw new HttpError(400, "not_allowed", { reason: "rpc_method" });
    const params = body.params || [];
    if (body.method === "eth_getLogs" && !logsFilterOk(params[0])) throw new HttpError(400, "not_allowed", { reason: "rpc_logs_range" });
    let b;
    try {
      const r = await fetch(cfg.rpc, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: body.method, params }), signal: AbortSignal.timeout(15000) });
      b = await r.json();
    } catch (e) { throw new HttpError(502, "upstream"); }
    if (b && b.error) return { jsonrpc: "2.0", id, error: { code: Number.isInteger(b.error.code) ? b.error.code : -32603, message: String(b.error.message || "error").slice(0, 300), ...(b.error.data !== undefined ? { data: b.error.data } : {}) } };
    if (!b || !("result" in b)) throw new HttpError(502, "upstream");
    return { jsonrpc: "2.0", id, result: b.result };
  }
  setInterval(() => { const now = Date.now(); for (const [ip, l] of recentRpc) if (!l.some((t) => now - t < 60000)) recentRpc.delete(ip); }, 30000).unref();

  // A new profile on IPFS for an existing account, asked by one of its keys; the extension then writes its value
  // with the relay. Counted with the relay's operations (daily cap).
  const UP_GETDATA = new ethers.Interface(["function getData(bytes32) view returns (bytes)"]);
  // The current profile's picture entries, read from the account and the IPFS node, checked against the hash written
  // on the account: [] when there is none or it cannot be read.
  // The account's current profile (LSP3Profile), read from the account and the IPFS node and checked against the hash
  // written on the account: the JSON's LSP3Profile object, or null when there is none or it cannot be read.
  async function currentProfile(account) {
    try {
      const value = UP_GETDATA.decodeFunctionResult("getData", await provider.call({ to: account, data: UP_GETDATA.encodeFunctionData("getData", [UPDeploy.LSP3_KEY]) }))[0];
      const b = ethers.getBytes(value);
      if (b.length < 40 || ethers.hexlify(b.slice(0, 8)) !== "0x00006f357c6a0020") return null;
      const hash = ethers.hexlify(b.slice(8, 40)), cid = ethers.toUtf8String(b.slice(40)).replace(/^ipfs:\/\//, "");
      const res = await fetch(cfg.ipfsApi.replace(/\/+$/, "") + "/api/v0/cat?arg=" + encodeURIComponent(cid), { method: "POST", headers: cfg.ipfsAuthFile ? { Authorization: secret(cfg.ipfsAuthFile) } : {}, signal: AbortSignal.timeout(20000) });
      const bytes = new Uint8Array(await res.arrayBuffer());
      if (!res.ok || ethers.keccak256(bytes) !== hash) return null;
      const p = JSON.parse(ethers.toUtf8String(bytes)).LSP3Profile;
      return p && typeof p === "object" ? p : null;
    } catch (e) { return null; }
  }
  // Its picture entries (ipfs:// only): [] when none.
  async function currentPictures(account) {
    const p = await currentProfile(account);
    const list = p && p.profileImage;
    return Array.isArray(list) ? list.slice(0, 4).filter((e) => e && typeof e.url === "string" && /^ipfs:\/\//.test(e.url)) : [];
  }

  // What the extension shows of the account after a restore from the backup (it kept nothing else): the profile's
  // name, description and picture, and the signer's name on the account. All public on the network already.
  // The picture of the account's card (shared/card.js): from this service's IPFS node only, its bytes matched with the
  // profile's keccak256(bytes) hash, at most CARD_MAX bytes and a PNG, JPEG, WebP or GIF (by its first bytes); the
  // entry closest to 128 pixels first. A data: URL (the windows load no picture from the network), or null.
  const CARD_MAX = 200 * 1024;
  async function cardPicture(entries) {
    const list = entries.filter((e) => e.verification && e.verification.method === "keccak256(bytes)" && ethers.isHexString(e.verification.data, 32))
      .sort((a, b) => Math.abs((a.width || 0) - 128) - Math.abs((b.width || 0) - 128)).slice(0, 3);
    for (const e of list) {
      try {
        const res = await fetch(cfg.ipfsApi.replace(/\/+$/, "") + "/api/v0/cat?arg=" + encodeURIComponent(e.url.slice(7)) + "&length=" + (CARD_MAX + 1),
          { method: "POST", headers: cfg.ipfsAuthFile ? { Authorization: secret(cfg.ipfsAuthFile) } : {}, signal: AbortSignal.timeout(10000) });
        if (!res.ok) continue;
        const bytes = new Uint8Array(await res.arrayBuffer());
        if (bytes.length > CARD_MAX || ethers.keccak256(bytes) !== e.verification.data.toLowerCase()) continue;
        const head = Buffer.from(bytes.slice(0, 12));
        const type = head.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ? "png"
          : head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff ? "jpeg"
          : head.slice(0, 4).toString("latin1") === "RIFF" && head.slice(8, 12).toString("latin1") === "WEBP" ? "webp"
          : /^GIF8[79]a$/.test(head.slice(0, 6).toString("latin1")) ? "gif" : null;
        if (type) return { url: e.url, data: `data:image/${type};base64,` + Buffer.from(bytes).toString("base64") };
      } catch (err) { /* the next entry */ }
    }
    return null;
  }
  const recentCards = new Map();

  async function handleProfileRead(body, ip) {
    // The card (body.card): the account's name and picture only, for the confirmation windows and the account pages,
    // opened often: a limit of its own, not the relay's, so it never takes an operation's place. body.have: the
    // picture the client already holds (its ipfs:// URL): then its bytes are not sent again.
    if (body && body.card === true) {
      const now = Date.now(), list = (recentCards.get(ip) || []).filter((t) => now - t < 60000);
      if (list.length >= 30) throw new HttpError(429, "rate_limited");
      list.push(now); recentCards.set(ip, list);
      const { account } = await knownAccount(body);
      const p = await currentProfile(account);
      if (!p) return { account, readable: false };
      const entries = Array.isArray(p.profileImage) ? p.profileImage.filter((e) => e && typeof e.url === "string" && /^ipfs:\/\/[a-zA-Z0-9]{46,100}$/.test(e.url)) : [];
      const urls = entries.map((e) => e.url);
      const name = typeof p.name === "string" ? p.name.slice(0, 64) : "";
      if (!entries.length) return { account, readable: true, name, picture: null };
      if (typeof body.have === "string" && urls.includes(body.have)) return { account, readable: true, name, picture: body.have, same: true };
      const pic = await cardPicture(entries);
      return { account, readable: true, name, picture: pic ? pic.url : null, pictureData: pic ? pic.data : null };
    }
    rateLimitRelay(ip);
    const { account } = await knownAccount(body);
    const p = (await currentProfile(account)) || {};
    const pics = Array.isArray(p.profileImage) ? p.profileImage.filter((e) => e && typeof e.url === "string" && /^ipfs:\/\/[a-zA-Z0-9]{46,100}$/.test(e.url)) : [];
    pics.sort((a, b) => Math.abs((a.width || 0) - 256) - Math.abs((b.width || 0) - 256));
    let deviceName = null;
    if (typeof body.signer === "string" && ethers.isAddress(body.signer)) {
      try {
        const v = UP_GETDATA.decodeFunctionResult("getData", await provider.call({ to: account, data: UP_GETDATA.encodeFunctionData("getData", [UPRelay.nameKey(ethers.getAddress(body.signer))]) }))[0];
        deviceName = v && v !== "0x" ? ethers.toUtf8String(v).slice(0, 64) : null;
      } catch (e) { deviceName = null; }
    }
    const text = (v, n) => (typeof v === "string" ? v.slice(0, n) : "");
    // The account's devices (its keys but LUKSO's LSP1 delegate), for the extension's list; null when unreadable.
    let ctrl = null;
    try { ctrl = await readControllers(account); } catch (e) { ctrl = null; }
    const devices = ctrl && ctrl.filter((c) => roleOf(c.perms)).map((c) => ({ address: c.address, name: c.name, role: roleOf(c.perms), update: toUpdate(c) }));
    const me = devices && typeof body.signer === "string" && ethers.isAddress(body.signer) ? devices.find((d) => d.address === ethers.getAddress(body.signer)) : null;
    return { account, name: text(p.name, 64), description: text(p.description, 1000), picture: pics.length ? pics[0].url : null, deviceName,
      devices, keys: ctrl && ctrl.map((c) => c.address), role: me ? me.role : null, projects: store.projectsOf(account), company: store.isCompany(account) };
  }


  // ---- adding a phone with a QR (shared/pair.js, android/README.md): a mailbox for a few minutes. The extension
  // opens it for an account of this service ("open": an id for the QR, a token only the extension has), the phone
  // leaves its key's address there, signed with that key ("answer", once), the extension collects it ("wait").
  // In memory only, nothing written or logged: it holds an address and decides nothing (the authorization is the
  // extension's addDevice, confirmed by the client after comparing the 4-digit code; the Key Manager decides).
  const pairs = new Map(); // id -> { account, token (sha256), expires, address }
  const recentPairs = new Map(), recentPairWaits = new Map();
  const limitIn = (map, ip, max) => {
    const now = Date.now(), list = (map.get(ip) || []).filter((t) => now - t < 60000);
    if (list.length >= max) throw new HttpError(429, "rate_limited");
    list.push(now); map.set(ip, list);
  };
  const sha = (s) => crypto.createHash("sha256").update(String(s)).digest();

  // ---- the demo account (cfg.demo): its phones authorized and removed by the service with the account's own
  // administrator key, through this service's relay (the same checks as a client's operation). One at a time.
  const demoWallet = cfg.demo ? new ethers.Wallet(secret(cfg.demo.keyFile)) : null;
  const recentDemo = new Map();
  let demoChain = Promise.resolve();
  const demoFile = () => path.join(cfg.dataDir, "demo-phones.json");
  const demoPhones = () => { try { return JSON.parse(fs.readFileSync(demoFile(), "utf8")); } catch (e) { return []; } };
  const saveDemoPhones = (list) => fs.writeFileSync(demoFile(), JSON.stringify(list, null, 1), { mode: 0o600 });
  async function demoRelay(payload) {
    const n = await handleRelayNonce({ account: cfg.demo.account, signer: demoWallet.address }, "demo");
    const validity = UPRelay.validity(0, n.time + 600);
    const digest = UPRelay.digest({ chainId: cfg.chainId, keyManager: n.keyManager, nonce: BigInt(n.nonce), validity, payload });
    return handleRelay({ account: cfg.demo.account, nonce: n.nonce, validity: validity.toString(), payload, signature: demoWallet.signingKey.sign(digest).serialized }, "demo");
  }
  // The demo's phones past `days`, and the oldest beyond maxPhones (room kept for `adding` more), removed.
  async function demoPrune(adding) {
    let phones = demoPhones();
    const now = Date.now();
    for (;;) {
      const list = await readControllers(cfg.demo.account);
      const on = phones.filter((x) => list.some((c) => c.address === x.address && roleOf(c.perms) === "access"));
      if (on.length !== phones.length) { phones = on; saveDemoPhones(phones); }
      const old = phones.slice().sort((a, b) => a.at.localeCompare(b.at));
      const drop = old.find((x) => now - Date.parse(x.at) > cfg.demo.days * 86400000) || (old.length + adding > cfg.demo.maxPhones ? old[0] : null);
      if (!drop) return list;
      await demoRelay(UPRelay.removeDevice({ list: list.map((c) => c.address), address: drop.address }));
      phones = phones.filter((x) => x.address !== drop.address); saveDemoPhones(phones);
      console.log(`demo: phone ${drop.address} removed`);
    }
  }
  function demoLink(p) {
    demoChain = demoChain.then(async () => {
      try {
        const list = await demoPrune(1);
        if (!list.some((c) => c.address === p.address)) {
          const name = "Reviewer phone " + new Date().toISOString().slice(0, 10);
          await demoRelay(UPRelay.addDevice({ length: list.length, address: p.address, role: "access", name, chainId: cfg.chainId }));
          saveDemoPhones([...demoPhones().filter((x) => x.address !== p.address), { address: p.address, at: new Date().toISOString() }]);
        }
        p.state = "linked";
        console.log(`demo: phone ${p.address} linked`);
      } catch (e) { p.state = "failed"; console.error("demo: linking failed:", e.code || e.message); }
    });
  }
  if (cfg.demo) setInterval(() => { demoChain = demoChain.then(() => demoPrune(0)).catch((e) => console.error("demo: prune:", e.code || e.message)); }, 6 * 3600000).unref();

  async function handlePair(body, ip) {
    const op = body && body.op;
    // The demo account's pairing (web/demo.html): anyone with the page's link may open one; the phone that answers
    // it is confirmed by the service (demoLink), not by an extension.
    if (op === "demo") {
      if (!cfg.demo || !demoWallet) throw new HttpError(404, "demo_off");
      limitIn(recentDemo, ip, 6);
      const now = Date.now(), live = [...pairs.values()].filter((p) => p.expires > now);
      if (live.length >= 500 || live.filter((p) => p.demo).length >= 20) throw new HttpError(503, "unavailable");
      const id = "0x" + crypto.randomBytes(32).toString("hex"), token = crypto.randomBytes(32).toString("hex");
      pairs.set(id, { account: cfg.demo.account, token: sha(token), expires: now + UPPair.TTL_MS, address: null, demo: true, state: "waiting" });
      return { id, token, account: cfg.demo.account, link: UPPair.link({ base: cfg.siteUrl, id, account: cfg.demo.account }), expires: new Date(now + UPPair.TTL_MS).toISOString() };
    }
    if (op === "open") {
      limitIn(recentPairs, ip, 10);
      const { account } = await knownAccount(body);
      const now = Date.now(), live = [...pairs.values()].filter((p) => p.expires > now);
      if (live.length >= 500) throw new HttpError(503, "unavailable");
      if (live.filter((p) => p.account === account).length >= 3) throw new HttpError(429, "rate_limited");
      const id = "0x" + crypto.randomBytes(32).toString("hex"), token = crypto.randomBytes(32).toString("hex");
      pairs.set(id, { account, token: sha(token), expires: now + UPPair.TTL_MS, address: null });
      return { id, token, account, expires: new Date(now + UPPair.TTL_MS).toISOString() };
    }
    if (!body || !UPPair.isId(body.id)) throw new HttpError(400, "bad_request", { problems: ["id"] });
    const p = pairs.get(body.id);
    if (!p || p.expires < Date.now()) throw new HttpError(404, "pair_unknown");
    if (op === "answer") {
      limitIn(recentPairs, ip, 10);
      if (typeof body.address !== "string" || !ethers.isAddress(body.address)) throw new HttpError(400, "bad_request", { problems: ["address"] });
      const address = ethers.getAddress(body.address);
      let signer;
      try { signer = ethers.verifyMessage(UPPair.answerMessage(body.id, address), body.signature); } catch (e) { throw new HttpError(400, "bad_signature"); }
      if (signer !== address) throw new HttpError(400, "bad_signature");
      if (p.address) throw new HttpError(409, "pair_used");
      p.address = address;
      if (p.demo) { p.state = "linking"; p.expires = Math.max(p.expires, Date.now() + 10 * 60000); demoLink(p); }
      return { account: p.account, expires: new Date(p.expires).toISOString() };
    }
    if (op === "wait") {
      limitIn(recentPairWaits, ip, 60);
      if (typeof body.token !== "string" || !/^[0-9a-f]{64}$/.test(body.token) || !crypto.timingSafeEqual(sha(body.token), p.token)) throw new HttpError(404, "pair_unknown");
      if (p.demo) return { state: p.state, expires: new Date(p.expires).toISOString() };
      return p.address ? { state: "answered", address: p.address } : { state: "waiting", expires: new Date(p.expires).toISOString() };
    }
    throw new HttpError(400, "bad_request", { problems: ["op"] });
  }

  async function handleProfile(body, ip) {
    rateLimitRelay(ip);
    const { update, errors } = UPRequest.profileUpdate((body && body.update) || {});
    if (errors.length) throw new HttpError(400, "bad_request", { problems: errors });
    const { account } = await knownAccount({ account: update.account });
    // Each signed update is served once, within an hour of when it was asked (audit A13); 0.5.x sent no time.
    const message = UPRequest.updateMessage(update);
    if (update.at !== undefined && Math.abs(Date.now() / 1000 - update.at) > 3600) throw new HttpError(400, "bad_request", { problems: ["at"] });
    const used = ethers.keccak256(ethers.toUtf8Bytes(message));
    if (store.updateUsed(used)) throw new HttpError(409, "already_used");
    let signer;
    try { signer = ethers.verifyMessage(message, body.signature); } catch (e) { throw new HttpError(400, "bad_signature"); }
    const permKey = "0x4b80742de2bf82acb3630000" + signer.slice(2).toLowerCase();
    const perms = UP_GETDATA.decodeFunctionResult("getData", await provider.call({ to: account, data: UP_GETDATA.encodeFunctionData("getData", [permKey]) }))[0];
    if (!perms || perms === "0x" || BigInt(perms) === 0n) throw new HttpError(400, "bad_signature");
    // Only a key that may change the profile (an administrator): an access key cannot write it anyway.
    if ((BigInt(perms) & 0x4n) === 0n) throw new HttpError(403, "not_allowed", { reason: "not_admin" });
    if (store.relayToday() >= cfg.maxRelayPerDay) throw new HttpError(429, "daily_limit");
    const release = reserve(account, "pin");
    try {
      if (store.updateUsed(used)) throw new HttpError(409, "already_used");
      store.markUpdate(used);
      let images = update.images;
      if (update.keepPicture) images = { avatar: { entries: await currentPictures(account) }, cover: null };
      let pinned;
      try { pinned = await pinProfile(update.profile, images); }
      catch (e) { console.error("profile pin failed:", e.message); throw new HttpError(503, "unavailable"); }
      store.relayLog({ account, signer, ops: ["pin"], url: pinned.url, ok: true });
      return { value: pinned.value, url: pinned.url };
    } finally { release(); }
  }

  // The node's network, asked to the node itself (the provider's network is only declared: staticNetwork, audit
  // A15): at the start and every 10 minutes; another network stops the service (systemd and alert.js report it).
  async function checkNetwork() {
    const id = Number(await provider.send("eth_chainId", []));
    if (id !== cfg.chainId) { console.error(`WRONG NETWORK: the node ${cfg.rpcHost} answers chain id ${id}, the configuration says ${cfg.chainId}: stopping`); process.exit(1); }
  }
  let reconciled = false;
  const startChecks = () => { queue = queue.then(checkNetwork).then(() => { if (!reconciled) { reconciled = true; finishDeletions(); return reconcile(); } }).catch((e) => console.error("start checks:", e.shortMessage || e.message)); };
  // Once at the start, in the queue (the gas wallet's nonces); again every 10 minutes (and the reconciliation, if the
  // node could not be read at the start).
  startChecks();
  setInterval(startChecks, 10 * 60000).unref();
  return { handlePair, handleCreate, handleLookup, handleAccountCheck, handleRelayNonce, handleRelay, handleProfile, handleProfileRead, handleRpc, handleAdminChallenge, handleAdminSession, handleAdminInvites, wallet, provider, store };
}

// The extension's latest *released* version (web/extension/latest.txt, updated right after each release, so a
// version still in development on main is never offered), and where to download it: the extension compares it
// with its own and offers the update. The link names that version's release (releases/latest is not the extension's
// once the Android app has releases too); the client page's "Install" takes the same link from here.
function latestExtension() {
  try {
    const version = fs.readFileSync(path.join(__dirname, "..", "..", "web", "extension", "latest.txt"), "utf8").trim();
    return /^\d+\.\d+\.\d+$/.test(version) ? { version, download: `https://github.com/ChainIntegrate/up-onboarding/releases/download/extension-v${version}/chainintegrate-account.zip` } : null;
  }
  catch (e) { return null; }
}

// The Android app's latest released version (web/android/latest.txt, updated right after each release and the check
// of its APK; absent before the first), its APK on this repository's releases and the APK's SHA-256
// (web/android/<version>/SHA256SUMS, committed then, announced only with it): the app compares the version with its
// own and opens the APK in the phone's browser; Android installs it over the app only if it is signed with the same
// release key.
function latestAndroid() {
  try {
    const dir = path.join(__dirname, "..", "..", "web", "android");
    const version = fs.readFileSync(path.join(dir, "latest.txt"), "utf8").trim();
    if (!/^\d+\.\d+\.\d+$/.test(version)) return null;
    const file = `chainintegrate-account-${version}.apk`;
    const line = fs.readFileSync(path.join(dir, version, "SHA256SUMS"), "utf8").split("\n").find((l) => l.endsWith("  " + file));
    const sha256 = line && /^[0-9a-f]{64}$/.test(line.slice(0, 64)) ? line.slice(0, 64) : null;
    return sha256 ? { version, download: `https://github.com/ChainIntegrate/up-onboarding/releases/download/android-v${version}/${file}`, sha256 } : null;
  }
  catch (e) { return null; }
}

function serve(cfg) {
  const svc = makeService(cfg);
  const server = http.createServer((req, res) => {
    const send = (status, obj) => { res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" }); res.end(JSON.stringify(obj)); };
    const url = new URL(req.url, "http://x");
    if (req.method === "GET" && url.pathname === "/api/health") return send(200, { ok: true, network: cfg.network, extension: latestExtension(), android: latestAndroid() });
    const ROUTES = ["/api/create", "/api/lookup", "/api/account/check", "/api/relay/nonce", "/api/relay", "/api/profile", "/api/profile/read", "/api/rpc", "/api/admin/challenge", "/api/admin/session", "/api/admin/invites", "/api/pair"];
    if (req.method !== "POST" || !ROUTES.includes(url.pathname)) return send(404, { error: "not_found" });
    // nginx sets X-Real-IP; the service listens on localhost only, so the header comes from nginx.
    const ip = String(req.headers["x-real-ip"] || req.socket.remoteAddress);
    let size = 0; const chunks = [];
    req.on("data", (c) => { size += c.length; if (size > 6 * 1024 * 1024) { send(413, { error: "too_large" }); req.destroy(); } else chunks.push(c); });
    req.on("end", async () => {
      if (res.writableEnded) return;
      let body;
      try { body = JSON.parse(Buffer.concat(chunks).toString("utf8")); } catch (e) { return send(400, { error: "bad_request", problems: ["json"] }); }
      try {
        const handler = { "/api/create": svc.handleCreate, "/api/lookup": svc.handleLookup, "/api/account/check": svc.handleAccountCheck, "/api/relay/nonce": svc.handleRelayNonce, "/api/relay": svc.handleRelay, "/api/profile": svc.handleProfile, "/api/profile/read": svc.handleProfileRead, "/api/rpc": svc.handleRpc,
          "/api/admin/challenge": svc.handleAdminChallenge, "/api/admin/session": svc.handleAdminSession, "/api/admin/invites": svc.handleAdminInvites, "/api/pair": svc.handlePair }[url.pathname];
        send(200, await handler(body, ip, req.headers["user-agent"], req.headers.origin, req.headers));
      }
      catch (e) { if (e instanceof HttpError) send(e.status, { error: e.code, ...e.extra }); else { console.error(e); send(500, { error: "internal" }); } }
    });
  });
  server.listen(cfg.port, cfg.host, () => console.log(`creator: ${cfg.network}, gas wallet ${svc.wallet.address}, http://${cfg.host}:${cfg.port}/api/`));
  return server;
}

// ---------------------------------------------------------------- command line
async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  const opt = (name, def) => { const i = rest.indexOf("--" + name); return i >= 0 ? rest[i + 1] : def; };
  const cfg = loadConfig();
  const store = new Store(cfg.dataDir);
  if (cmd === "serve") return serve(cfg);
  if (cmd === "demo-key") {
    // The demo account's administrator key for the service (cfg.demo.keyFile): made here, never shown; its address
    // is added to the demo account as an administrator computer from the extension ("Add a computer", its code).
    const out = opt("out", null);
    if (!out) { console.error("--out <file>"); process.exit(2); }
    if (fs.existsSync(out)) { console.error(`${out} exists: not overwritten`); process.exit(1); }
    const w = ethers.Wallet.createRandom();
    fs.writeFileSync(out, w.privateKey + "\n", { mode: 0o600 });
    console.log(w.address);
    return;
  }
  if (cmd === "invite") {
    // --projects cartrace,gas-cylinders: the projects the account will see (all of them when left out).
    const ids = UPCatalog.PROJECTS.map((p) => p.id), wanted = opt("projects", null);
    const projects = wanted === null ? null : ids.filter((id) => wanted.split(",").map((x) => x.trim()).includes(id));
    if (wanted !== null && (!projects.length || projects.length !== new Set(wanted.split(",").map((x) => x.trim()).filter(Boolean)).size)) { console.error(`--projects: among ${ids.join(", ")}`); process.exit(2); }
    const { code, expires } = store.newInvite({ days: Number(opt("days", cfg.inviteDays)), note: opt("note", ""), projects, company: rest.includes("--company") });
    console.log(code);
    // The link to send the client: the client's page shows the code (after "#": never sent to the server).
    console.error(`link: ${cfg.siteUrl}#invito=${code}`);
    console.error(`valid until ${expires.slice(0, 10)}`);
    return;
  }

  if (cmd === "invites") {
    for (const i of store.invites()) console.log([i.id, i.state.padEnd(8), i.created.slice(0, 10), "until " + i.expires.slice(0, 10), i.up || "", i.note || ""].join("  "));
    return;
  }

  if (cmd === "revoke") {
    const r = store.revoke(String(rest[0] || ""));
    if (!r.ok) { console.error(r.error === "unknown" ? "unknown code" : `not open: ${r.state}`); process.exit(1); }
    console.log("revoked"); return;
  }

  if (cmd === "status") {
    const provider = new ethers.JsonRpcProvider(cfg.rpc, cfg.chainId, { staticNetwork: true, cacheTimeout: -1 });
    const w = new ethers.Wallet(secret(cfg.gasKeyFile));
    console.log(`network ${cfg.network}\ngas wallet ${w.address}\nbalance ${ethers.formatEther(await provider.getBalance(w.address))}\ncreated today ${store.usedToday()} of ${cfg.maxPerDay}\nrelayed today ${store.relayToday()} of ${cfg.maxRelayPerDay}`);
    return;
  }
  if (cmd === "inspect") {
    const up = rest[0];
    if (!up || !ethers.isAddress(up)) { console.error("usage: creator.js inspect <account address>"); process.exit(2); }
    const provider = new ethers.JsonRpcProvider(cfg.rpc, cfg.chainId, { staticNetwork: true, cacheTimeout: -1 });
    const c = new ethers.Contract(up, ["function getData(bytes32) view returns (bytes)"], provider);
    const value = await c.getData(UPDeploy.LSP3_KEY);
    console.log(`network ${cfg.network}\naccount ${ethers.getAddress(up)}\ncode ${(await provider.getCode(up)) !== "0x" ? "yes" : "NO CODE"}`);
    if (!value || value === "0x") { console.log("LSP3Profile: EMPTY"); return; }
    const method = ethers.dataSlice(value, 2, 6), len = parseInt(ethers.dataSlice(value, 6, 8), 16);
    const hash = ethers.dataSlice(value, 8, 8 + len), url = ethers.toUtf8String(ethers.dataSlice(value, 8 + len));
    console.log(`LSP3Profile: ${ethers.dataLength(value)} bytes, method ${method} ${method === "0x6f357c6a" ? "(keccak256 utf8, ok)" : "(UNEXPECTED)"}\nhash ${hash}\nurl ${url}`);
    const cid = url.replace(/^ipfs:\/\//, "");
    // Sources: the node's own API (what the service wrote), its public gateway, LUKSO's (what Universal Everything uses), ipfs.io.
    const sources = [
      ["node API", () => fetch(cfg.ipfsApi.replace(/\/+$/, "") + "/api/v0/cat?arg=" + encodeURIComponent(cid), { method: "POST", signal: AbortSignal.timeout(20000) })],
      ["ipfs.chainintegrate.it", () => fetch("https://ipfs.chainintegrate.it/ipfs/" + cid, { signal: AbortSignal.timeout(30000) })],
      ["api.universalprofile.cloud (LUKSO, Universal Everything)", () => fetch("https://api.universalprofile.cloud/ipfs/" + cid, { signal: AbortSignal.timeout(30000) })],
      ["ipfs.io", () => fetch("https://ipfs.io/ipfs/" + cid, { signal: AbortSignal.timeout(30000) })],
    ];
    let json = null;
    for (const [name, get] of sources) {
      try {
        const r = await get();
        const bytes = new Uint8Array(await r.arrayBuffer());
        const ok = r.ok && ethers.keccak256(bytes) === hash;
        console.log(`  ${ok ? "OK  " : "FAIL"} ${name}: HTTP ${r.status}, ${bytes.length} bytes${r.ok && !ok ? ", hash differs" : ""}`);
        if (ok && !json) json = JSON.parse(ethers.toUtf8String(bytes));
      } catch (e) { console.log(`  FAIL ${name}: ${e.name === "TimeoutError" ? "timeout" : e.message}`); }
    }
    // LUKSO's profile index (Envio), which Universal Everything reads: has it indexed this account, with which name?
    const index = cfg.network === "lukso" ? "https://envio.lukso-mainnet.universal.tech/v1/graphql" : "https://envio.lukso-testnet.universal.tech/v1/graphql";
    const gql = async (query, variables) => {
      const r = await fetch(index, { method: "POST", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify({ query, variables }), signal: AbortSignal.timeout(20000) });
      return r.json();
    };
    try {
      const byId = await gql("query($id: String!) { Profile(where: { id: { _eq: $id } }) { id name fullName } }", { id: ethers.getAddress(up).toLowerCase() });
      console.log(`index ${index}\n  by address: ${JSON.stringify(byId.data ? byId.data.Profile : byId.errors && byId.errors[0] && byId.errors[0].message)}`);
      if (json && json.LSP3Profile && json.LSP3Profile.name) {
        const byName = await gql("query($search: String!) { search_profiles(args: { search: $search }, limit: 8) { id name fullName } }", { search: json.LSP3Profile.name });
        const list = byName.data ? byName.data.search_profiles : null;
        console.log(`  by name "${json.LSP3Profile.name}": ${list ? (list.some((x) => String(x.id).toLowerCase() === up.toLowerCase()) ? "found" : `not found (${list.length} other result(s))`) : JSON.stringify(byName.errors && byName.errors[0] && byName.errors[0].message)}`);
      }
    } catch (e) { console.log(`index ${index}: ${e.name === "TimeoutError" ? "timeout" : e.message}`); }
    if (!json) { console.log("the JSON could not be read with its hash anywhere"); return; }
    const p = json.LSP3Profile || {};
    console.log(`JSON: name "${p.name}", ${(p.profileImage || []).length} profile image(s), ${(p.backgroundImage || []).length} cover(s), ${(p.links || []).length} link(s)`);
    for (const im of [...(p.profileImage || []), ...(p.backgroundImage || [])]) {
      const icid = String(im.url).replace(/^ipfs:\/\//, "");
      console.log(`image ${im.url} (${im.width}x${im.height})`);
      for (const [name, base] of [["ipfs.chainintegrate.it", "https://ipfs.chainintegrate.it/ipfs/"], ["api.universalprofile.cloud", "https://api.universalprofile.cloud/ipfs/"]]) {
        try {
          const r = await fetch(base + icid, { signal: AbortSignal.timeout(30000) });
          const bytes = new Uint8Array(await r.arrayBuffer());
          const ok = r.ok && im.verification && ethers.keccak256(bytes) === im.verification.data;
          console.log(`  ${ok ? "OK  " : "FAIL"} ${name}: HTTP ${r.status}, ${bytes.length} bytes`);
        } catch (e) { console.log(`  FAIL ${name}: ${e.name === "TimeoutError" ? "timeout" : e.message}`); }
      }
    }
    return;
  }
  if (cmd === "withdraw") {
    const to = rest[0];
    if (!to || !ethers.isAddress(to)) { console.error("usage: creator.js withdraw <address> [amount]"); process.exit(2); }
    const provider = new ethers.JsonRpcProvider(cfg.rpc, cfg.chainId, { staticNetwork: true, cacheTimeout: -1 });
    const w = new ethers.Wallet(secret(cfg.gasKeyFile), provider);
    if ((await provider.getCode(to)) !== "0x" && !rest.includes("--contract")) { console.error("the address is a contract (a profile?): add --contract if that is what you want"); process.exit(1); }
    const balance = await provider.getBalance(w.address);
    const fee = await provider.getFeeData();
    const all = !(rest[1] && rest[1] !== "--contract");
    // Everything: a fixed gas price (a legacy transaction), so the fee is exactly gasLimit × price and nothing is left
    // (with EIP-1559 the network charges less than the maximum and the difference would stay in the wallet).
    const price = all ? fee.gasPrice : (fee.maxFeePerGas || fee.gasPrice);
    const gasLimit = (await provider.getCode(to)) === "0x" ? 21000n : 100000n;
    const amount = all ? balance - gasLimit * price : ethers.parseEther(rest[1]);
    if (amount <= 0n || amount + gasLimit * price > balance) { console.error(`not enough: balance ${ethers.formatEther(balance)}`); process.exit(1); }
    const tx = await w.sendTransaction(all
      ? { to: ethers.getAddress(to), value: amount, gasLimit, gasPrice: price, type: 0 }
      : { to: ethers.getAddress(to), value: amount, gasLimit, maxFeePerGas: fee.maxFeePerGas || undefined, maxPriorityFeePerGas: fee.maxPriorityFeePerGas || undefined, gasPrice: fee.maxFeePerGas ? undefined : fee.gasPrice });
    console.log(`sent ${ethers.formatEther(amount)} to ${ethers.getAddress(to)}: ${tx.hash}`);
    if (!(await waitReceipt(provider, tx.hash, cfg.confirmSeconds * 1000))) { console.error("not confirmed yet: check it later"); process.exit(1); }
    console.log(`confirmed; balance now ${ethers.formatEther(await provider.getBalance(w.address))}`);
    return;
  }
  if (cmd === "backup") {
    fs.mkdirSync(cfg.backupDir, { recursive: true, mode: 0o700 });
    const out = path.join(cfg.backupDir, `up-onboarding-${new Date().toISOString().slice(0, 10)}.tar.gz`);
    const tmp = out + ".tmp";
    require("child_process").execFileSync("tar", ["-czf", tmp, "--exclude=./alert-state.json", "--exclude=*.tmp", "-C", cfg.dataDir, "."]);
    fs.chmodSync(tmp, 0o600); fs.renameSync(tmp, out);
    const all = fs.readdirSync(cfg.backupDir).filter((f) => /^up-onboarding-\d{4}-\d{2}-\d{2}\.tar\.gz$/.test(f)).sort();
    for (const f of all.slice(0, Math.max(0, all.length - cfg.backupKeep))) fs.unlinkSync(path.join(cfg.backupDir, f));
    console.log(`backup ${out} (${fs.statSync(out).size} bytes); ${Math.min(all.length, cfg.backupKeep)} copies kept in ${cfg.backupDir}`);
    return;
  }
  if (cmd === "forget") {
    // A deletion asked by writing to ChainIntegrate (web/elimina-account): what the service keeps about the account
    // is removed now, its profile's files by the running service within the hour. The account's keys stay: only its owner
    // can remove them (from the app). Never an operator's account or the demo one.
    const a = rest[0];
    if (!a || !ethers.isAddress(a) || !rest.includes("--yes")) { console.error("usage: creator.js forget <account address> --yes   (it cannot be undone)"); process.exit(2); }
    const account = ethers.getAddress(a), made = store.created().find((e) => e.up && ethers.getAddress(e.up) === account);
    if (!made) { console.error("not an account of this service"); process.exit(1); }
    if (cfg.operators.includes(account) || (cfg.demo && cfg.demo.account === account)) { console.error("an operator's account or the demo one: not deleted"); process.exit(1); }
    const provider = new ethers.JsonRpcProvider(cfg.rpc, cfg.chainId, { staticNetwork: true, cacheTimeout: -1 });
    const rc = made.tx ? await provider.getTransactionReceipt(made.tx) : null;
    store.setDeletion(account, { at: new Date().toISOString(), from: rc ? rc.blockNumber : 0, data: true });
    store.forget(account);
    console.log("the service's data removed; the profile's files are removed by the service within an hour");
    return;
  }
  if (cmd === "rebuild") {
    const dry = rest.includes("--dry-run");
    const provider = new ethers.JsonRpcProvider(cfg.rpc, cfg.chainId, { staticNetwork: true, cacheTimeout: -1 });
    const gas = new ethers.Wallet(secret(cfg.gasKeyFile)).address;
    const known = new Set(store.created().filter((e) => e.up).map((e) => ethers.getAddress(e.up)));
    // The gas wallet's transactions, from LUKSO's explorer (Blockscout API): the node cannot list them.
    const hashes = [];
    let next = "";
    for (let page = 0; page < 500; page++) {
      const res = await fetch(`${cfg.explorerApi}/addresses/${gas}/transactions?filter=from${next}`, { signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error(`the explorer answers ${res.status}`);
      const b = await res.json();
      for (const it of b.items || []) if (it && it.to && it.to.hash && ethers.getAddress(it.to.hash) === UPDeploy.FACTORY && it.status === "ok") hashes.push(it.hash);
      if (!b.next_page_params) break;
      next = "&" + new URLSearchParams(b.next_page_params).toString();
    }
    // A creation read back from its transaction's data: the call's arguments and the client's keys (the
    // AddressPermissions[] items but LUKSO's LSP1 delegate), as shared/deploy.js writes them.
    const FACTORY_IFACE = new ethers.Interface(["function deployERC1167Proxies((bytes32 salt,uint256 fundingAmount,address implementationContract,bytes initializationCalldata) primary,(uint256 fundingAmount,address implementationContract,bytes initializationCalldata,bool addPrimaryContractAddress,bytes extraInitializationParams) secondary,address postDeploymentModule,bytes postDeploymentModuleCalldata) payable returns (address,address)"]);
    const ARRAY_KEY = "0xdf30dba06db6a30e65354d9a64c609861f089545ca58c6b4dbe31a5f338cb0e3";
    const readCreation = (data) => {
      let t;
      try { t = FACTORY_IFACE.parseTransaction({ data }); } catch (e) { return null; }
      if (!t || ethers.getAddress(t.args[2]) !== ethers.getAddress(UPDeploy.POST_MODULE)) return null;
      let keys, values;
      try { [keys, values] = ethers.AbiCoder.defaultAbiCoder().decode(["bytes32[]", "bytes[]"], t.args[3]); } catch (e) { return null; }
      const controllers = [];
      keys.forEach((k, i) => {
        if (k.toLowerCase().startsWith(ARRAY_KEY.slice(0, 34)) && k.toLowerCase() !== ARRAY_KEY) {
          try { const a = ethers.getAddress(ethers.dataSlice(values[i], 0, 20)); if (a !== ethers.getAddress(UPDeploy.URD)) controllers.push(a); } catch (e) { /* not an address */ }
        }
      });
      return { args: [[...t.args[0]], [...t.args[1]], t.args[2], t.args[3]], controllers };
    };
    const UPI = new ethers.Interface(["function owner() view returns (address)", "function getData(bytes32) view returns (bytes)"]);
    const KMI = new ethers.Interface(["function target() view returns (address)"]);
    const factory = new ethers.Contract(UPDeploy.FACTORY, ["function computeERC1167Addresses((bytes32,uint256,address,bytes),(uint256,address,bytes,bool,bytes),address,bytes) view returns (address,address)"], provider);
    let added = 0;
    for (const h of hashes.reverse()) {
      const tx = await provider.getTransaction(h);
      const rc = await provider.getTransactionReceipt(h);
      const c = tx && rc && rc.status === 1 && ethers.getAddress(tx.from) === gas ? readCreation(tx.data) : null;
      if (!c) { console.log(`${h}: not a creation, skipped`); continue; }
      const [upA, kmA] = await factory.computeERC1167Addresses(...c.args);
      const up = ethers.getAddress(upA), km = ethers.getAddress(kmA);
      const owner = UPI.decodeFunctionResult("owner", await provider.call({ to: up, data: UPI.encodeFunctionData("owner") }))[0];
      const target = KMI.decodeFunctionResult("target", await provider.call({ to: km, data: KMI.encodeFunctionData("target") }))[0];
      if (ethers.getAddress(owner) !== km || ethers.getAddress(target) !== up) { console.log(`${h}: account ${up} not as created (owner ${owner}), skipped`); continue; }
      if (known.has(up)) { console.log(`${up}: already in the list`); continue; }
      // Deleted by its owner (closeAccount): no key left, so nothing of it comes back here.
      const left = UPI.decodeFunctionResult("getData", await provider.call({ to: up, data: UPI.encodeFunctionData("getData", [ARRAY_KEY]) }))[0];
      if (left === "0x" || BigInt(left) === 0n) { console.log(`${up}: deleted, skipped`); continue; }
      const block = await provider.getBlock(rc.blockNumber);
      const entry = { at: new Date(Number(block.timestamp) * 1000).toISOString(), up, km, tx: h, network: cfg.network, keys: c.controllers, rebuilt: true };
      console.log(`${up}: missing, ${dry ? "would be added" : "added"} (tx ${h}, keys ${c.controllers.join(" ")})`);
      if (!dry) fs.appendFileSync(path.join(cfg.dataDir, "created.jsonl"), JSON.stringify(entry) + "\n", { mode: 0o600 });
      known.add(up); added++;
    }
    console.log(`${hashes.length} creation(s) found by the explorer, ${added} account(s) ${dry ? "missing" : "added"}`);
    return;
  }
  console.error("usage: creator.js serve | invite [--days N] [--note TEXT] | invites | revoke <code or id> | status | inspect <account> | withdraw <address> [amount] | backup | rebuild [--dry-run] | forget <account> --yes");
  process.exit(2);
}

if (require.main === module) main().catch((e) => { console.error(e.message); process.exit(1); });
module.exports = { makeService, serve, loadConfig, newCode, normalize, hashCode };
