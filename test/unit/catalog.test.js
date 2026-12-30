"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { ethers } = require("ethers");
const C = require("../../shared/catalog.js");
const R = require("../../shared/relay.js");

const account = ethers.Wallet.createRandom().address;
const TRACE = "https://traceability.chainintegrate.it", SUPPLIER = "https://supplier-trust-registry.chainintegrate.it";
const SUPPLIER_REGISTRY = "0xFa143308D85b81Ed57547049F4A7718c3117A064", TRACE_FACTORY = "0x54C3A7C31C4eCA1f1997f5E6f19197f3A82b88a3";
const STATEMENT = "[IT] Firma di conferma dalla tua Universal Profile: non si tratta di un pagamento, non costa nulla " +
  "e non scrive niente sulla blockchain. Serve solo a dimostrare che sei davvero tu a chiedere questa operazione. " +
  "[EN] Confirmation signature from your Universal Profile: it is not a payment, costs nothing " +
  "and writes nothing on the blockchain. It only proves it's really you asking for this.";

// As traceability-registry/frontend/traceability-siwe.js writes it.
function traceSiwe({ host = "traceability.chainintegrate.it", uri = TRACE, address = account, chainId = 42, op = "Caricamento documento / Upload document", expiresAt = null, issuedAt = Date.now(), notBefore = null } = {}) {
  return host + " wants you to sign in with your Ethereum account:\n" + address + "\n\n" + STATEMENT + " [Operazione / Operation: " + op + "]\n\n" +
    "URI: " + uri + "\nVersion: 1\nChain ID: " + chainId + "\nNonce: " + "ab".repeat(32) + "\nIssued At: " + new Date(issuedAt).toISOString() + "\n" +
    (expiresAt ? "Expiration Time: " + new Date(expiresAt).toISOString() + "\n" : "") + (notBefore ? "Not Before: " + new Date(notBefore).toISOString() + "\n" : "") +
    "Resources:\n- " + uri + "/how-it-works.html\n- " + uri + "/explorer.html?registry=" + TRACE_FACTORY;
}
// As supplier-trust-registry/backend/auth.js writes it.
const supplierChallenge = ({ domain = "supplier-trust-registry.chainintegrate.it", address = account, text = "You authorize uploading a file to IPFS for your Supplier Trust Registry." } = {}) =>
  [`${domain} wants you to sign in with your Universal Profile:`, "", address, "", text, "", `URI: https://${domain}`, "Version: 1", "Nonce: n0nce", `Issued At: ${new Date().toISOString()}`].join("\n");

test("pages: only the projects' https hosts", () => {
  assert.strictEqual(C.projectForOrigin(TRACE).id, "traceability");
  assert.strictEqual(C.projectForOrigin(SUPPLIER).id, "supplier-trust");
  for (const o of ["http://traceability.chainintegrate.it", "https://traceability.chainintegrate.it:8443", "https://evil.traceability.chainintegrate.it", "https://chainintegrate.it", "https://example.com", "nonsense"])
    assert.strictEqual(C.projectForOrigin(o), null, o);
});

test("sign-in messages of both projects", () => {
  const p = C.projectForOrigin(TRACE);
  const r = C.message(p, traceSiwe(), { origin: TRACE, account, chainId: 42 });
  assert.strictEqual(r.ok, true);
  assert.match(r.lines[0].en, /upload a document/);
  assert.match(r.digest, /^0x[0-9a-f]{64}$/);
  const lib = C.message(p, traceSiwe({ op: "Consultazione delle librerie, valida 1 ora / Library access, valid 1 hour", expiresAt: Date.now() + 3600000 }), { origin: TRACE, account, chainId: 42 });
  assert.strictEqual(lib.lines.length, 2);
  const s = C.message(C.projectForOrigin(SUPPLIER), supplierChallenge(), { origin: SUPPLIER, account, chainId: 42 });
  assert.strictEqual(s.ok, true);
  assert.strictEqual(C.message(C.projectForOrigin(SUPPLIER), supplierChallenge({ text: "Autorizzi il caricamento di un file su IPFS per il tuo Supplier Trust Registry." }), { origin: SUPPLIER, account, chainId: 42 }).ok, true);
});

test("sign-in messages refused", () => {
  const p = C.projectForOrigin(TRACE), ctx = { origin: TRACE, account, chainId: 42 };
  assert.strictEqual(C.message(p, traceSiwe({ host: "evil.example" }), ctx).error, "other_site");
  assert.strictEqual(C.message(p, traceSiwe({ uri: "https://evil.example" }), ctx).error, "other_site");
  assert.strictEqual(C.message(p, traceSiwe({ address: ethers.Wallet.createRandom().address }), ctx).error, "other_account");
  assert.strictEqual(C.message(p, traceSiwe({ chainId: 4201 }), ctx).error, "other_network");
  assert.strictEqual(C.message(p, traceSiwe({ op: "Transfer everything" }), ctx).error, "not_in_catalog");
  assert.strictEqual(C.message(p, traceSiwe({ expiresAt: Date.now() - 1000 }), ctx).error, "expired");
  // signed now: issued within 15 minutes, no later start, at most 7 days (audit U-06)
  assert.strictEqual(C.message(p, traceSiwe({ issuedAt: Date.now() - 3600000 }), ctx).error, "not_now");
  assert.strictEqual(C.message(p, traceSiwe({ issuedAt: Date.now() + 3600000 }), ctx).error, "not_now");
  assert.strictEqual(C.message(p, traceSiwe({ notBefore: Date.now() + 3600000 }), ctx).error, "not_now");
  assert.strictEqual(C.message(p, traceSiwe({ expiresAt: Date.now() + 30 * 86400000 }), ctx).error, "deadline_too_far");
  assert.strictEqual(C.message(p, traceSiwe({ issuedAt: Date.now() - 5 * 60000, expiresAt: Date.now() + 3600000 }), ctx).ok, true, "a few minutes of clock difference, one hour of validity");
  assert.strictEqual(C.message(p, "Please sign this: 0xdeadbeef", ctx).error, "not_sign_in");
  assert.strictEqual(C.message(p, traceSiwe() + "\n- " + TRACE + "/x‮", ctx).error, "not_sign_in");
  // A Supplier Trust message on the Traceability site, and the reverse.
  assert.strictEqual(C.message(p, supplierChallenge({ domain: "traceability.chainintegrate.it" }), ctx).error, "not_sign_in");
  assert.strictEqual(C.message(C.projectForOrigin(SUPPLIER), supplierChallenge({ text: "Something else." }), { origin: SUPPLIER, account, chainId: 42 }).error, "not_in_catalog");
});

test("transactions: catalogued calls with their descriptions and on-chain checks", () => {
  const supplier = new ethers.Interface(["function mintRegistry(string)", "function addEvaluation(bytes32,uint256,uint256,bytes32,string,bool,uint256)", "function setTierLimits(address,uint8,uint256,uint256,bool,uint256,bool)"]);
  const r = C.call({ chainId: 42, to: SUPPLIER_REGISTRY, data: supplier.encodeFunctionData("mintRegistry", ["Fornitori 2026"]) });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.project, "supplier-trust");
  assert.match(r.lines[0].it, /Fornitori 2026/);
  assert.deepStrictEqual(r.needs, []);
  const e = C.call({ chainId: 42, to: SUPPLIER_REGISTRY, data: supplier.encodeFunctionData("addEvaluation", [ethers.ZeroHash, 3, 1, ethers.ZeroHash, "ipfs://x", false, 2]) });
  assert.match(e.lines[0].en, /private evaluation of supplier no\. 3 \(replacing no\. 2\)/);
  // ChainIntegrate's administration is not in the catalog.
  assert.strictEqual(C.call({ chainId: 42, to: SUPPLIER_REGISTRY, data: supplier.encodeFunctionData("setTierLimits", [account, 1, 1, 1, true, 1, true]) }).error, "not_in_catalog");
  // Another network, value, trailing bytes, another contract.
  assert.strictEqual(C.call({ chainId: 4201, to: SUPPLIER_REGISTRY, data: supplier.encodeFunctionData("mintRegistry", ["x"]) }).error, "not_in_catalog");
  assert.strictEqual(C.call({ chainId: 42, to: SUPPLIER_REGISTRY, value: 1n, data: supplier.encodeFunctionData("mintRegistry", ["x"]) }).error, "value");
  assert.strictEqual(C.call({ chainId: 42, to: SUPPLIER_REGISTRY, data: supplier.encodeFunctionData("mintRegistry", ["x"]) + "00" }).error, "payload");

  const trace = new ethers.Interface(["function deployRegistry(string,string)", "function mintRawMaterialLotBatch(bytes32[],bytes[],uint256[])", "function setRegistryAdmin(address)"]);
  const reg = ethers.Wallet.createRandom().address;
  const m = C.call({ chainId: 42, to: reg, data: trace.encodeFunctionData("mintRawMaterialLotBatch", [[ethers.ZeroHash, ethers.ZeroHash], ["0x", "0x"], [1, 2]]) });
  assert.strictEqual(m.ok, true);
  assert.match(m.lines[0].en, /2 raw material lots/);
  assert.deepStrictEqual(m.needs, [{ factory: TRACE_FACTORY, check: "isRegistry(address)", address: reg }]);
  assert.strictEqual(C.call({ chainId: 42, to: TRACE_FACTORY, data: trace.encodeFunctionData("deployRegistry", ["Malto", "MLT"]) }).needs.length, 0);
  assert.strictEqual(C.call({ chainId: 42, to: reg, data: trace.encodeFunctionData("setRegistryAdmin", [account]) }).error, "not_in_catalog");
  // A page's call only within its own project.
  assert.strictEqual(C.call({ chainId: 42, to: SUPPLIER_REGISTRY, data: supplier.encodeFunctionData("mintRegistry", ["x"]) }, C.projectForOrigin(TRACE)).error, "not_in_catalog");
});

test("the relay accepts a catalogued execute, nothing else", () => {
  const supplier = new ethers.Interface(["function mintRegistry(string)"]);
  const data = supplier.encodeFunctionData("mintRegistry", ["Fornitori"]);
  const ok = R.check(R.projectCall(SUPPLIER_REGISTRY, data), { signer: account, chainId: 42 });
  assert.strictEqual(ok.ok, true);
  assert.deepStrictEqual(ok.items[0], { op: "project", project: "supplier-trust", fn: "mintRegistry(string)", target: SUPPLIER_REGISTRY });
  assert.strictEqual(R.check(R.UP.encodeFunctionData("execute", [1, SUPPLIER_REGISTRY, 0, data]), { signer: account, chainId: 42 }).error, "not_in_catalog");
  assert.strictEqual(R.check(R.projectCall(SUPPLIER_REGISTRY, data), { signer: account, chainId: 4201 }).error, "not_in_catalog");
});

const GT = "https://gastrace.chainintegrate.it", GT_FACTORY = "0xd60146C03f288fCeEEdB90731f162fF57F7ebdd2", GT_REG = "0xEae1a8B84977694e5c9925028a23599bc345b801";
const DOMAIN_TYPE = [{ name: "name", type: "string" }, { name: "version", type: "string" }, { name: "chainId", type: "uint256" }, { name: "verifyingContract", type: "address" }];
// GasTrace version 2: each type ends with nonce, validFrom, deadline (as GasCylinderRegistryV2.sol's type hashes).
const fieldsList = (f) => f.split(",").map((x) => { const [type, name] = x.split(" "); return { name, type }; });
const TYPES = {
  SetOperator: fieldsList("address operator,bool enabled,uint256 nonce,uint256 validFrom,uint256 deadline"),
  SetData: fieldsList("bytes32[] dataKeys,bytes32 dataValuesHash,uint256 nonce,uint256 validFrom,uint256 deadline"),
  TransferOwnership: fieldsList("address newOwner,uint256 nonce,uint256 validFrom,uint256 deadline"),
  CancelOwnershipTransfer: fieldsList("address pendingOwner,uint256 nonce,uint256 validFrom,uint256 deadline"),
  AcceptOwnership: fieldsList("address newOwner,uint256 nonce,uint256 validFrom,uint256 deadline"),
  RecordDocument: fieldsList("address signer,bytes32 payloadHash,uint256 nonce,uint256 validFrom,uint256 deadline"),
  CancelNonces: fieldsList("address signer,uint256[] nonces,uint256 nonce,uint256 validFrom,uint256 deadline"),
};
const deadline = () => Math.floor(Date.now() / 1000) + 600;
// validFrom a minute ago unless given, as GasTrace's page signs.
const typedOf = (primaryType, message, extra = {}) => ({ domain: { name: "GasCylinderRegistry", version: "2", chainId: 42, verifyingContract: GT_REG },
  types: { EIP712Domain: DOMAIN_TYPE, [primaryType]: TYPES[primaryType] }, primaryType,
  message: { ...message, validFrom: message.validFrom ?? Math.floor(Date.now() / 1000) - 60 }, ...extra });
const phone = ethers.Wallet.createRandom().address;

test("La mia Birra20Venti: the brewery's exact host, by name and on the phone only, its sign-in and nothing else", () => {
  const B = "https://area.birra20ventifidelity.it", p = C.projectForOrigin(B);
  assert.strictEqual(p.id, "birra20venti"); assert.strictEqual(p.phoneOnly, true);
  assert.strictEqual(C.mayUse(p, null), false); assert.strictEqual(C.mayUse(p, ["birra20venti"]), true);
  for (const o of ["https://www.birra20ventifidelity.it", "https://birra20ventifidelity.it", "http://area.birra20ventifidelity.it"]) assert.strictEqual(C.projectForOrigin(o), null);
  const text = (statement, host = "area.birra20ventifidelity.it") => `${host} wants you to sign in with your Ethereum account:\n${account}\n\n${statement}\n\nURI: https://${host}\nVersion: 1\nChain ID: 42\nNonce: ${"ab".repeat(12)}\nIssued At: ${new Date().toISOString()}`;
  const ctx = { origin: B, account, chainId: 42 };
  const r = C.message(p, text("Sign in to La mia Birra20Venti."), ctx);
  assert.strictEqual(r.ok, true, r.error); assert.match(r.lines[0].it, /accedere a La mia Birra20Venti/);
  assert.strictEqual(C.message(p, text("Sign in to CarTrace."), ctx).ok, false);
  assert.strictEqual(C.message(p, text("Sign in to La mia Birra20Venti.", "www.birra20ventifidelity.it"), ctx).ok, false);
  assert.strictEqual(C.call({ chainId: 42, to: phone, data: "0x12345678", value: 0n, account }, p).ok, false);
});

test("GasTrace: its site, and the owner's requests described, with the registry checked on its factory", () => {
  const p = C.projectForOrigin(GT);
  assert.strictEqual(p.id, "gas-cylinders");
  assert.strictEqual(C.projectForOrigin("https://gastrace.chainintegrate.it:444"), null);
  const ctx = { account, chainId: 42 };
  const cases = [
    ["SetOperator", { operator: phone, enabled: true, nonce: 0, deadline: deadline() }, /Authorize the phone/],
    ["SetOperator", { operator: phone, enabled: false, nonce: 1, deadline: deadline() }, /Revoke the phone/],
    ["SetData", { dataKeys: [C.GCR.COUNTERPARTY + "11".repeat(20), C.GCR.COUNTERPARTY + "22".repeat(20)], dataValuesHash: ethers.id("v"), nonce: 2, deadline: deadline() }, /Add or change 2 customers or refill centres/],
    ["TransferOwnership", { newOwner: phone, nonce: 3, deadline: deadline() }, /Start handing the registry over to the account .*: it can be completed after 3 days; until then you can cancel it\./],
    ["CancelOwnershipTransfer", { pendingOwner: phone, nonce: 4, deadline: deadline() }, /Cancel handing the registry over/],
    ["AcceptOwnership", { newOwner: account, nonce: 0, deadline: deadline() }, /Accept the registry handed over to this account/],
    ["RecordDocument", { signer: account, payloadHash: ethers.id("p"), nonce: 5, deadline: deadline() }, /Correct a cylinder's data \(the correction stays in its history\)/],
    ["CancelNonces", { signer: account, nonces: [7, 8], nonce: 6, deadline: deadline() }, /Cancel 2 signed requests not sent yet/],
  ];
  for (const [type, msg, re] of cases) {
    const t = typedOf(type, msg);
    const r = C.typedData(p, t, ctx);
    assert.strictEqual(r.ok, true, type);
    assert.match(r.lines[0].en, re);
    assert.deepStrictEqual(r.needs, [{ factory: GT_FACTORY, check: "isRegistry(address)", address: GT_REG }]);
    // The digest is the EIP-712 hash the registry checks (ERC-1271 through the account).
    assert.strictEqual(r.digest, ethers.TypedDataEncoder.hash(t.domain, { [type]: TYPES[type] }, t.message));
    // The same as a JSON string, as pages send it.
    assert.strictEqual(C.typedData(p, JSON.stringify(t), ctx).digest, r.digest);
  }
});

test("GasTrace: requests outside the catalog are refused", () => {
  const p = C.projectById("gas-cylinders"), ctx = { account, chainId: 42 };
  const op = { operator: phone, enabled: true, nonce: 0, deadline: deadline() };
  const typed = typedOf("SetOperator", op);
  // a request in another key's name: the owner signs only its own corrections and cancellations, accepts for itself
  const other = ethers.Wallet.createRandom().address;
  assert.strictEqual(C.typedData(p, typedOf("RecordDocument", { signer: other, payloadHash: ethers.ZeroHash, nonce: 0, deadline: deadline() }), ctx).error, "other_account");
  assert.strictEqual(C.typedData(p, typedOf("CancelNonces", { signer: other, nonces: [1], nonce: 0, deadline: deadline() }), ctx).error, "other_account");
  assert.strictEqual(C.typedData(p, typedOf("AcceptOwnership", { newOwner: other, nonce: 0, deadline: deadline() }), ctx).error, "other_account");
  // version 1's requests (no validFrom) are no longer served
  const v1 = { domain: { ...typed.domain, version: "1" }, types: { EIP712Domain: DOMAIN_TYPE, SetOperator: fieldsList("address operator,bool enabled,uint256 nonce,uint256 deadline") },
    primaryType: "SetOperator", message: { operator: phone, enabled: true, nonce: 0, deadline: deadline() } };
  assert.strictEqual(C.typedData(p, v1, ctx).error, "not_in_catalog");
  // the validity window: not starting later, at most 7 days long
  const nowS = Math.floor(Date.now() / 1000);
  assert.strictEqual(C.typedData(p, typedOf("SetOperator", { ...op, validFrom: nowS + 3600, deadline: nowS + 7200 }), ctx).error, "not_now");
  assert.strictEqual(C.typedData(p, typedOf("SetOperator", { ...op, validFrom: nowS - 8 * 86400, deadline: nowS + 600 }), ctx).error, "deadline_too_far");
  assert.strictEqual(C.typedData(p, typedOf("SetOperator", { ...op, validFrom: nowS + 120, deadline: nowS + 3600 }), ctx).ok, true, "a clock a little ahead");
  assert.strictEqual(C.typedData(p, { ...typed, types: { ...typed.types, Extra: [{ name: "a", type: "uint256" }] } }, ctx).error, "not_in_catalog");
  assert.strictEqual(C.typedData(p, { ...typed, types: { EIP712Domain: DOMAIN_TYPE, SetOperator: TYPES.SetOperator.slice(0, 3) } }, ctx).error, "not_in_catalog");
  assert.strictEqual(C.typedData(p, { ...typed, domain: { ...typed.domain, name: "OtherRegistry" } }, ctx).error, "not_in_catalog");
  assert.strictEqual(C.typedData(p, { ...typed, domain: { ...typed.domain, version: "3" } }, ctx).error, "not_in_catalog");
  assert.strictEqual(C.typedData(p, { ...typed, domain: { ...typed.domain, salt: ethers.ZeroHash } }, ctx).error, "not_in_catalog");
  assert.strictEqual(C.typedData(p, typed, { account, chainId: 4201 }).error, "other_network");
  assert.strictEqual(C.typedData(p, typedOf("SetOperator", { ...op, deadline: 1000 }), ctx).error, "expired");
  // another project's site cannot ask for it
  assert.strictEqual(C.typedData(C.projectById("traceability"), typed, ctx).error, "not_in_catalog");
  // and GasTrace's site asks for no transaction or sign-in message
  assert.strictEqual(C.message(p, "gastrace.chainintegrate.it wants you to sign in with your Ethereum account:\n" + account + "\n\nx\n\nURI: " + GT + "\nVersion: 1\nNonce: 1\nIssued At: " + new Date().toISOString(), { origin: GT, account, chainId: 42 }).error, "not_in_catalog");
  assert.strictEqual(C.call({ chainId: 42, to: GT_REG, data: "0x12345678" }, p).error, "not_in_catalog");
});

// ---- UP CIE Link: the identity verified with the identity card, on the account's page of the app
const CIE = "https://up-cie-link.chainintegrate.it", CIE_BADGE = "0xc945c5FABBc19dBd04f90a1a4878cfA0F78C5e38";
const isoSec = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, "Z");
// As up-cie-link/backend/src/statements.js (v2) and subject.js (data request v1) write them.
const cieStatement = ({ version = "v2", origin = CIE, chainId = 42, contract = CIE_BADGE, up = account, mode = "link", nonce = "n".repeat(43), issuedAt = Date.now(), ttl = 900000 } = {}) => [
  `up-cie-link statement ${version}`, `Origin: ${origin}`, `Chain-Id: ${chainId}`, `Contract: ${contract}`, `Universal-Profile: ${up}`, `Mode: ${mode}`, `Nonce: ${nonce}`,
  `Issued-At: ${isoSec(issuedAt)}`, `Expires-At: ${isoSec(issuedAt + ttl)}`,
  "I declare that I control this Universal Profile and that I hold the CIE used to sign this statement.",
  "Dichiaro di controllare questo Universal Profile e di essere titolare della CIE con cui firmo questo enunciato.",
  `WARNING: sign only if you started this request yourself on ${origin} to link YOUR OWN Universal Profile ${up}. Never sign it for someone else.`,
  `ATTENZIONE: firma solo se hai avviato tu questa richiesta su ${origin} per collegare la TUA Universal Profile ${up}. Non firmarlo mai per conto di altri.`].join("\n");
const cieRequest = ({ version = "v1", up = account, action = "export", issuedAt = Date.now(), ttl = 300000 } = {}) => [
  `up-cie-link data request ${version}`, `Origin: ${CIE}`, "Chain-Id: 42", `Universal-Profile: ${up}`, `Request: ${action}`, `Nonce: ${"n".repeat(22)}`,
  `Issued-At: ${isoSec(issuedAt)}`, `Expires-At: ${isoSec(issuedAt + ttl)}`,
  action === "erase" ? "I ask to erase the data kept about the person linked to this UP and to invalidate their badges. / Chiedo di cancellare i dati conservati sulla persona collegata a questa UP e di invalidarne i bollini."
    : "I ask for a copy of the data kept about the person linked to this UP. / Chiedo una copia dei dati conservati sulla persona collegata a questa UP."].join("\n");

test("UP CIE Link: exactly its two texts are signed, each described", () => {
  const p = C.projectForOrigin(CIE), ctx = { origin: CIE, account, chainId: 42 }, ask = (t) => C.message(p, t, ctx);
  const st = cieStatement(), r = ask(st);
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.digest, ethers.hashMessage(st));
  assert.match(r.lines[0].it, /verifica della tua identità/);
  assert.strictEqual(r.signer, null, "the verification from any device of the account");
  assert.match(ask(cieStatement({ mode: "migrate" })).lines[0].it, /non varrà più/);
  assert.strictEqual(ask(cieRequest()).signer, null);
  assert.strictEqual(ask(cieRequest({ action: "erase" })).signer, "admin", "erasing the data: an administrator device only");
  const other = ethers.Wallet.createRandom().address;
  for (const [text, error] of [
    [cieStatement({ version: "v3" }), "not_sign_in"], [cieRequest({ version: "v2" }), "not_sign_in"], ["Please sign", "not_sign_in"],
    [cieStatement({ origin: "https://evil.example" }), "other_site"], [cieStatement({ up: other }), "other_account"], [cieRequest({ up: other }), "other_account"],
    [cieStatement({ chainId: 4201 }), "other_network"], [cieStatement({ contract: other }), "not_in_catalog"],
    [cieStatement({ mode: "everything" }), "not_in_catalog"], [cieStatement({ mode: "constructor" }), "not_in_catalog"], [cieRequest({ action: "sell" }), "not_in_catalog"],
    [cieStatement({ issuedAt: Date.now() - 1200000 }), "not_now"], [cieRequest({ issuedAt: Date.now() - 400000 }), "expired"], [cieStatement({ ttl: 3600000 }), "deadline_too_far"],
    [cieStatement() + "\nAnd everything else.", "not_in_catalog"], [cieStatement().replace("YOUR OWN", "ANY"), "not_in_catalog"], [cieStatement().replace(/\n/g, "\r\n"), "not_sign_in"],
  ]) assert.strictEqual(ask(text).error, error, text.slice(0, 60));
  assert.strictEqual(C.message(C.projectForOrigin(TRACE), cieStatement(), { origin: TRACE, account, chainId: 42 }).error, "not_sign_in", "on another project's site");
});

test("UP CIE Link: only giving up the badge, from an administrator device; only for the accounts it was given to", () => {
  const badge = new ethers.Interface(["function renounce()", "function revoke(address,bytes32)"]), p = C.projectById("cie-link");
  const r = C.call({ chainId: 42, to: CIE_BADGE, data: badge.encodeFunctionData("renounce") });
  assert.strictEqual(r.project, "cie-link"); assert.strictEqual(r.signer, "admin");
  assert.strictEqual(C.call({ chainId: 42, to: CIE_BADGE, data: badge.encodeFunctionData("revoke", [account, ethers.ZeroHash]) }).error, "not_in_catalog");
  assert.ok(!C.allowedCalls(42).includes(CIE_BADGE.slice(2).toLowerCase()), "the access keys' allowed calls stay as they were");
  assert.strictEqual(C.mayUse(p, null), false, "an account that has all the projects does not have it");
  assert.strictEqual(C.mayUse(p, ["cartrace"]), false);
  assert.strictEqual(C.mayUse(p, ["cartrace", "cie-link"]), true);
  assert.strictEqual(C.mayUse(C.projectById("cartrace"), null), true);
  assert.strictEqual(C.mayUse(null, null), false);
});

// The client does not use crypto and need not learn it (test/extension.js checks the extension's pages the same way);
// nor is the window to talk about costs or payments.
const BANNED = /\b(blockchain|block chain|cripto\w*|crypto\w*|wallet|token\w*|gas|lyx\w*|lukso|ethereum|ether|eth|bitcoin|btc|nft\w*|ipfs|universal profile|up|web3|smart contract|chiav[ei] privat[ae]|private key|seed|mining|minare|transazion[ei]|transactions?|on-?chain|dapp|ledger|metamask|cost[oai]?|costs?|pagament[oi]|payments?|paga|pays?|gratis|free|fee)\b/i;
const sample = (p) => {
  if (p.baseType === "array") return [sample(p.arrayChildren), sample(p.arrayChildren)];
  if (p.type === "address") return ethers.Wallet.createRandom().address;
  if (p.type === "bool") return true;
  if (p.type === "string") return "Registro 2026";
  if (/^u?int/.test(p.type)) return 3n;
  if (p.type === "bytes32") return ethers.ZeroHash;
  if (p.type === "bytes") return "0x12";
  throw new Error(p.type);
};
test("no crypto term, cost or payment in any description of the catalog, in both languages", () => {
  const texts = [];
  for (const p of C.PROJECTS) {
    for (const c of p.contracts) for (const [sig, { describe }] of Object.entries(c.functions)) {
      const args = c.iface.getFunction(sig).inputs.map(sample);
      if (c.where) texts.push(c.where);
      texts.push(describe(args));
      if (sig.startsWith("addEvaluation")) texts.push(describe([ethers.ZeroHash, 1n, 1n, ethers.ZeroHash, "x", true, 0n]));
    }
    if (p.typed) {
      for (const [type, k] of Object.entries(p.typed.types)) {
        if (k.setData) continue;
        const msg = { operator: account, enabled: true, newOwner: account, pendingOwner: account, signer: account, payloadHash: ethers.ZeroHash, nonces: [1n, 2n], nonce: 0n, validFrom: 0n, deadline: 1n };
        texts.push(k.describe(msg));
        if (type === "SetOperator") texts.push(k.describe({ ...msg, enabled: false }));
        if (type === "CancelNonces") texts.push(k.describe({ ...msg, nonces: [1n] }));
      }
      texts.push(p.typed.note);
      for (const c of SETDATA_CASES()) { const r = C.typedData(p, c.typed, { account, chainId: 42, current: c.current }); if (r.ok) texts.push(r.title, ...r.lines); }
    }
  }
  const p = C.projectForOrigin(TRACE);
  for (const op of ["Caricamento documento / Upload document", "Consultazione delle librerie, valida 1 ora / Library access, valid 1 hour"]) {
    const r = C.message(p, traceSiwe({ op, expiresAt: Date.now() + 3600000 }), { origin: TRACE, account, chainId: 42 });
    texts.push(r.title, ...r.lines);
  }
  const s = C.message(C.projectForOrigin(SUPPLIER), supplierChallenge(), { origin: SUPPLIER, account, chainId: 42 });
  texts.push(s.title, ...s.lines);
  const cie = C.projectById("cie-link");
  for (const text of [...["link", "migrate", "additional"].map((mode) => cieStatement({ mode })), ...["export", "erase"].map((action) => cieRequest({ action }))]) {
    const r = C.message(cie, text, { origin: CIE, account, chainId: 42 });
    assert.strictEqual(r.ok, true, r.error);
    texts.push(r.title, ...r.lines);
  }
  assert.ok(texts.length > 25);
  for (const t of texts) for (const lang of ["it", "en"]) {
    const hit = String(t[lang]).match(BANNED);
    assert.strictEqual(hit, null, `${lang}: "${t[lang]}"`);
  }
});

// ---- GasTrace's SetData: each data key classified, the values checked, the registry's current values used
const G = C.GCR;
const cpKey = (n) => G.COUNTERPARTY + n.toString(16).padStart(40, "0");
function setDataTyped(entries, { values = true, hash = null } = {}) {
  const keys = entries.map((e) => e[0]), vals = entries.map((e) => e[1]);
  const h = hash || ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(["bytes[]"], [vals]));
  const t = typedOf("SetData", { dataKeys: keys, dataValuesHash: h, nonce: 5, deadline: deadline() });
  if (values) t.dataValues = vals;
  return t;
}
const enc = "0x" + "ab".repeat(48);
function SETDATA_CASES() {
  return [
    { name: "new customer", typed: setDataTyped([[cpKey(1), enc]]), current: { [cpKey(1)]: "0x" }, re: /^Add 1 customer or refill centre$/ },
    { name: "changed customer", typed: setDataTyped([[cpKey(1), enc]]), current: { [cpKey(1)]: enc }, re: /^Change 1 customer or refill centre$/ },
    { name: "removed customer", typed: setDataTyped([[cpKey(1), "0x"]]), current: { [cpKey(1)]: enc }, re: /^Remove 1 customer or refill centre$/ },
    { name: "settings", typed: setDataTyped([[G.SETTINGS, enc]]), current: {}, re: /^The company's settings \(name and e-mail\)$/ },
    { name: "public description", typed: setDataTyped([[G.LSP4_METADATA, "0x1234"]]), current: {}, re: /public description \(visible to everyone\)/ },
    { name: "first setup", typed: setDataTyped([[G.WRAP_PASSWORD, enc], [G.WRAP_RECOVERY, enc], [G.SETTINGS, enc]]), current: { [G.WRAP_PASSWORD]: "0x", [G.WRAP_RECOVERY]: "0x" }, re: /^Prepare the encryption of the registry's data: password and recovery code \(first time\)$/, sensitive: true },
    { name: "password change", typed: setDataTyped([[G.WRAP_PASSWORD, enc]]), current: { [G.WRAP_PASSWORD]: enc, [G.WRAP_RECOVERY]: enc }, re: /^Change the data password$/, sensitive: true },
    { name: "recovery change", typed: setDataTyped([[G.WRAP_RECOVERY, enc]]), current: { [G.WRAP_PASSWORD]: enc, [G.WRAP_RECOVERY]: enc }, re: /^Change the recovery code$/, sensitive: true },
  ];
}

test("GasTrace SetData: what changes, from the request's values and the registry's current ones (IT/EN)", () => {
  const p = C.projectById("gas-cylinders");
  for (const c of SETDATA_CASES()) {
    const r = C.typedData(p, c.typed, { account, chainId: 42, current: c.current });
    assert.strictEqual(r.ok, true, c.name);
    assert.match(r.lines[0].en, c.re, c.name);
    assert.ok(r.lines[0].it.length > 5, c.name);
    assert.strictEqual(!!r.lines[0].sensitive, !!c.sensitive, c.name + ": highlighted");
    assert.ok(r.lines.some((l) => /The values are encrypted: this shows the kind of change, not its content\./.test(l.en)), c.name + ": the fixed line");
    assert.ok(!r.lines.some((l) => /not verifiable/.test(l.en)), c.name + ": no warning with the values");
    assert.match(r.note.it, /^Con questa conferma autorizzi questa modifica del registro; la registra il servizio GasTrace\.$/);
    assert.match(r.note.en, /authorize this change of the registry/);
    assert.deepStrictEqual(r.reads, [], c.name + ": nothing more to read");
    assert.ok(r.lines.some((l) => /^Valid until /.test(l.en)), c.name + ": the validity shown");
  }
});

test("GasTrace SetData: refused", () => {
  const p = C.projectById("gas-cylinders"), ctx = (current) => ({ account, chainId: 42, current });
  const full = { [G.WRAP_PASSWORD]: enc, [G.WRAP_RECOVERY]: enc };
  assert.strictEqual(C.typedData(p, setDataTyped([[G.WRAP_PASSWORD, enc], [G.WRAP_RECOVERY, enc]]), ctx(full)).error, "wraps_both", "password and recovery code together when already there");
  assert.strictEqual(C.typedData(p, setDataTyped([[G.WRAP_PASSWORD, "0x"]]), ctx(full)).error, "wrap_deleted", "a wrap deleted");
  assert.strictEqual(C.typedData(p, setDataTyped([[G.WRAP_RECOVERY, "0x"]]), ctx(full)).error, "wrap_deleted");
  assert.strictEqual(C.typedData(p, setDataTyped([[G.WRAP_PASSWORD, enc], [G.WRAP_RECOVERY, "0x"]]), ctx({})).error, "wrap_deleted");
  assert.strictEqual(C.typedData(p, setDataTyped([[G.WRAP_PASSWORD, enc]]), ctx({ [G.WRAP_PASSWORD]: "0x", [G.WRAP_RECOVERY]: "0x" })).error, "wrap_setup_incomplete", "one wrap alone before the first setup");
  assert.strictEqual(C.typedData(p, setDataTyped([[ethers.id("SomethingElse"), enc]]), ctx({})).error, "unknown_data_key", "an unknown key");
  assert.strictEqual(C.typedData(p, setDataTyped([[G.COUNTERPARTY + "11".repeat(19), enc]]), ctx({})).error, "typed_data", "a key that is not 32 bytes");
  assert.strictEqual(C.typedData(p, setDataTyped([[cpKey(1), enc]], { hash: ethers.id("other") }), ctx({})).error, "data_values_mismatch", "values that do not match the signed hash");
  const t = setDataTyped([[cpKey(1), enc], [cpKey(2), enc]]); t.dataValues = [enc];
  assert.strictEqual(C.typedData(p, t, ctx({})).error, "data_values", "values of another length");
  const far = typedOf("SetOperator", { operator: phone, enabled: true, nonce: 0, deadline: Math.floor(Date.now() / 1000) + 8 * 86400 });
  assert.strictEqual(C.typedData(p, far, ctx({})).error, "deadline_too_far", "valid for more than 7 days");
});

test("GasTrace SetData: without the values (pages not updated yet), accepted with a warning; the window reads the registry", () => {
  const p = C.projectById("gas-cylinders");
  const t = setDataTyped([[cpKey(1), enc], [G.SETTINGS, enc]], { values: false });
  const r = C.typedData(p, t, { account, chainId: 42 });
  assert.strictEqual(r.ok, true);
  const warn = r.lines.find((l) => /not verifiable/.test(l.en));
  assert.ok(warn && warn.sensitive && /non verificabile/.test(warn.it), "the warning, highlighted");
  assert.deepStrictEqual(r.reads, [{ address: GT_REG, keys: [cpKey(1)] }], "what the window reads before describing it");
  // the GasTrace admin page's own test calls typedData without `current`: still accepted, with what can be said
  const wr = C.typedData(p, setDataTyped([[G.WRAP_PASSWORD, enc], [G.WRAP_RECOVERY, enc]]), { account, chainId: 42 });
  assert.strictEqual(wr.ok, true);
  assert.deepStrictEqual(wr.reads[0].keys.sort(), [G.WRAP_PASSWORD, G.WRAP_RECOVERY].sort());
});

test("GasTrace: handing the registry over is highlighted; accepting it is not", () => {
  const p = C.projectById("gas-cylinders");
  const r = C.typedData(p, typedOf("TransferOwnership", { newOwner: phone, nonce: 3, deadline: deadline() }), { account, chainId: 42 });
  assert.ok(r.lines[0].sensitive && /it can be completed after 3 days/.test(r.lines[0].en) && /si potrà completare dopo 3 giorni; fino ad allora la puoi annullare/.test(r.lines[0].it));
  const a = C.typedData(p, typedOf("AcceptOwnership", { newOwner: account, nonce: 0, deadline: deadline() }), { account, chainId: 42 });
  assert.ok(!a.lines[0].sensitive);
});

test("readCurrent: the registry's values, lowercase, from getDataBatch", async () => {
  const k1 = cpKey(1), k2 = G.WRAP_PASSWORD;
  const provider = { call: async (tx) => {
    const iface = new ethers.Interface(["function getDataBatch(bytes32[]) view returns (bytes[])"]);
    const [keys] = iface.decodeFunctionData("getDataBatch", tx.data);
    return iface.encodeFunctionResult("getDataBatch", [keys.map((k) => (k === k1 ? "0xABCD" : "0x"))]);
  } };
  const out = await C.readCurrent(provider, [{ address: GT_REG, keys: [k1, k2] }]);
  assert.deepStrictEqual(out, { [k1]: "0xabcd", [k2]: "0x" });
});

test("an access key's allowed calls: every function of the catalog, CALL only, value 0, nothing else", () => {
  const v = C.allowedCalls(42);
  const b = ethers.getBytes(v), entries = [];
  for (let i = 0; i < b.length;) { assert.strictEqual((b[i] << 8) | b[i + 1], 32); entries.push(ethers.hexlify(b.slice(i + 2, i + 34))); i += 34; }
  // An administrator's only functions (CarTrace's offering and receiving a car) are never an access key's.
  const fns = C.PROJECTS.flatMap((p) => p.contracts.flatMap((c) => Object.keys(c.functions).filter((f) => !c.functions[f].admin).map((f) => ({ c, sel: ethers.id(f).slice(0, 10) }))));
  assert.strictEqual(entries.length, fns.length);
  for (const { c, sel } of fns) {
    const want = ("0x00000002" + (c.address || "0xffffffffffffffffffffffffffffffffffffffff").slice(2) + "ffffffff" + sel.slice(2)).toLowerCase();
    assert.ok(entries.includes(want), `${sel} on ${c.address || "the registries made by " + c.madeBy.factory}`);
  }
  // CALL only (0x02): no value (0x01), no static or delegate call; never a call to any function of any contract.
  for (const e of entries) { assert.strictEqual(e.slice(0, 10), "0x00000002"); assert.notStrictEqual(e.slice(-8), "ffffffff"); }
  assert.strictEqual(C.allowedCalls(4201), "0x", "no project on another network");
});

test("GasTrace: its requests are signed from an administrator's computer only (audit A01 / X-01)", () => {
  const p = C.projectById("gas-cylinders");
  const account = ethers.Wallet.createRandom().address;
  const r = C.typedData(p, typedOf("AcceptOwnership", { newOwner: account, nonce: 0, deadline: Math.floor(Date.now() / 1000) + 3600 }), { account, chainId: 42 });
  assert.strictEqual(r.ok, true); assert.strictEqual(r.signer, "admin");
});

test("GasTrace SetData: changing the data key, the four keys together, once the data is set up (version 2)", () => {
  const p = C.projectById("gas-cylinders"), G = C.GCR, enc = "0x" + "ab".repeat(40), num = ethers.zeroPadValue("0x02", 32);
  const sd = (entries) => { const keys = entries.map((e) => e[0]), vals = entries.map((e) => e[1]);
    return typedOf("SetData", { dataKeys: keys, dataValuesHash: ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(["bytes[]"], [vals])), nonce: 9, deadline: deadline() }, { dataValues: vals }); };
  const four = [[G.WRAP_PASSWORD, enc], [G.WRAP_RECOVERY, enc], [G.KEY_EPOCH, num], [G.KEY_RING, enc]];
  const setUp = { [G.WRAP_PASSWORD]: enc, [G.WRAP_RECOVERY]: enc };
  const r = C.typedData(p, sd(four), { account, chainId: 42, current: setUp });
  assert.strictEqual(r.ok, true, r.error);
  assert.ok(r.lines[0].sensitive && /^Cambiare la chiave dei dati: nuova password dei dati e nuovo codice di recupero\. I telefoni chiederanno la nuova password\.$/.test(r.lines[0].it));
  assert.ok(!r.lines.some((l) => /prima volta/.test(l.it)), "not a first setup");
  assert.strictEqual(C.typedData(p, sd(four), { account, chainId: 42, current: {} }).error, "rotation_before_setup");
  assert.strictEqual(C.typedData(p, sd(four.slice(0, 3)), { account, chainId: 42, current: setUp }).error, "key_rotation");
  assert.strictEqual(C.typedData(p, sd([[G.KEY_EPOCH, num]]), { account, chainId: 42, current: setUp }).error, "key_rotation");
  assert.strictEqual(C.typedData(p, sd([four[0], four[1], [G.KEY_EPOCH, "0x"], four[3]]), { account, chainId: 42, current: setUp }).error, "key_rotation");
  // without the epoch and ring, both wraps once set up are still refused (as in version 1)
  assert.strictEqual(C.typedData(p, sd(four.slice(0, 2)), { account, chainId: 42, current: setUp }).error, "wraps_both");
});
