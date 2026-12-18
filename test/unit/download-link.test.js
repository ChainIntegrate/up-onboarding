// The extension's download links name its latest released version (releases/latest is the Android app's once it has
// releases too): the client page's "Install" (web/account.js) and the service's update notice (/api/health).
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..", "..");
const latest = fs.readFileSync(path.join(ROOT, "web", "extension", "latest.txt"), "utf8").trim();

test("download links: the client page's Install names the latest released extension", () => {
  const src = fs.readFileSync(path.join(ROOT, "web", "account.js"), "utf8");
  assert.ok(src.includes(`"https://github.com/ChainIntegrate/up-onboarding/releases/download/extension-v${latest}/chainintegrate-account.zip"`), "web/account.js INSTALL_URL: extension-v" + latest);
  assert.ok(!/releases\/latest/.test(src.replace(/\/\/.*$/gm, "")), "no releases/latest");
});

test("download links: the service's update notice names the version's own release", () => {
  const src = fs.readFileSync(path.join(ROOT, "tools", "creator", "creator.js"), "utf8");
  assert.ok(src.includes("releases/download/extension-v${version}/chainintegrate-account.zip"));
  assert.ok(!/releases\/latest\/download/.test(src));
});
