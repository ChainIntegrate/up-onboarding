"use strict";
// CarTrace in the catalog (asked from CarTrace's conversation, 2026-12-14): its sign-in, the vehicles' register
// through the relay, the businesses' registers' signed requests; the on-chain checks answered by a fake network.
const test = require("node:test");
const assert = require("node:assert");
const { ethers } = require("ethers");
const C = require("../../shared/catalog.js");
const R = require("../../shared/relay.js");

const SITE = "https://cartrace.chainintegrate.it";
const VEHICLES = "0x7dEba0721335F97c25A48ad86bB4717B1E2c8Bd4", FACTORY = "0x0680Cb113E7A11513E60fA970081bEC95D33C5E7";
const account = ethers.Wallet.createRandom().address, other = ethers.Wallet.createRandom().address;
const p = C.projectForOrigin(SITE);
const ctx = { origin: SITE, account, chainId: 42 };
const BANNED = /\b(blockchain|block chain|cripto\w*|crypto\w*|wallet|token\w*|gas|lyx\w*|lukso|ethereum|ether|eth|bitcoin|btc|nft\w*|ipfs|universal profile|up|web3|smart contract|chiav[ei] privat[ae]|private key|seed|mining|minare|transazion[ei]|transactions?|on-?chain|dapp|ledger|metamask|cost[oai]?|costs?|pagament[oi]|payments?|paga|pays?|gratis|free|fee)\b/i;

// As CarTrace's /api/session/challenge writes it.
function signIn({ domain = "cartrace.chainintegrate.it", address = account, statement = "Sign in to CarTrace.", issued = Date.now(), days = 7, extraMs = 0 } = {}) {
  const iat = new Date(issued), exp = new Date(issued + days * 86400000 + extraMs);
  return `${domain} wants you to sign in with your Ethereum account:\n${address}\n\n${statement}\n\nURI: https://cartrace.chainintegrate.it\nVersion: 1\nChain ID: 42\n` +
    `Nonce: ${"ab".repeat(12)}\nIssued At: ${iat.toISOString()}\nExpiration Time: ${exp.toISOString()}`;
}

test("CarTrace: the sign-in, exactly as its server writes it, from any computer of the account", () => {
  assert.strictEqual(p.id, "cartrace");
  const r = C.message(p, signIn(), ctx);
  assert.strictEqual(r.ok, true, r.error);
  assert.strictEqual(r.lines[0].it, "Conferma che sei tu, per accedere a CarTrace.");
  assert.strictEqual(r.lines[0].en, "Confirm it is you, to sign in to CarTrace.");
  assert.match(r.lines[1].it, /^Valida fino al \d+ /, "7 days: the day is shown");
  assert.strictEqual(r.signer, undefined, "an access computer may sign in");
  // exactly 7 days from Issued At, also with the computer's clock a few minutes behind the server's
  assert.strictEqual(C.message(p, signIn({ issued: Date.now() + 5 * 60000 }), ctx).ok, true);
  assert.strictEqual(C.message(p, signIn({ extraMs: 1000 }), ctx).error, "deadline_too_far");
  assert.strictEqual(C.message(p, signIn({ statement: "Sign in to CarTrace now." }), ctx).error, "not_in_catalog");
  assert.strictEqual(C.message(p, signIn({ domain: "evil.example" }), ctx).error, "other_site");
  assert.strictEqual(C.message(p, signIn({ address: other }), ctx).error, "other_account");
  assert.strictEqual(C.message(p, signIn({ days: 8 }), ctx).error, "deadline_too_far");
});

// A fake LUKSO: the vehicles' register and the businesses' factory.
// regOwners: the factory's registers in order, register -> owner (for the 10-car limit); reads counts what was read.
function chain({ owners = {}, pending = {}, registries = [], active = [], roles = {}, cars = {}, regOwners = {}, reads = {} } = {}) {
  const V = new ethers.Interface(["function tokenOwnerOf(bytes32) view returns (address)", "function pendingTransferOf(bytes32) view returns (address)", "function balanceOf(address) view returns (uint256)"]);
  const F = new ethers.Interface(["function isRegistry(address) view returns (bool)", "function isActive(address) view returns (bool)", "function roleOf(address) view returns (uint8)",
    "function registryCount() view returns (uint256)", "function registries(uint256,uint256) view returns (address[])"]);
  const O = new ethers.Interface(["function owner() view returns (address)"]);
  const regs = Object.keys(regOwners).map((a) => ethers.getAddress(a));
  return { call: async (tx) => {
    const to = ethers.getAddress(tx.to);
    if (to === ethers.getAddress(VEHICLES)) {
      const t = V.parseTransaction({ data: tx.data });
      if (t.name === "balanceOf") return V.encodeFunctionResult(t.name, [cars[ethers.getAddress(t.args[0])] || 0]);
      const id = t.args[0];
      if (t.name === "tokenOwnerOf") { if (!owners[id]) throw Object.assign(new Error("revert"), { code: "CALL_EXCEPTION" }); return V.encodeFunctionResult(t.name, [owners[id]]); }
      return V.encodeFunctionResult(t.name, [pending[id] || ethers.ZeroAddress]);
    }
    if (to === ethers.getAddress(FACTORY)) {
      const t = F.parseTransaction({ data: tx.data });
      reads[t.name] = (reads[t.name] || 0) + 1;
      if (t.name === "registryCount") return F.encodeFunctionResult(t.name, [regs.length]);
      if (t.name === "registries") return F.encodeFunctionResult(t.name, [regs.slice(Number(t.args[0]), Number(t.args[0]) + Number(t.args[1]))]);
      const a = ethers.getAddress(t.args[0]);
      if (t.name === "isRegistry") return F.encodeFunctionResult(t.name, [registries.includes(a)]);
      if (t.name === "isActive") return F.encodeFunctionResult(t.name, [active.includes(a)]);
      return F.encodeFunctionResult(t.name, [roles[a] || 0]);
    }
    if (regs.includes(to)) { reads.owner = (reads.owner || 0) + 1; return O.encodeFunctionResult("owner", [regOwners[Object.keys(regOwners).find((k) => ethers.getAddress(k) === to)]]); }
    throw Object.assign(new Error("no contract"), { code: "CALL_EXCEPTION" });
  } };
}

const VI = new ethers.Interface([
  "function mint(bytes32,bytes32,bytes)", "function updateRecord(bytes32,bytes32,bytes)", "function logEntry(bytes32,bytes32,bytes32,bytes)",
  "function offerTransfer(bytes32,address)", "function cancelTransferOffer(bytes32)", "function acceptTransfer(bytes32)",
  "function setFactory(address,bool)", "function setArbiter(address)", "function arbitrate(bytes32,uint8,bytes32)", "function setVerifiedToken(bytes32,bytes32)",
  "function transferOwnership(address)", "function setData(bytes32,bytes)",
]);
const tok = ethers.id("car-1"), h = ethers.id("content");
const callOf = (fn, args, from = account) => C.call({ chainId: 42, to: VEHICLES, data: VI.encodeFunctionData(fn, args), account: from }, p);

test("CarTrace: the vehicles' register, each function described, checked on the network", async () => {
  const mine = chain({ owners: { [tok]: account }, pending: { [tok]: account } });
  const notMine = chain({ owners: { [tok]: other }, pending: { [tok]: other } });
  const cases = [
    ["mint", [ethers.id("VIN"), h, "0x12"], "Aggiungi un'auto al tuo libretto", "Add a car to your logbook", false, false],
    ["updateRecord", [tok, h, "0x12"], "Aggiorna la scheda della tua auto", "Update your car's details", false, true],
    ["logEntry", [tok, ethers.id("km"), h, "0x12"], "Aggiungi una voce al libretto della tua auto", "Add an entry to your car's logbook", false, true],
    ["offerTransfer", [tok, other], "Offri la tua auto all'account", "Offer your car to the account", true, true],
    ["cancelTransferOffer", [tok], "Annulla l'offerta della tua auto", "Cancel your car's offer", false, true],
    ["acceptTransfer", [tok], "Ricevi l'auto offerta al tuo account", "Receive the car offered to your account", true, true],
  ];
  for (const [fn, args, it, en, admin, checked] of cases) {
    const r = callOf(fn, args);
    assert.strictEqual(r.ok, true, fn + " " + r.error);
    assert.ok(r.lines[0].it.startsWith(it) && r.lines[0].en.startsWith(en), fn);
    assert.ok(!BANNED.test(r.lines.map((l) => l.it + " " + l.en).join(" ") + " " + r.title.it + " " + r.title.en), fn + ": plain words");
    assert.strictEqual(r.signer, admin ? "admin" : null, fn + ": who confirms");
    assert.strictEqual(await C.verifyNeeds(mine, r.needs), true, fn + ": your car");
    assert.strictEqual(await C.verifyNeeds(notMine, r.needs), !checked, fn + ": " + (checked ? "not your car (or not offered to you): refused" : "no check"));
  }
  assert.ok(callOf("offerTransfer", [tok, other]).lines[0].sensitive, "offering a car is highlighted");
  assert.strictEqual(await C.verifyNeeds(chain(), callOf("updateRecord", [tok, h, "0x12"]).needs), false, "a car that does not exist");
  // the recipient of an offer: not nobody, not the account itself, not the register
  for (const to of [ethers.ZeroAddress, account, VEHICLES]) assert.strictEqual(callOf("offerTransfer", [tok, to]).error, "recipient");
  // value, other contracts, ChainIntegrate's administration: refused, without a window
  assert.strictEqual(C.call({ chainId: 42, to: VEHICLES, data: VI.encodeFunctionData("mint", [tok, h, "0x12"]), value: 1n, account }, p).error, "value");
  assert.strictEqual(C.call({ chainId: 42, to: other, data: VI.encodeFunctionData("mint", [tok, h, "0x12"]), account }, p).error, "not_in_catalog");
  for (const [fn, args] of [["setFactory", [other, true]], ["setArbiter", [other]], ["arbitrate", [tok, 1, h]], ["setVerifiedToken", [tok, h]], ["transferOwnership", [other]], ["setData", [h, "0x12"]]]) {
    assert.strictEqual(callOf(fn, args).error, "not_in_catalog", fn);
  }
  const FI = new ethers.Interface(["function createRegistry(address,uint8,string,bytes32)", "function setActiveUntil(address,uint256)", "function setVehicleRegistry(address)", "function transferOwnership(address)"]);
  for (const d of [FI.encodeFunctionData("setActiveUntil", [other, 1]), FI.encodeFunctionData("setVehicleRegistry", [other]), FI.encodeFunctionData("transferOwnership", [other])]) {
    assert.strictEqual(C.call({ chainId: 42, to: FACTORY, data: d, account }, p).error, "not_in_catalog");
  }
});

test("CarTrace: offering and receiving a car are an administrator's only, also on the network (not in an access key's allowed calls)", () => {
  const calls = C.allowedCalls(42);
  const entry = (sig) => ("0x00000002" + VEHICLES.slice(2) + "ffffffff" + ethers.id(sig).slice(2, 10)).toLowerCase();
  for (const sig of ["mint(bytes32,bytes32,bytes)", "updateRecord(bytes32,bytes32,bytes)", "logEntry(bytes32,bytes32,bytes32,bytes)", "cancelTransferOffer(bytes32)"]) {
    assert.ok(calls.includes(entry(sig).slice(2)), sig + " is an access key's");
  }
  for (const sig of ["offerTransfer(bytes32,address)", "acceptTransfer(bytes32)"]) assert.ok(!calls.includes(entry(sig).slice(2)), sig + " is not");
  // the service's relay checks the account's own calls with the account
  const payload = R.projectCall(VEHICLES, VI.encodeFunctionData("updateRecord", [tok, h, "0x12"]));
  const ok = R.check(payload, { signer: account, chainId: 42, account });
  assert.strictEqual(ok.ok, true);
  assert.deepStrictEqual(ok.needs[0], { contract: ethers.getAddress(VEHICLES), call: "tokenOwnerOf(bytes32)", returns: "address", args: [tok], equals: account, reason: "car_not_yours" });
  assert.strictEqual(R.check(payload, { signer: account, chainId: 42 }).error, "other_account", "no account: no check, refused");
});

test("CarTrace: the free logbook's limit of 10 cars (adding or receiving a car), unless the account owns an active register", async () => {
  const mint = callOf("mint", [ethers.id("VIN"), h, "0x12"]).needs, accept = callOf("acceptTransfer", [tok]).needs;
  const me = ethers.getAddress(account);
  const offered = { pending: { [tok]: account } };
  for (const needs of [mint, accept]) {
    assert.deepStrictEqual(await C.checkNeeds(chain({ ...offered, cars: { [me]: 9 } }), needs), { ok: true }, "9 cars: one more");
    assert.deepStrictEqual(await C.checkNeeds(chain({ ...offered, cars: { [me]: 10 } }), needs), { ok: false, reason: "car_limit" }, "10 cars: no more");
    const reg = ethers.Wallet.createRandom().address, theirs = ethers.Wallet.createRandom().address;
    const regOwners = { [theirs]: other, [reg]: account };
    assert.strictEqual((await C.checkNeeds(chain({ ...offered, cars: { [me]: 25 }, regOwners, active: [reg] }), needs)).ok, true, "a business with an active register: no limit");
    assert.deepStrictEqual(await C.checkNeeds(chain({ ...offered, cars: { [me]: 25 }, regOwners }), needs), { ok: false, reason: "car_limit" }, "the register expired: the limit");
    assert.deepStrictEqual(await C.checkNeeds(chain({ ...offered, cars: { [me]: 25 }, regOwners: { [theirs]: other }, active: [theirs] }), needs), { ok: false, reason: "car_limit" }, "someone else's register: the limit");
  }
  assert.deepStrictEqual(await C.checkNeeds(chain({ cars: { [me]: 0 } }), accept), { ok: false, reason: "car_not_offered" }, "a car not offered");
  // the registers' owners kept 5 minutes on the same connection, isActive read every time
  const reg = ethers.Wallet.createRandom().address, reads = {}, active = [reg];
  const net = chain({ cars: { [me]: 12 }, regOwners: { [reg]: account }, active, reads });
  assert.strictEqual(await C.verifyNeeds(net, mint), true);
  active.length = 0;
  assert.strictEqual(await C.verifyNeeds(net, mint), false, "deactivated: refused at once");
  assert.deepStrictEqual([reads.registryCount, reads.registries, reads.owner, reads.isActive], [1, 1, 1, 2]);
});

// The businesses' registers: EIP-712, domain MyCarBookServiceRegistry 1.
const fieldsList = (f) => f.split(",").map((x) => { const [type, name] = x.split(" "); return { name, type }; });
const V3 = "uint256 nonce,uint256 validFrom,uint256 deadline";
const TYPES = {
  RecordService: fieldsList(`address signer,bytes32 payloadHash,${V3}`),
  ShareRecordKey: fieldsList(`address signer,bytes32 recordId,bytes32 wrapHash,${V3}`),
  IssueVehicle: fieldsList(`address signer,bytes32 vehicleId,bytes32 contentHash,bytes32 recordRefHash,${V3}`),
  SetOperator: fieldsList(`address operator,bool enabled,${V3}`),
  TransferOwnership: fieldsList(`address newOwner,${V3}`),
  CancelOwnershipTransfer: fieldsList(`address pendingOwner,${V3}`),
  AcceptOwnership: fieldsList(`address newOwner,${V3}`),
  CancelNonces: fieldsList(`address signer,uint256[] nonces,${V3}`),
};
const DOMAIN_TYPE = fieldsList("string name,string version,uint256 chainId,address verifyingContract");
const REG = ethers.Wallet.createRandom().address;
const now = () => Math.floor(Date.now() / 1000);
const typedOf = (primaryType, message, domain = {}) => ({ domain: { name: "MyCarBookServiceRegistry", version: "1", chainId: 42, verifyingContract: REG, ...domain },
  types: { EIP712Domain: DOMAIN_TYPE, [primaryType]: TYPES[primaryType] }, primaryType,
  message: { nonce: 1, validFrom: now() - 60, deadline: now() + 3600, ...message } });
const tctx = { account, chainId: 42 };

test("CarTrace: the businesses' registers, each request described, for the owner's administrator computer", async () => {
  const phone = ethers.Wallet.createRandom().address;
  const cases = [
    ["RecordService", { signer: account, payloadHash: h }, "Registra un intervento firmato (o una correzione) nel tuo registro", false],
    ["ShareRecordKey", { signer: account, recordId: h, wrapHash: h }, "Consegna al proprietario dell'auto la chiave di un intervento", false],
    ["IssueVehicle", { signer: account, vehicleId: h, contentHash: h, recordRefHash: h }, "Emetti il libretto certificato di un'auto", false],
    ["SetOperator", { operator: phone, enabled: true }, "Autorizza il telefono", true],
    ["SetOperator", { operator: phone, enabled: false }, "Revoca il telefono", true],
    ["TransferOwnership", { newOwner: other }, "Cedi il registro all'account", true],
    ["CancelOwnershipTransfer", { pendingOwner: other }, "Annulla la cessione del registro", false],
    ["AcceptOwnership", { newOwner: account }, "Ricevi il registro ceduto al tuo account", false],
    ["CancelNonces", { signer: account, nonces: [3, 4] }, "Annulla 2 firme non ancora inviate", false],
  ];
  for (const [type, msg, it, sensitive] of cases) {
    const t = typedOf(type, msg);
    const r = C.typedData(p, t, tctx);
    assert.strictEqual(r.ok, true, type + " " + r.error);
    assert.ok(r.lines[0].it.startsWith(it), type + ": " + r.lines[0].it);
    assert.strictEqual(!!r.lines[0].sensitive, sensitive, type + ": highlighted");
    assert.strictEqual(r.signer, "admin", type + ": an administrator's computer");
    assert.ok(!BANNED.test(r.lines.map((l) => l.it + " " + l.en).join(" ") + " " + r.note.it + " " + r.note.en), type + ": plain words");
    assert.strictEqual(r.digest, ethers.TypedDataEncoder.hash(t.domain, { [type]: TYPES[type] }, t.message));
    assert.strictEqual(r.needs[0].factory, ethers.getAddress(FACTORY));
  }
  // the register made by the factory; active for a service record and a certified logbook; a dealer or a maker for the logbook
  const ok = chain({ registries: [REG], active: [REG], roles: { [ethers.getAddress(REG)]: 4 } });
  const rec = C.typedData(p, typedOf("RecordService", { signer: account, payloadHash: h }), tctx);
  const iss = C.typedData(p, typedOf("IssueVehicle", { signer: account, vehicleId: h, contentHash: h, recordRefHash: h }), tctx);
  const op = C.typedData(p, typedOf("SetOperator", { operator: phone, enabled: true }), tctx);
  assert.strictEqual(await C.verifyNeeds(ok, rec.needs), true);
  assert.strictEqual(await C.verifyNeeds(ok, iss.needs), true);
  assert.strictEqual(await C.verifyNeeds(chain({ registries: [REG] }), rec.needs), false, "an expired register: no service record");
  assert.strictEqual(await C.verifyNeeds(chain({ registries: [REG] }), op.needs), true, "an expired register can still manage its phones");
  assert.strictEqual(await C.verifyNeeds(chain({ registries: [REG], active: [REG], roles: { [ethers.getAddress(REG)]: 1 } }), iss.needs), false, "a workshop cannot issue a logbook");
  assert.strictEqual(await C.verifyNeeds(chain({ registries: [] }), op.needs), false, "not a register of the factory");
});

test("CarTrace: the businesses' requests refused", () => {
  const rs = { signer: account, payloadHash: h };
  assert.strictEqual(C.typedData(p, typedOf("RecordService", rs, { name: "OtherRegistry" }), tctx).error, "not_in_catalog");
  assert.strictEqual(C.typedData(p, typedOf("RecordService", rs, { version: "2" }), tctx).error, "not_in_catalog");
  const extra = typedOf("RecordService", rs); extra.types.RecordService = [...extra.types.RecordService, { name: "x", type: "uint256" }]; extra.message.x = 1;
  assert.strictEqual(C.typedData(p, extra, tctx).error, "not_in_catalog", "a field more");
  assert.strictEqual(C.typedData(p, typedOf("RecordService", { ...rs, signer: other }), tctx).error, "other_account");
  assert.strictEqual(C.typedData(p, typedOf("AcceptOwnership", { newOwner: other }), tctx).error, "other_account");
  assert.strictEqual(C.typedData(p, typedOf("CancelNonces", { signer: other, nonces: [1] }), tctx).error, "other_account");
  assert.strictEqual(C.typedData(p, typedOf("RecordService", { ...rs, validFrom: now() - 8 * 86400, deadline: now() + 60 }), tctx).error, "deadline_too_far");
  assert.strictEqual(C.typedData(p, typedOf("RecordService", { ...rs, validFrom: now() + 3600, deadline: now() + 7200 }), tctx).error, "not_now");
  assert.strictEqual(C.typedData(p, typedOf("RecordService", { ...rs, deadline: now() - 10 }), tctx).error, "expired");
  // SetData is not there yet (its keys will be defined with the businesses' area)
  const sd = { domain: typedOf("RecordService", rs).domain, types: { EIP712Domain: DOMAIN_TYPE, SetData: fieldsList(`bytes32[] dataKeys,bytes32 dataValuesHash,${V3}`) }, primaryType: "SetData",
    message: { dataKeys: [h], dataValuesHash: h, nonce: 1, validFrom: now() - 60, deadline: now() + 3600 } };
  assert.strictEqual(C.typedData(p, sd, tctx).error, "not_in_catalog");
  // the drivers' and staff's requests are signed by their phones, never here; GasTrace's site cannot ask CarTrace's
  assert.strictEqual(C.typedData(C.projectById("gas-cylinders"), typedOf("RecordService", rs), tctx).error, "not_in_catalog");
});
