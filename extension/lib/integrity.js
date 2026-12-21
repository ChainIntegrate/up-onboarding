// The extension's own files checked against what ChainIntegrate published (Cross_Chain audit EXT-06).
//
// Chrome does not check an extension loaded from a folder, so the extension compares its own code (html, js, json)
// with the SHA-256 that ChainIntegrate's site publishes for this version, and refuses to unlock the key when a file
// differs. It catches a corrupted, half-updated or crudely modified copy; code rewritten on purpose could also
// rewrite this check, so the complete protection is the Chrome Web Store (Chrome verifies its files) and
// tools/verify-extension.js from outside. When the list cannot be fetched (offline), or it does not list each of
// the extension's code files exactly once (an empty list, another page answered instead: audit U-14 / A19), the
// state is "unknown" and the extension works; it is never "ok" without every file checked.
// Installed from the Chrome Web Store, Chrome itself verifies the files (and disables a changed copy), and the store
// adds update_url to the manifest: the state is "store", this check is not made.
//   Integrity.check() -> Promise<{ state: "ok" | "bad" | "unknown" | "store", bad: [files] }>   (one check per page)
//   Integrity.fromStore() -> Promise<boolean>   installed from the Chrome Web Store (updated by Chrome)
(function () {
  "use strict";
  const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  let running = null;
  // Every code file of the package: the published list must hold each one, exactly once.
  const FILES = ["manifest.json", "app.html", "app.js", "background.js", "bridge.js", "config.js", "confirm.html", "confirm.js",
    "passkey.js", "provider.js", "lib/integrity.js", "lib/theme.js", "lib/ui.js", "shared/catalog.js", "shared/deploy.js",
    "shared/card.js", "shared/ipfs.js", "shared/keystore.js", "shared/pair.js", "shared/relay.js", "shared/request.js", "vendor/ethers-6.13.4.umd.min.js",
    "vendor/qrcode-generator-1.4.4.js"];
  // Chrome says how the extension was installed: "normal" from the store, "development" loaded from a folder.
  let store = null;
  function fromStore() {
    return (store = store || (async () => {
      try {
        if (!chrome.runtime.getManifest().update_url) return false;
        // getSelf needs no permission; were it missing, update_url alone (only the store's copy has it) decides.
        if (!chrome.management || !chrome.management.getSelf) return true;
        return ["normal", "admin"].includes((await chrome.management.getSelf()).installType);
      } catch (e) { return false; }
    })());
  }
  async function run() {
    if (await fromStore()) return { state: "store", bad: [] };
    let text;
    try {
      const res = await fetch(CONFIG.sums + chrome.runtime.getManifest().version + "/SHA256SUMS", { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      text = await res.text();
    } catch (e) { return { state: "unknown", bad: [] }; }
    const bad = [], listed = new Map();
    for (const line of text.split("\n")) {
      const m = line.match(/^([0-9a-f]{64}) {2}chainintegrate-account\/(.+\.(?:js|html|json))$/);
      if (!m) continue;
      if (listed.has(m[2])) return { state: "unknown", bad: [], reason: "duplicate" };
      listed.set(m[2], m[1]);
    }
    if (!FILES.every((f) => listed.has(f))) return { state: "unknown", bad: [], reason: "incomplete" };
    for (const [file, sum] of listed) {
      const m = [null, sum, file];
      try {
        const got = hex(await crypto.subtle.digest("SHA-256", await (await fetch(chrome.runtime.getURL(m[2]), { cache: "no-store" })).arrayBuffer()));
        if (got !== m[1]) bad.push(m[2]);
      } catch (e) { bad.push(m[2]); }
    }
    return { state: bad.length ? "bad" : "ok", bad };
  }
  window.Integrity = { check: () => (running = running || run()), fromStore };
})();
