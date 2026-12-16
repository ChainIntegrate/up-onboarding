# Android app (first version being written: android/app)

"ChainIntegrate Account" on the phone: the phone counterpart of the [extension](../extension/), for the client who
already has an account. Separate from UP Wallet for Android. Agreed with the maintainer on 2026-12-14; this file is
the design to follow before writing code (BACKLOG item 16).

## The principle

The app installs freely but does nothing until a computer of the account authorizes it. As on LUKSO for every
device: the phone is one more key on the account's Key Manager, with the permissions an administrator gives it, and
revoked the same way. The account, its address and its projects do not change; nothing is copied from the computer
to the phone.

## The phone's key

- Made by the app on first start and **sealed by the Android Keystore** (StrongBox where the phone has it, else the
  TEE). The Keystore cannot sign with secp256k1, LUKSO's curve, so the account key is encrypted with an AES key that
  lives in the Keystore and cannot be exported (`shared/keystore.js`, method "secret", as the extension's passkey):
  the sealed key is useless off that phone.
- It never leaves the phone: not shown, not exported, no recovery phrase. Each signature is unlocked with the
  fingerprint, the face or the phone's PIN (`setUserAuthenticationRequired` on the Keystore's key); the clear key
  stays in memory only for that signature.
- Android's automatic backup is off (`android:allowBackup="false"`): a restored app without its key would be useless
  and misleading.

## Authorizing the phone

The device that authorizes shows a QR, the phone scans it: nothing to type or copy.

1. On a computer of the account that is an **administrator**, in the extension, "Add a phone": the client gives the
   phone a name ("Phone of Mario") and chooses its role. The extension asks the service for a pairing (`/api/pair`)
   and shows a **QR**: the service's address, the pairing's one-time id, the account's address.
2. The client installs the app and opens it: it makes its key (below) and opens the camera. It scans the QR and
   sends its key's address to the service under that pairing, signed with its key.
3. The extension, waiting on the pairing, receives the phone's address. Both screens show the same **4-digit code**
   (made from the phone's address and the pairing id): the client checks they match and confirms on the computer
   with its password or passkey. A different key (someone who photographed the QR, or a tampered answer) gives a
   different code.
4. The extension writes the permissions on the account through the service's relay (`UPRelay.addDevice`), the service
   paying as for every other change.
5. The app, waiting, asks the service which account its key belongs to (`/api/lookup`) and opens it.

The pairing in the service (`/api/pair`, `shared/pair.js`, done in extension 0.6.4): opened by the extension for an
account of the service, with no signature (it holds nothing and decides nothing, so the client unlocks the key once,
for the authorization); valid 5 minutes, answered once, at most 3 open per account; collected only with the token
the extension received on opening (the QR's id is not enough); in memory only, nothing written or logged. The relay's
own checks on `addDevice` stay as they are: the pairing only carries the address, the account's Key Manager decides.

The QR's content is a link, `https://account.chainintegrate.it/telefono#pair=<id>&account=<account>`: the app reads
it; a phone without the app opens the page, which will say where to get the app (to write with the app). The
extension shows "Add a phone" only when the service's `/api/health` says `phones: true` (its configuration), so
nothing reaches the clients before the app is out.

If the phone's camera cannot be used, the phone can show its code (the key's address, grouped) and the client types
it in the extension, as for a second computer today (0.5.0).

### Access or administrator

- **Access** (the default): `UPRelay.ACCESS_PERMS` as for an access computer: the catalog's calls only (LSP6
  AllowedCalls), its own name, SIGN, the relay. No keys, no profile, no transfers. When the catalog gains an operation
  the phone shows "Update" like an access computer (`UPRelay.updateDevice`, from an administrator).
- **Administrator**: a deliberate choice, with a warning (a phone is lost more easily than a computer). Needed for the
  projects' administrator operations (CarTrace `offerTransfer` / `acceptTransfer`, GasTrace's owner requests) and to
  authorize other devices from the phone.

## Changing phone: no backup of the app

Decided: **no backup of the app or of its key.** A key that can be copied out of the phone would remove the reason to
have it in the Keystore, and on LUKSO a backup is not needed: the account's real backup is having more than one key.

- **New phone, old one at hand and administrator**: the old phone shows the QR ("Add a phone"), the new one scans it,
  the same flow as from the extension. Then the old one is revoked. About a minute, no computer needed.
- **New phone, otherwise**: authorized from the extension, as above.
- **Phone lost, stolen or broken**: revoked from the extension ("Your account's computers", `UPRelay.removeDevice`),
  then the new phone authorized. Anyone finding the old phone cannot sign without the owner's fingerprint, face or PIN.
- Everything else (the account's address, name and picture, the connected sites) is read again from the account and
  the service; nothing to restore.

The extension's own backup file (password-protected) stays as it is, for the computers.

## What the app does

- **The account**: address, name and picture, the link to the public profile; the account's devices (to authorize and
  revoke them when the phone is an administrator).
- **The projects**: an in-app browser that opens only ChainIntegrate's sites (the catalog's `sites`: GasTrace,
  CarTrace, TraceabilityRegistry, Supplier Trust) and gives them the account as the extension does (EIP-1193 provider,
  EIP-6963 announcement, the same methods). Any other site opens in the phone's browser, without the account.
- **The confirmations**: the same rules and the same words as the extension's window, from the same code:
  `shared/catalog.js`, `shared/relay.js`, `shared/request.js` run inside the app, so a project's operation is described,
  checked on the network (`checkNeeds`, e.g. CarTrace's 10-car limit) and refused exactly as on the computer. No crypto
  words, no costs; the operations go through the service's relay.
- **Updates of the rules**: the catalog is part of the app's version, as in the extension (no rules downloaded at run
  time).

## Structure

- A native shell in Kotlin: the Keystore and the fingerprint (BiometricPrompt), the QR (camera), the in-app browser
  (WebView limited to the catalog's sites), the confirmation screen.
- The shared JavaScript (`../shared/`, copied by `tools/sync-shared.js` as for the extension and the site) run in a
  separate WebView with no network of its own, called by the shell: one source for the rules on every device.
- The extension's integrity check has a counterpart: the app's signature (Play Store or ChainIntegrate's signing key).

## Distribution (decided 2026-12-16)

An **APK from account.chainintegrate.it**, as the extension: no store (Google Play asks an organization account for
an app that holds blockchain keys, with the company's name shown). Signed with ChainIntegrate's own key, its SHA-256
published, the update offered through `/api/health`. Built so that a store can be added later without changes.
Android's "unknown sources" permission for the browser is asked once; the guide explains it.

## The code (first version)

- `app/src/main/java/.../KeyVault.kt`: the Keystore's AES key (StrongBox where present, unlocked 15 seconds by the
  fingerprint, face or PIN) and the 32-byte secret it encrypts.
- `app/src/main/java/.../MainActivity.kt`: a WebView showing the app's own page
  (`https://appassets.androidplatform.net/assets/www/`), and the "Native" message channel for that origin only:
  `hasKey`, `unlock` (the secret, after the owner), `scan` (the QR, ZXing, no Google Play services), `post` (the
  account service only, `BuildConfig.SERVICE` + `/api/…`), `get`/`set` (the app's private store), `openUrl`.
- `app/src/main/assets/www/`: the screens in HTML and JavaScript, with the shared code copied by
  `tools/sync-shared.js`: the phone's key sealed with the secret (`keystore.js`, method "secret"), the QR read
  (`pair.js`), the pairing answered with the key's signature, the 4-digit code, the account found by `/api/lookup`.
- Tested: `npm run test:android` (the page in Chromium, the native side simulated); the APK is built by
  `.github/workflows/android.yml` (a debug APK, the run's artifact "chainintegrate-account-debug").

Not yet: the projects' sites in the app (the in-app browser and the confirmations), the signed release APK and its
page `/telefono` on the site.

## To decide later

1. **The phone as first device**: creating the account from the app with an invitation code, for a client without a
   computer. Second phase: the creation's "device" role is already there (`UPDeploy.DEVICE_PERMS`), but a phone-only
   account needs a second key for safety (as the second administrator asked of computers).
2. **iPhone**: not planned; the same design would hold (Secure Enclave, WKWebView).

## What is ready in this repository

- the key store (`shared/keystore.js`, method "secret");
- the roles: `UPRelay.ACCESS_PERMS` / `UPDeploy.DEVICE_PERMS` and the administrator's;
- the device changes: `UPRelay.addDevice`, `updateDevice`, `removeDevice`, checked by the service's relay;
- the account found from its key: `/api/lookup`;
- the pairing in the service (`/api/pair`: open, answer, wait) and "Add a phone" with the QR in the extension (0.6.4,
  off until `phones: true`); the phone's side in `shared/pair.js` (`parse`, `answerMessage`, `code`);
- the catalog and its checks on the network (`shared/catalog.js`), the relay (`/api/relay`).
