# Android app (design, not written yet)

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

The same flow as a second computer today (extension 0.5.0, "Authorize another computer"):

1. The client installs the app. It makes its key and shows **its code** (the key's address, grouped as the extension
   shows it) and the same code as a **QR**. Neither is a secret.
2. On a computer of the account that is an **administrator**, in the extension, "Authorize another computer": the
   client types the code (or, later, scans the QR with the computer's camera), gives the phone a name ("Phone of
   Mario") and chooses its role.
3. The extension writes the permissions on the account through the service's relay (`UPRelay.addDevice`), the service
   paying as for every other change. The client confirms with the computer's password or passkey.
4. The app, waiting, asks the service which account its key belongs to (`/api/lookup`) and opens it.

The whole code is typed or scanned, so a different key cannot take the phone's place: no extra matching code is
needed. Nothing new is needed in the account service.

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

- **New phone, old one at hand and administrator**: the new phone shows its QR, the old one scans it and authorizes
  it (step 2 above, from the phone). Then the old one is revoked. About a minute, no computer needed.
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

## To decide later

1. **The phone as first device**: creating the account from the app with an invitation code, for a client without a
   computer. Second phase: the creation's "device" role is already there (`UPDeploy.DEVICE_PERMS`), but a phone-only
   account needs a second key for safety (as the second administrator asked of computers).
2. **Distribution**: Play Store (verified updates, as the Chrome Web Store for the extension, BACKLOG item 18) or an APK
   from account.chainintegrate.it with its SHA256SUMS, as the extension today.
3. **Scanning the phone's QR from the computer**: the extension could read it with the webcam; typing the code is
   enough to start.
4. **iPhone**: not planned; the same design would hold (Secure Enclave, WKWebView).

## What is ready in this repository

- the key store (`shared/keystore.js`, method "secret");
- the roles: `UPRelay.ACCESS_PERMS` / `UPDeploy.DEVICE_PERMS` and the administrator's;
- the device changes: `UPRelay.addDevice`, `updateDevice`, `removeDevice`, checked by the service's relay;
- the account found from its key: `/api/lookup`;
- the catalog and its checks on the network (`shared/catalog.js`), the relay (`/api/relay`).
