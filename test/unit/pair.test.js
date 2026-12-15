// Adding a phone with a QR: the link, the 4-digit code, the phone's message (shared/pair.js).
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { ethers } = require("ethers");
const P = require("../../shared/pair.js");

const id = "0x" + "1f".repeat(32), account = "0x2feD3EaBD5613cFa586d7c9905f93876245811De".toLowerCase();

test("pairing: the QR's link and back", () => {
  const link = P.link({ base: "https://account.chainintegrate.it", id, account });
  assert.strictEqual(link, `https://account.chainintegrate.it/telefono#pair=${id}&account=${ethers.getAddress(account)}`);
  assert.deepStrictEqual(P.parse(link), { id, account: ethers.getAddress(account), origin: "https://account.chainintegrate.it" });
  for (const bad of ["http://account.chainintegrate.it/telefono#pair=" + id + "&account=" + account, "https://account.chainintegrate.it/altro#pair=" + id + "&account=" + account,
    "https://account.chainintegrate.it/telefono#pair=0x12&account=" + account, "https://account.chainintegrate.it/telefono#pair=" + id + "&account=0x12", "non un link", null]) {
    assert.strictEqual(P.parse(bad), null, String(bad));
  }
  assert.throws(() => P.link({ base: "https://account.chainintegrate.it", id: "0x12", account }));
});

test("pairing: the 4-digit code, the same on both screens, another for another key", () => {
  const a = ethers.Wallet.createRandom().address;
  const c = P.code(id, a);
  assert.match(c, /^\d{4}$/);
  assert.strictEqual(P.code(id, a.toLowerCase()), c, "the same whatever the address's letter case");
  assert.strictEqual(c, String(BigInt(ethers.solidityPackedKeccak256(["bytes32", "address"], [id, a])) % 10000n).padStart(4, "0"));
  // over many keys the codes spread (a different key gives the same code 1 time in 10,000)
  const seen = new Set(Array.from({ length: 200 }, () => P.code(id, ethers.Wallet.createRandom().address)));
  assert.ok(seen.size > 190);
  assert.match(P.answerMessage(id, a.toLowerCase()), new RegExp(`^ChainIntegrate Account: add this phone\\nPairing: ${id}\\nKey: ${a}$`));
});
