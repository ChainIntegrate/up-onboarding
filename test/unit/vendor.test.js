"use strict";
const test = require("node:test");
const assert = require("node:assert");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

// The extension carries ethers itself (an extension may not load code from a server): the npm package's file,
// unchanged, which is also the one cdnjs publishes with this integrity hash.
const ETHERS_SRI = "sha384-6Zl0Pc8zjSz8KvmNeXRvUQgY4ryFb+BwDvKCmLYcBME0joAaru491tQgi9B7zsMM";
test("the extension's ethers is the published one", () => {
  const file = fs.readFileSync(path.join(__dirname, "../../extension/vendor/ethers-6.13.4.umd.min.js"));
  assert.strictEqual("sha384-" + crypto.createHash("sha384").update(file).digest("base64"), ETHERS_SRI);
});

// The invitations page loads WalletConnect's client with its integrity hash: the file in the repository has it.
test("WalletConnect's client is the one the invitations page accepts", () => {
  const web = path.join(__dirname, "../../web");
  const src = fs.readFileSync(path.join(web, "lib/wc.js"), "utf8");
  const file = fs.readFileSync(path.join(web, src.match(/const SRC = "([^"]+)"/)[1]));
  assert.strictEqual("sha384-" + crypto.createHash("sha384").update(file).digest("base64"), src.match(/const SRI = "([^"]+)"/)[1]);
});
