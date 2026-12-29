# ChainIntegrate Account (browser extension)

The client's access to their ChainIntegrate account from a computer, and to ChainIntegrate's projects. Chrome, Edge
and Brave (Chromium 121 or later), Manifest V3. Separate from UP Wallet for the browser: no networks to choose, no
technical words, only ChainIntegrate's sites. **Status: 0.7.1** (0.7.0 on the [Chrome Web Store](https://chromewebstore.google.com/detail/djmmccacningahefoaepjgefdojohmbj), public since 2026-12-21; 0.7.1 there after its review) (what changed in each version: [../BACKLOG.md](../BACKLOG.md)).

## What the client sees

1. **Welcome**: "Start: create your access", "I already have an access: restore from the backup copy", or "Add
   this computer to an existing account".
2. **Protect the access on this computer**: with the computer's lock (fingerprint, face or PIN through a passkey:
   Windows Hello, Touch ID, a phone) or with a password (a sentence of at least 20 characters, or 14 mixing upper and lower case, digits or symbols; no repetitions or sequences),
   its rule checked while it is typed (0.7.1). Every password field has an eye that shows its characters (0.7.1).
3. **Create your account**: the invitation code, the profile's name (lowercase letters, digits and hyphens), this
   computer's name, a description and a picture (optional), with the reminder that the profile is public, and the
   terms of service and privacy notice to accept (their date goes with the request). The
   extension signs the request with the computer's key and sends it to the account service, a window over the page
   saying the account is being created; about a minute later the account is ready.
4. **The backup copy**, required right after the creation (0.7.1: the only one; 0.7.0 asked for one before the
   account too): a file protected by a password chosen now, holding the access and the account's address,
   downloaded and loaded back with its password; a wrong password, another access's copy or a copy without the
   account is refused, and the account cannot be used before the check passes.
   *Or*, for a computer added to an existing account: its code, in groups of 4, to type on a computer that has the
   account; as soon as it is authorized the account appears by itself, then the backup copy naming it is required.
5. **Ready**:
   - the account: its address (copy), its name and picture, the link to the public profile; a notice when the terms
     or the privacy notice changed since they were accepted ("Read");
   - "Change the profile or this computer's name" (the profile: administrators only);
   - "Your account's computers": their names and roles, this computer's name as written in the account; the
     computers added or revoked since the last opening, until "Seen"; with one administrator only, the advice to
     add a second one ("Later" puts it off 30 days). For administrators, "Authorize another computer" (its code, a
     name, administrator or access; "ChainIntegrate will never ask you to authorize a computer"; one more
     confirmation for an administrator; the password inside the confirmation), "Revoke" for the others, and
     "Update" for an access whose allowed operations are not the catalog's of today (`UPRelay.updateDevice`);
   - "Add a phone" (0.6.4; 0.6.6: with the link to the Android app's latest APK, from `/api/health`), for administrators: a name and a role, then a QR the Android app scans (the service's
     `/api/pair`, `shared/pair.js`); the same confirmation as for a computer, with the 4-digit code the phone shows
     and "The phone shows the same code" to tick;
   - "Connected sites": the projects' sites that see the account's address, each can be disconnected;
   - while a change is written into the account (here or in the confirmation window), a window over the page says
     so and the page cannot be used until it is done (0.6.5);
   - the footer: the extension's version (0.6.4);
   - "Recovery stick" (0.6.7, administrators; 0.6.8: written on the stick chosen in the system's window, read back
     and checked before the account changes): a recovery key of its own, an administrator of the account, in a file
     on a USB stick sealed with a recovery password (`purpose: "recovery"`), never kept on the computer; "Check the
     recovery stick" with a reminder after 6 months; on a new computer joining the account, "Do you have the
     recovery stick?" authorizes this computer's own key as administrator with it, under the name typed (0.7.2);
   - this computer's code and name; "Check the backup copy", "Create a new backup copy" (after a check: move the
     copy off the computer; checked more than six months ago: a reminder); "Remove the access from this
     computer", after a confirmation that names the account;
   - "Delete my account" (0.7.2, administrators): the account's name typed, then a confirmation; every device is taken
     off the account (`UPRelay.closeAccount`) and the service deletes what it keeps. A company's account: whom to ask;
   - the account deleted, or this computer revoked, from another device: the page says so (0.7.2).
6. **On a project's site** (`*.chainintegrate.it`, only the sites of the catalog): the site finds "ChainIntegrate
   Account" among the wallets it offers. Connecting, a sign-in, a signature or an operation opens the extension's
   **confirmation window** (GasTrace's requests: only on an administrator's computer, read from the account; an
   access computer is refused, audit A01 / X-01): what it does for which project and site, in plain words computed from the request
   itself; "Cancel" has the focus; "Confirm" unlocks the key for that one request. A request outside the catalog
   is refused without a window.

**Restore**: on a computer that replaces the previous one (the screen says so: a second place is "Add this computer
to an existing account"), the backup file and its password give back the same access with the same code; the account comes from the file (confirmed by the service), and the profile and this
computer's name are read back from the account.

## How it works

- `app.html`, `app.js`: the extension's page, opened in a tab by the toolbar button (`background.js`), not in a
  popup, which would close on the file chooser and on the passkey dialog.
- The key: `shared/keystore.js` (a copy of `../shared/`, kept identical by `npm run sync`): a secp256k1 key created
  on the computer, stored in `chrome.storage.local` only encrypted (AES-256-GCM; from the passkey's PRF value
  through HKDF-SHA256, or from the password through PBKDF2-SHA256 with 600,000 rounds). The backup file is the
  same key encrypted with the backup password, with the account's address in clear once it exists.
- `passkey.js`: the passkey through WebAuthn's PRF extension, belonging to the extension's ID; where the
  authenticator gives no PRF value the page asks for a password instead.
- The private key is in memory only while it is needed (one signature, one backup) and wiped right after.
- Changes to the account (profile, names, computers): signed by the computer's key for the account's Key Manager
  (LSP25) and sent by the account service, which pays (`shared/relay.js`; [../docs/integration.md](../docs/integration.md)).
- The projects' pages: `provider.js` (in the page, EIP-6963, holds nothing; nothing is set as `window.ethereum` or
  `window.lukso`), `bridge.js` (isolated world, forwards), `background.js` (serves only the sites of the catalog,
  `shared/catalog.js`, by the origin Chrome gives; one request per site at a time, a request left behind no longer
  blocking it; reading the network goes to ChainIntegrate's node through the account service, `/api/rpc`, the
  node's key staying on the server, and to LUKSO's public node when it does not answer, each node used only after
  it said itself it is on the account's network, `eth_chainId`), `confirm.html` and `confirm.js` (the request checked again against the catalog, its on-chain checks,
  the description, the key unlocked, the signature or the operation through the relay, the answer to the page's
  tab; closing the window cancels).
- `lib/integrity.js`: the extension's files against the SHA-256 published for its version; the key is not unlocked
  when one differs (in the page and in the confirmation window). The list must name each code file once, else the
  state is "unknown" (as offline), never "ok".
- ethers 6.13.4 is included (`vendor/`, MIT; an extension cannot load code from a server); a unit test checks it is
  byte for byte the file the web pages load from cdnjs.
- Permissions: `storage`; hosts `account.chainintegrate.it` (the account service) and LUKSO's public nodes (the
  fallback for reading the network); content scripts on `https://*.chainintegrate.it/*`, which announce the
  extension only on the catalog's sites.

## Distribution and updates

- **The extension's ID is fixed**, `djmmccacningahefoaepjgefdojohmbj`, by the public key in `manifest.json` (`key`): the same ID whatever folder the
  extension is loaded from, and on the Chrome Web Store (its first upload, 0.7.0, carried the matching private key,
  kept by ChainIntegrate, never in this repository; the store's item has the same ID). Everything the extension keeps (the encrypted access, the
  passkey, which belongs to the ID) survives updates. The release workflow refuses a manifest without `key`.
- **Releases on GitHub**: `.github/workflows/extension-release.yml`, run by hand on `main` (it creates the tag
  `extension-v<version>`) or by a pushed tag (since 0.6.4: a release made by hand on GitHub, its tag on main, no
  files): tests, pack, release. The release carries `chainintegrate-account-store.zip` too (the same files at the
  root, the manifest without `key`), uploaded by hand to the Chrome Web Store's dashboard ("Package", then "Submit for
  review"; `docs/store/chrome-web-store.md`). After each release `web/extension/latest.txt` and the client page's zip
  link (`web/account.js` `ZIP_URL`, `releases/download/extension-v<version>/chainintegrate-account.zip`) name the new
  version (`test/unit/download-link.test.js` checks they agree); its "Install" opens the store's page. Not `releases/latest`: that is the Android app's when its
  release is the newest.
- **Update notice** (a copy loaded from a folder only: the store's is updated by Chrome, and shows none): the
  account service announces the latest *released* version (`/api/health`, from
  `web/extension/latest.txt`, updated right after each release, so a version in development on main is never
  offered); a newer one shows "A new version is available" with the direct download of the zip and the steps:
  unzip over the same folder, then "Reload" in chrome://extensions (Chrome remembers the folder: "Load unpacked"
  is needed only the first time).
- **Stored data** keeps its format across versions (`account` in `chrome.storage.local`: the key record of
  `shared/keystore.js`, version 1, and the account fields); a version that changes it must read the old one.

## Integrity of the download and of the installed copy

The point of Cross_Chain's audit EXT-06 (2026-11-04): Chrome does not check an extension loaded from a folder, so a
program on the computer, or a sync client, could change its files; and a release should be verifiable. Here:

- **Reproducible package.** `tools/pack-extension.js` builds the same zip, byte for byte, from the same sources
  (sorted files, fixed dates and permissions, `.gitattributes`: no line-ending conversion). Anyone can rebuild a
  release from its tag: `node tools/pack-extension.js --check`.
- **SHA-256 on two channels.** `web/extension/<version>/SHA256SUMS` (the zip and every file in it) is committed,
  so reviewed with the code, and served by ChainIntegrate's own site (`account.chainintegrate.it/extension/…`);
  the GitHub release carries the same file and the zip's SHA-256 in its notes. A unit test fails when the
  package no longer matches it: a released version never changes, a change needs a new version.
- **Hardened release** (`.github/workflows/extension-release.yml`): actions pinned by commit, read-only by
  default and no stored token; the zip is built and checked against the committed SHA256SUMS before any
  dependency or test tool is installed; tests run in a separate job; the only job that may write checks the
  SHA-256 again, adds GitHub's build provenance attestation (`gh attestation verify chainintegrate-account.zip
  --repo ChainIntegrate/up-onboarding`) and publishes.
- **The extension checks itself** each time it opens: its html, js and json files against the SHA-256 that the
  site publishes for its version. When one differs it names it, says not to type any password, and refuses to
  unlock the access, to read a backup or to create one. Offline it works and checks again at the next opening.
  Limit, stated plainly: code rewritten on purpose could also rewrite this check. It catches corrupted,
  half-updated or crudely changed copies; against a targeted change the protections are the next two.
- **Checked from outside**: `node tools/verify-extension.js <folder>` compares every file of an installed copy,
  and lists extra ones, with the site's SHA256SUMS (or `--sums` a file from the release).
- **Installed outside synced folders**: the install steps ask for a folder where the extension stays and that is not
  synced with OneDrive, iCloud or Dropbox, made for it (not the Desktop or Documents, often synced). They name no
  path: where a folder ends up depends on how the computer is set up (the first external tester's T-01).
- **The complete protection is the Chrome Web Store** (from 0.7.0): Chrome verifies the files itself, disables a
  modified extension and updates it. Installed from the store (`installType` "normal", `update_url` in the manifest),
  the extension leaves the check to Chrome (`Integrity.check()` answers "store"; the store's manifest differs from
  the published one anyway). The guide's section 11 moves a folder copy to the store (remove, install, restore from
  the backup copy).

## Build, install, test

```bash
npm run pack:extension     # dist/chainintegrate-account-<version>.zip
npm run test:extension     # the flows above in Chromium, the passkey with a virtual authenticator, the projects' pages routed locally
```

To try it by hand: `chrome://extensions`, developer mode, "Load unpacked", the `extension/` folder.
