"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { ethers } = require("ethers");
const K = require("../../shared/keystore.js");

const PW = "correct horse battery";

test("password: seal, open, sign", async () => {
  const k = K.generate();
  const rec = await K.sealWithPassword(k.privateKey, PW);
  assert.strictEqual(rec.address, k.address);
  assert.strictEqual(rec.kdf.rounds, 600000);
  assert.ok(!JSON.stringify(rec).includes(ethers.hexlify(k.privateKey).slice(2)));
  const raw = await K.open(rec, { password: PW });
  assert.deepStrictEqual(raw, k.privateKey);
  const digest = ethers.hashMessage("hello");
  const sig = await K.withKey(rec, { password: PW }, (sk) => sk.sign(digest).serialized);
  assert.strictEqual(ethers.recoverAddress(digest, sig), k.address);
});

test("wrong password, short password", async () => {
  const k = K.generate();
  await assert.rejects(K.sealWithPassword(k.privateKey, "short"), { code: "WEAK_PASSWORD" });
  const rec = await K.sealWithPassword(k.privateKey, PW);
  await assert.rejects(K.open(rec, { password: PW + "x" }), { code: "WRONG_SECRET" });
});

test("a record with another address does not open", async () => {
  const k = K.generate();
  const rec = await K.sealWithPassword(k.privateKey, PW);
  const other = { ...rec, address: K.generate().address };
  await assert.rejects(K.open(other, { password: PW }), { code: "WRONG_SECRET" });
  const flipped = { ...rec, ct: ethers.encodeBase64(Uint8Array.from(ethers.getBytes(ethers.decodeBase64(rec.ct)), (b, i) => (i === 0 ? b ^ 1 : b))) };
  await assert.rejects(K.open(flipped, { password: PW }), { code: "WRONG_SECRET" });
});

test("device secret", async () => {
  const k = K.generate();
  const secret = Uint8Array.from({ length: 32 }, (_, i) => i);
  await assert.rejects(K.sealWithSecret(k.privateKey, secret.slice(0, 16)), { code: "BAD_SECRET" });
  const rec = await K.sealWithSecret(k.privateKey, secret, { credId: "abc" });
  assert.deepStrictEqual(await K.open(rec, { secret }), k.privateKey);
  await assert.rejects(K.open(rec, { secret: secret.map((b) => b ^ 1) }), { code: "WRONG_SECRET" });
  assert.throws(() => K.backupFile(rec), { code: "NOT_PORTABLE" });
});

test("backup file round trip", async () => {
  const k = K.generate();
  const rec = await K.sealWithPassword(k.privateKey, PW);
  const file = JSON.parse(JSON.stringify(K.backupFile(rec, { name: "Backup, Rossi Srl" })));
  assert.strictEqual(file.kind, K.BACKUP_KIND);
  const back = K.readBackup(file);
  assert.deepStrictEqual(await K.open(back, { password: PW }), k.privateKey);
  assert.throws(() => K.readBackup({ ...file, kind: "x" }), { code: "BAD_BACKUP" });
  assert.throws(() => K.readBackup({ ...file, key: { ...rec, kdf: { ...rec.kdf, rounds: 1000 } } }), { code: "BAD_RECORD" });
});

test("a backup file can name the account, in clear", async () => {
  const k = K.generate();
  const rec = await K.sealWithPassword(k.privateKey, PW);
  const acct = { address: K.generate().address.toLowerCase(), network: "lukso" };
  const file = JSON.parse(JSON.stringify(K.backupFile(rec, { name: "b", account: acct })));
  const info = K.readBackupInfo(file);
  assert.strictEqual(info.account.address, ethers.getAddress(acct.address));
  assert.strictEqual(info.account.network, "lukso");
  assert.deepStrictEqual(await K.open(info.record, { password: PW }), k.privateKey);
  assert.strictEqual(K.readBackupInfo(K.backupFile(rec)).account, null);
  assert.throws(() => K.readBackupInfo({ ...file, account: { address: "0x12", network: "lukso" } }), { code: "BAD_BACKUP" });
  assert.throws(() => K.backupFile(rec, { account: { address: acct.address, network: "ethereum" } }), { code: "BAD_BACKUP" });
});

test("password rule: a sentence of 20 characters, or 14 mixed; no repetitions or sequences (audit A14, U-05)", () => {
  for (const ok of ["una password lunga 1", "correct horse battery", "Bianchi-2026!x", "Tr3no per Mil@no"]) assert.strictEqual(K.passwordProblem(ok), null, ok);
  for (const [pw, why] of [["aaaaaaaaaaaa", "short"], ["passwordpassword", "short"], ["abcdefghijklmn", "short"], ["Abcdefgh123456", "weak"],
    ["aaaaaaaaaaaaaaaaaaaaaaaa", "weak"], ["abababababababababababab", "weak"], ["Xyz1Xyz1Xyz1Xyz1", "weak"], ["Passsssword1234!", "weak"], ["qwertyuiopasdfghjklz", null]])
    assert.strictEqual(K.passwordProblem(pw), why, pw);
});

test("the recovery stick's file: a backup file of purpose \"recovery\", read back as such", async () => {
  const k = K.generate();
  const rec = await K.sealWithPassword(k.privateKey, "la chiavetta di recupero sta nel cassetto", { rounds: 100000 });
  const file = JSON.parse(JSON.stringify(K.backupFile(rec, { name: "Chiavetta di recupero", account: { address: k.address, network: "lukso" }, purpose: "recovery" })));
  const info = K.readBackupInfo(file);
  assert.strictEqual(info.purpose, "recovery");
  assert.ok(info.created && !isNaN(Date.parse(info.created)));
  assert.strictEqual(K.readBackupInfo(JSON.parse(JSON.stringify(K.backupFile(rec)))).purpose, null, "a computer's copy has no purpose");
  assert.strictEqual(K.readBackupInfo({ ...file, purpose: "other" }).purpose, null, "only \"recovery\" is a purpose");
});
