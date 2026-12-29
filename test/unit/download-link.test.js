// The extension's download links name its latest released version (releases/latest is the Android app's once it has
// releases too): the client page's "Install" (web/account.js) and the service's update notice (/api/health).
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..", "..");
const latest = fs.readFileSync(path.join(ROOT, "web", "extension", "latest.txt"), "utf8").trim();

test("download links: the client page's Install is the Chrome Web Store's page, its zip the latest released extension", () => {
  const src = fs.readFileSync(path.join(ROOT, "web", "account.js"), "utf8");
  assert.ok(src.includes(`const INSTALL_URL = "https://chromewebstore.google.com/detail/djmmccacningahefoaepjgefdojohmbj";`), "web/account.js INSTALL_URL: the store's page (the extension's ID)");
  assert.ok(src.includes(`"https://github.com/ChainIntegrate/up-onboarding/releases/download/extension-v${latest}/chainintegrate-account.zip"`), "web/account.js ZIP_URL: extension-v" + latest);
  assert.ok(!/releases\/latest/.test(src.replace(/\/\/.*$/gm, "")), "no releases/latest");
});

test("download links: the service's update notice names the version's own release", () => {
  const src = fs.readFileSync(path.join(ROOT, "tools", "creator", "creator.js"), "utf8");
  assert.ok(src.includes("releases/download/extension-v${version}/chainintegrate-account.zip"));
  assert.ok(!/releases\/latest\/download/.test(src));
});

test("download links: the phone's page (the QR opened without the app) and the client's page offer the latest released APK", () => {
  const v = fs.readFileSync(path.join(ROOT, "web", "android", "latest.txt"), "utf8").trim();
  for (const page of [["telefono", "index.html"], ["index.html"]]) {
    const src = fs.readFileSync(path.join(ROOT, "web", ...page), "utf8");
    assert.ok(src.includes(`href="https://github.com/ChainIntegrate/up-onboarding/releases/download/android-v${v}/chainintegrate-account-${v}.apk"`), `web/${page.join("/")}: android-v` + v);
  }
});
