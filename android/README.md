# Android app (0.3.0)

"ChainIntegrate Account" on the phone: the phone counterpart of the [extension](../extension/), for the client who
already has an account or, from 0.2.0, creates one on the phone. Separate from UP Wallet for Android. Agreed with the maintainer on 2026-12-14 (BACKLOG item
16). Distributed on [Google Play](https://play.google.com/store/apps/details?id=it.chainintegrate.account) (closed test since 2026-12-22: testers join with
`https://play.google.com/apps/testing/it.chainintegrate.account`) and as an APK on this repository's releases, both
signed with the same key, so either installs over the other.

## The principle

The app installs freely but does nothing until a computer of the account authorizes it or, from 0.2.0, until its owner
creates an account with an invitation or gets back in with the recovery file (below). As on LUKSO for every
device: the phone is one more key on the account's Key Manager, with the permissions an administrator gives it, and
revoked the same way. The account, its address and its projects do not change; nothing is copied from the computer
to the phone.

## The phone's key

As UP Wallet for Android's phone key (ChainIntegrate/up-wallet-android, `PhoneKeyPlugin.java`, reviewed in Cross_Chain's
`AUDIT.md`), decided 2026-12-17:
- A secp256k1 key made by the app's **native code** (`PhoneKey.kt`, `Secp256k1.java` from up-wallet-android with its
  tests against ethers), stored only encrypted with an AES-256-GCM key of the **Android Keystore** (StrongBox where
  the phone has it, else the TEE; the app knows which). That AES key works only right after the owner's
  fingerprint, face or PIN, **once per use** (a cipher bound to the prompt): every signature asks.
- The private key is decrypted only in native code, to sign, then wiped. **It never reaches the app's page**: the
  page gets the key's address and the signatures of requests the native code builds itself (today the pairing's
  answer, `PhoneKey.pairMessage`, equal to `shared/pair.js`), never a digest to sign. The prompt names what is signed
  ("Link this phone to the account 0x…").
- No recovery phrase, no export, no backup (`allowBackup="false"`, `dataExtractionRules` excluding everything). A new
  fingerprint does not lock the key out; removing the screen lock does (Android invalidates it): it is revoked from
  the extension and a new one made.

## What the app reaches

- The account service only, `https://account.chainintegrate.it` (`BuildConfig.SERVICE`), and there only
  `/api/pair`, `/api/lookup`, `/api/profile/read` (POST) and `/api/health` (GET), from native code (no browser
  origin; the service's origin checks are for browsers). **No RPC node**: ChainIntegrate's node, its address and its
  access key stay on the server; when the app reads the network (the projects' sites) it does so through
  the service's `/api/rpc`, read methods only, as the extension.
- The page is the app's own files (`https://appassets.androidplatform.net/assets/www/`, `WebViewAssetLoader`), with a
  Content-Security-Policy that allows only its own scripts; any other link opens in the phone's browser; the
  "Native" channel answers that origin's main frame only.
- The QR is read by Google's code scanner (Play services): **the app has no camera permission**, it gets only the
  text. A phone without Play services types the phone's code on the computer instead.

## Releases and updates

As the extension's and UP Wallet for Android's (`.github/workflows/android.yml`):
- every push: the native code's tests, lint and a **debug APK** signed with the runner's throwaway key, for tests;
- a release (Actions, "Android app", "Run workflow" on main, or a tag `android-v<versionName>`): a separate job in
  the repository's **`release` environment**, the only one with the **release key** (its secrets
  `ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`; never in the
  repository), builds the signed APK, checks its signature, adds GitHub's build provenance attestation, publishes
  `android-v<version>` with the APK's SHA-256 and the signer's certificate in the notes;
- then, after checking the release's APK, `web/android/<version>/SHA256SUMS` (from the release) and
  `web/android/latest.txt` are committed: the service's `/api/health` names the latest APK and its SHA-256; the app
  compares the version with its own (shown in its footer) and offers "Update", which opens the APK (only a file of
  this repository's releases) in the phone's browser; Android installs it over the old version only if it is signed
  with the same release key. The phone's key and the account stay. The app has no permission to install packages
  (0.1.2 had it, to download and install the update itself: Play Protect then blocked it as harmful, the pattern of
  an unknown app that installs others; removed in 0.1.3, as UP Wallet for Android).
- `versionCode` comes from `versionName` (major × 10000 + minor × 100 + patch), so it always goes up.
- The release key's certificate (SHA-256): `d0cd2540399e5e9924520f7aa7e9ec092cd4055c903a91706b682c658703c4a0`
  (`CN=ChainIntegrate Account, O=ChainIntegrate`), the same in every release.
- The release key is ChainIntegrate's alone: made once; today it is in the release environment's secrets and, for
  signing the Play version, with Google (its own file was not found on 2026-12-21: a safe copy outside GitHub is in
  BACKLOG item 21). Lost everywhere, the APK on the site could get no more updates (Play's still would, signed by
  Google).
- A release is started as the extension's (since 0.6.4): a release made by hand on GitHub with its tag
  `android-v<versionName>` on main and no files; the workflow, started by the tag, builds, signs, checks and attaches
  the APK and the App Bundle (the workflow's token may not create a tag on a commit that changes the workflows).
- **Google Play** (0.1.9): the App Bundle (`chainintegrate-account-<v>.aab`) is uploaded by hand to the Play Console's
  track (internal or closed test, later production). Play App Signing uses the same release key (given to Google with
  its PEPK tool by the "Play signing key" workflow, from the release secrets: the key's own file is not kept elsewhere),
  so Play's updates install over the APK from the site. Installed by Google Play, the app shows no notice of the APK.
  The listing and the declarations: `docs/store/google-play.md`; Google's reviewers use the demo account
  (`https://account.chainintegrate.it/demo.html`, tools/creator/README.md, "The demo account").

## Authorizing the phone

The device that authorizes shows a QR, the phone scans it: nothing to type or copy.

1. On a computer of the account that is an **administrator**, in the extension, "Add a phone": the client gives the
   phone a name ("Phone of Mario") and chooses its role. The extension asks the service for a pairing (`/api/pair`)
   and shows a **QR**: the service's address, the pairing's one-time id, the account's address.
2. The client installs the app and opens it: it makes its key (above) and scans the QR (Google's code scanner). The
   app answers the pairing with its key's address, signed by its key after the fingerprint (the prompt names the
   account).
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
extension shows "Add a phone" to administrators marked "WIP" (the app being prepared, decided 2026-12-17) until the
app can be downloaded.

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

- **New phone, old one at hand and administrator** (planned, not in 0.1.3): the old phone shows the QR ("Add a phone"), the new one scans it,
  the same flow as from the extension. Then the old one is revoked. About a minute, no computer needed.
- **New phone, otherwise**: authorized from the extension, as above.
- **Phone lost, stolen or broken**: revoked from the extension ("Your account's computers", `UPRelay.removeDevice`),
  then the new phone authorized. Anyone finding the old phone cannot sign without the owner's fingerprint, face or PIN.
- Everything else (the account's address, name and picture, the connected sites) is read again from the account and
  the service; nothing to restore.

The extension's own backup file (password-protected) stays as it is, for the computers.

- **From 0.2.0, the recovery file**: not a copy of the phone's key but a second administrator key of the account, made in the
  home's page when the account is created there, encrypted with its owner's password (`shared/keystore.js`, purpose
  `recovery`, as the extension's recovery stick) and saved with Android's file chooser. On a new phone it authorizes the
  new phone's own key and removes the lost devices the owner ticks; then the page forgets it. ChainIntegrate receives
  neither the file nor the password. [docs/mobile-onboarding.md](../docs/mobile-onboarding.md), sections 4 and 11.

## What the app does

- **The account**: address, name, this phone's role, the link to the public profile (0.1.3); next, the account's
  devices (to authorize and revoke them when the phone is an administrator).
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

- A native shell in Kotlin: the phone's key and the fingerprint (BiometricPrompt), the QR (Google's code scanner), the
  in-app browser (WebView limited to the catalog's sites), the signing window (0.1.4).
- The shared JavaScript (`../shared/`, copied by `tools/sync-shared.js` as for the extension and the site) run in a
  separate WebView with no network of its own, called by the shell: one source for the rules on every device.
- The extension's integrity check has a counterpart: the app's signature (Play Store or ChainIntegrate's signing key).

## Distribution (decided 2026-12-16)

An **APK on this repository's releases, linked from account.chainintegrate.it**, as the extension's zip: no store
(Google Play asks an organization account for an app that holds blockchain keys, with the company's name shown).
Signed with ChainIntegrate's own release key, its SHA-256 and signer published, the update offered through
`/api/health` (section "Releases and updates"). Built so that a store can be added later without changes.
Android's "unknown sources" permission for the browser is asked once; the guide explains it.

## The code (first version)

- `app/src/main/java/.../PhoneKey.kt`, `Secp256k1.java`: the phone's key (above).
- `app/src/main/java/.../Bridge.kt`: what every page of the app may ask the native side ("Native" channel, the app's
  origin only): `status`, `post` (the service, three paths), `rpc` (reads: the service's `/api/rpc`, LUKSO's public
  node when the service does not answer), `get`/`set` (the app's private store), `confirm` (a native yes/no),
  `info`, `openUrl`. `Pages.kt`: the app's WebViews (only the app's files), their channel, the system bars.
- `app/src/main/java/.../MainActivity.kt`: the home; also `create`, `signPair`, `scan`, `health`, `openSite`.
- `app/src/main/java/.../SiteActivity.kt`: a project's site in the app. The provider
  (`assets/www/site-provider.js`, as the extension's `provider.js`) is injected at document start into the
  catalog's sites only, with its channel for those origins only; the requests are answered by the engine
  (`assets/www/engine.html`, `engine.js`: `shared/catalog.js`, the extension's rules), an invisible page of the
  app's own origin. Connecting a site asks the owner natively. Signatures and operations: checked against the
  catalog, then the signing window.
- In a project's site (0.1.7): the site's dialogs (`alert`, `confirm`, `prompt`, leaving the page) as the phone's,
  named by the site's host; "choose a file" opens Android's file chooser; downloads go into the phone's Download
  folder: a file the site offers by a link through Android's download manager (with the site's cookies), a file the
  page makes itself (a `blob:` or `data:` link with a download name, such as GasTrace's CSV) sent by the provider to
  the app and saved with MediaStore (no permission; at most 20 MB).
- `app/src/main/java/.../SignerActivity.kt` and `assets/www/signer.html`, `signer.js` (0.1.4): the signing window, as the
  extension's confirmation window (`confirm.js`) and UP Wallet's `SignerActivity`: a screen of its own over the site,
  only the app's page; the request described again from the catalog with the extension's words, checked on the
  network (the registry made by the project, the car is yours, the 10-car limit, a project's administrator-only
  requests read from this phone's permissions on the account), "Confirm", then the fingerprint, face or PIN (the
  prompt names the project and what is confirmed) and the phone's key signs natively (`signDigest`, which only this
  screen may ask). An operation goes through the service's relay (`/api/relay/nonce`, `/api/relay`, allowed for this
  screen only), with a window over the screen while it is written. Cancelling or closing answers the site
  "cancelled".
- The home: an icon per project of `shared/catalog.js` that ChainIntegrate assigned to the account (0.1.6: the
  service's `projects`, set from the invitations page; all when none; the engine refuses the other projects' sites)
  (its logo from its own repository, `assets/www/projects/`, else its initial; CarTrace's opens `/app/`), then "Account" (address, this phone's role, the public profile). A phone revoked from a
  computer says so and goes back to linking.
- The identity verified with the Italian identity card (0.1.10, `CieFile.kt`): on the "Account" page of the accounts it
  was given to, the state read from the network and UP CIE Link's site. The text to sign is saved in Download,
  named by day and time (`DA-FIRMARE-28-12-ore-18-05.txt`); a dialog names it with the steps and opens CieSign
  (`it.ipzs.ciesign`) empty: CieSign cannot sign a file handed over by another app (tried 2026-12-28 with 0.1.10), only
  one chosen in it. The signed `.p7m` shared from CieSign with this app is kept in the private cache at most 15 minutes
  and put in that site's page by itself (0.1.11, `attach-file.js`), or given when it asks for a file. Tried on a phone
  2026-12-28 (0.1.10) up to the Ministry's revocation service, which was down.
- Accounts made, recovered and deleted on the phone (0.2.0): `assets/www/app.js`; the native side only signs the
  creation's message (`signCreate`, the account named in the prompt), saves and reads back a `.json` file, opens one and picks a
  picture with Android's choosers (`saveFile`, `openFile`, `pickImage`: no permission), and opens the signing window for the
  deletion and for a new recovery file's key (`closeAccount`, `addRecovery`: only the home may ask them, never a site). Tests: `test/android-onboarding.js`.
- The account's own changes (0.3.0), on the "Account" page: every device of the account listed (`/api/profile/read`), the
  others revoked by an administrator phone; the profile's picture, name and description (administrator) and this
  phone's name (any phone). Each is asked by the home (`removeDevice`, `setProfile`, `setName`, never by a site), said
  again and confirmed in the signing window, and sent through the relay; the account is then read again, which settles an
  answer lost on the way. The profile takes two fingerprints: one for the service to store it (`/api/profile`), one to
  write it. The home shows the profile's picture; a picture is made smaller until it is under the service's 200 KB. A
  company's account has no "Delete my account": it says who to write to.
- The connected sites (0.1.10): on the "Account" page, the projects' sites this phone connected to the account, each
  disconnectable (`engine.js` then gives it no address and refuses its requests until it is connected again).
- The page `web/telefono/` (2026-12-28): the extension's QR opened with the phone's camera says to use the app, or how
  to get it; the pairing after `#` is dropped from the address, never read nor sent. Its APK link follows
  `web/android/latest.txt` (a unit test checks it): change both after a release.
- Google Play (0.1.9): the release has the App Bundle (`.aab`) signed with the release key; installed by Google
  Play the app's update notice opens its page in the Play Store (0.1.11), never the APK. Listing and signing: `docs/store/google-play.md`.
- The account's card (0.1.8, `shared/card.js`): in the signing window and on the account's page, "@name#abcd", the
  profile's picture (from the service, checked with its hash) and the full address with "Copy", as the extension.
- `app/src/main/assets/www/`: the screens in HTML and JavaScript, with the shared code copied by
  `tools/sync-shared.js`: the QR read (`pair.js`), the pairing answered, the 4-digit code, the account found by
  `/api/lookup`, the version and the update notice.
- Tested: `npm run test:android` (the page in Chromium, the native side simulated); the native code by
  `PhoneKeyTest` and `Secp256k1Test` (JUnit, against ethers) in `.github/workflows/android.yml`.

Not yet: authorizing a
new device from an administrator phone.

## To decide later

1. **The phone as first device**: creating the account from the app with an invitation code, for a client without a
   computer. Second phase: the creation's "device" role is already there (`UPDeploy.DEVICE_PERMS`), but a phone-only
   account needs a second key for safety (as the second administrator asked of computers).
2. **iPhone**: not planned; the same design would hold (Secure Enclave, WKWebView).

## What is ready in this repository

- the roles: `UPRelay.ACCESS_PERMS` / `UPDeploy.DEVICE_PERMS` and the administrator's;
- the device changes: `UPRelay.addDevice`, `updateDevice`, `removeDevice`, checked by the service's relay;
- the account found from its key: `/api/lookup`;
- the pairing in the service (`/api/pair`: open, answer, wait) and "Add a phone" with the QR in the extension (0.6.4,
  marked WIP); the phone's side in `shared/pair.js` (`parse`, `answerMessage`, `code`);
- the catalog and its checks on the network (`shared/catalog.js`), the relay (`/api/relay`).
