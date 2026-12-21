"use strict";
// The committed SHA256SUMS of the extension's version is what tools/pack-extension.js builds now: the release, the
// site and the extension itself check against it (Cross_Chain audit EXT-06).
const test = require("node:test");
const assert = require("node:assert");
const path = require("path");
const { execFileSync } = require("child_process");

test("the extension package matches web/extension/<version>/SHA256SUMS", () => {
  assert.doesNotThrow(() => execFileSync(process.execPath, [path.join(__dirname, "../../tools/pack-extension.js"), "--check"], { stdio: "pipe" }));
});

// The Chrome Web Store's package: the same files at the zip's root, the manifest the same but without "key".
test("the store package holds the release's files at its root, the manifest without key", () => {
  const ROOT = path.join(__dirname, "../..");
  execFileSync(process.execPath, [path.join(ROOT, "tools/pack-extension.js"), "--check"], { stdio: "pipe" });
  const list = (zip) => execFileSync("unzip", ["-Z1", path.join(ROOT, "dist", zip)], { encoding: "utf8" }).trim().split("\n").filter((f) => !f.endsWith("/")).sort();
  const release = list("chainintegrate-account.zip").map((f) => f.replace(/^chainintegrate-account\//, ""));
  assert.deepStrictEqual(list("chainintegrate-account-store.zip"), release);
  const read = (zip, f) => execFileSync("unzip", ["-p", path.join(ROOT, "dist", zip), f]);
  const store = JSON.parse(read("chainintegrate-account-store.zip", "manifest.json")), rel = JSON.parse(read("chainintegrate-account.zip", "chainintegrate-account/manifest.json"));
  assert.ok(rel.key && !("key" in store));
  delete rel.key;
  assert.deepStrictEqual(store, rel);
  for (const f of release.filter((f) => f !== "manifest.json")) assert.ok(read("chainintegrate-account-store.zip", f).equals(read("chainintegrate-account.zip", "chainintegrate-account/" + f)), f);
});
