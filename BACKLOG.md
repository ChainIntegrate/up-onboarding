# Backlog and release history

Changes to the extension are collected and made together, then released as one new version: a released version
never changes (its SHA256SUMS are published), so every change needs a new version. Changes to the pages and to the
account service that come with them go in the same batch. Item numbers are kept from the first list, so commits
and conversations that cite them stay readable.

## Open

12. **The projects' pages offer ChainIntegrate Account** (2026-11-12; in each project's own repository). The
    extension announces itself with EIP-6963 on the projects' sites. GasTrace's admin page already finds it;
    TraceabilityRegistry and Supplier Trust still look only for `window.lukso` and WalletConnect: each page adds an
    EIP-6963 listener and offers "ChainIntegrate Account" next to the others, nothing else changes (same messages,
    same calls). Supplier Trust's sign-in message names the domain given by its backend: it must be the page's
    own host, or the extension refuses it (`other_site`); the projects' sign-in messages must be issued when they
    are signed (`Issued At` within 15 minutes, 0.6.0).
15. **Live tests on LUKSO still to make** (with the released extension, Argonia's demo account
    `0xC335aFd1d95fA790DE419e9BCe482d9B8BC1D773`):
    - GasTrace version 2: connect, then the owner's requests on a registry made by the factory V2
      `0xd60146C03f288fCeEEdB90731f162fF57F7ebdd2` (with 0.6.1);
    - a second computer with its own key: join, authorize as access (allowed calls, 0.6.0) and as administrator,
      "Update", revoke;
    - TraceabilityRegistry and Supplier Trust sign-ins and operations, after item 12.
16. **The Android app** ([android/](android/)): the same flows as the extension on the phone, its key in the
    Android Keystore. The creation's "device" role is ready for it (item 10); it joins an existing account as a
    second computer does (0.5.0). Design agreed 2026-12-14 in [android/README.md](android/README.md): authorized from
    the extension showing a QR the phone scans (access by default, administrator by choice), no backup of the app (a new phone is authorized again).
    **Done, 0.1.3 (2026-12-17)**: the phone's key in native code, linking with the QR, the home with the projects'
    sites in the app (connecting, readings), signed releases and the update from the app; the app in the privacy notice
    (2026-12-17). **0.1.4**: the signing window (sign-ins, signatures, operations through the relay). **0.1.9**: on
    Google Play (item 21). **0.1.10** (2026-12-28): the
    connected sites listed in the app, each disconnectable; with it the page `/telefono`. **Next**: authorizing a new phone from an
    administrator phone; the release environment's protection rules on GitHub (deployment refs: `main` and tags
    `android-v*`; a required reviewer).
18. **The Chrome Web Store**: **done**, 0.7.0 published (public) on 2026-12-21 with the same ID; the review of
    2026-11-20's X-04 is closed by it. What remains (moving the clients' folder copies): item 21.
19. **The review of 2026-11-20** (verification of GasTrace version 2 and extension 0.6.1, `e0f6fbe`): no High or
    Medium issue; R-01 (X-01 / A01) fixed by version 2, R-07 closed. To fix here, each with the maintainer's consent:
    - **N-01** (Low): the owner's `RecordDocument` is described with one fixed sentence, whatever it does (one
      signature can create cylinders and rewrite several). As for `SetData`: the page sends the payload at the
      request's top level, the window recomputes `hashPayload`, refuses a mismatch and states the counts (cylinders
      corrected, new cylinders, documents); owner documents it cannot describe are refused. Needs GasTrace's page.
    - **R-03** (Low): `dataValues` still optional for `SetData` (and the new data key): without them the window
      warns "content not verifiable" and lets the owner confirm. Make them required once GasTrace's page always
      sends them (it does since 0.5.1).
    - **R-02** (Low): README and `docs/integration.md` say an access key reaches "no other contract": its allowed
      calls are the catalog's functions on any address for the contracts made by a project's factory. Say it as it is.
    - **R-05** (Low): the `/api/rpc` origin check is described as a restriction; it is checked from a header that
      only browsers set honestly. Say it as it is in the README.
    - **R-08** (Info): no postal or PEC address in the privacy notice: left out by the maintainer's decision
      (2026-11-20).
    - **U-09**: mitigated (a second administrator advised) and accepted; an optional recovery: the recovery stick (0.6.7, decided 2026-12-20); was a decision for
      before real clients.
    For GasTrace's conversation (its repository): N-02 (identifiers after a data key change), N-03 (handover alerts
    across relayer restarts), N-04 and N-05 (information), R-04, R-06, A07, R02, A10, P-01 (compliance kit).
    The second report of the same day (Codex, F01…F21) covers the same ground; its numbers for this repository:
    F01 = N-01 (rated High there, Low in the first report: the maintainer does not share the High rating, see
    below), F02 = R-03, F15 = R-02, F19 = R-05; and three more:
    - **F14** (Low): profile updates without `at` (0.5.x) are still served once, without a time limit; retire them
      now that 0.6.x is the released version; a failed pin after the fingerprint is used needs a new confirmation.
    - **F12, F20** (part): the privacy notice's sentence on the integrity check reads stronger than its "unknown"
      state (offline, or an incomplete list, the extension still works): say it as it is.
    - **F21** (operational): the privacy notice's promises (IPFS unpin on request, 30-day logs, backup restore) to be
      checked on the server by the maintainer; no code.
    F01's rating (maintainer's view, 2026-11-20): it needs a compromised or faulty admin page plus a real
    administrator confirmation; such a page already holds the data password (X-03), and every change stays in the
    register's history and can be corrected. The fix is the same small one as N-01.
20. **The first external tester's suggestions** (from 2026-12-20; noted only, each to be decided and made with the
    maintainer's consent):
    - **T-01** (guide, install page): the install steps name a folder (`%LOCALAPPDATA%\ChainIntegrate` on Windows,
      `Library / Application Support / ChainIntegrate` on a Mac), but where it ends up depends on how the computer is
      set up. Give no path we cannot be sure of; keep only the rule (a folder that stays and is not synced with
      OneDrive, iCloud or Dropbox). The same text is in `web/guida.js` (sections in Italian and English),
      `web/account.js` (`installHow`, both languages) and `extension/README.md`.
      **Done 2026-12-21** (pages only, no new extension version): the rule kept, with "a folder made for it, not
      the Desktop or Documents, which are often synced"; no path.

21. **Google Play and the Chrome Web Store, what remains** (2026-12-21). Done: the extension 0.7.0 on the Chrome Web
    Store (public; ID `djmmcc…` kept); the app 0.1.9 in Google Play's internal test and, from 2026-12-22, closed test
    (Alpha, 178 countries: the 14 days start with 12 testers who joined through
    `https://play.google.com/apps/testing/it.chainintegrate.account`), Play App Signing with the release
    key (exported by the "Play signing key" workflow: the key's own file was not found, the release secrets hold it);
    the internal test's version installed over the APK from the site (checked by the maintainer: "Update", the phone
    stayed linked). To do, each with the maintainer's consent:
    - **Access for Google's reviewers**: made 2026-12-21 (`web/demo.html`, `/api/pair` op `demo`, `creator.js demo-key`,
      config `demo`; tools/creator/README.md, "The demo account"): a fresh pairing QR for a demo account, the phone
      confirmed by the service with that account's own administrator key on the server (access only, at most 10
      phones, removed after 30 days, a daily limit of operations, off when not configured). To set up on the server
      (the demo account, its key, the configuration), then the "Dettagli di accesso" declaration with the page's URL.
    - The closed test with 12 testers for 14 days, then production; "Pubblico di destinazione" (18+) after the access.
    - A safe copy of the release key (it now exists only in the GitHub secrets and with Google): e.g. a workflow
      encrypting it with a password the maintainer chooses.
    - Releases sent to the stores by the workflows (Google Play's API with a service account, the Chrome Web Store's
      API), the maintainer only approving the deploy.
    - R8 (code shrinking) for the app, tested with BouncyCastle and the WebView channel.
    - The Chrome Web Store approved and published 0.7.0 (public, 2026-12-21; ID `djmmcc…` kept). The guide (sections 2,
      11, 12) and the install page point to the store; section 11 tells a folder install how to move (remove, install
      from the store, restore from the backup copy; or join from another administrator, or the recovery stick); the
      zip stays linked for browsers without the store. To do: the move tried with the demo account before telling the
      clients; the privacy notice updated 2026-12-22 (approved by the maintainer: the stores as
      third parties, the testers' list, the QR scanner's diagnostics, files only chosen by the user, Play's updates);
      its date for the extension (`UPRequest.TERMS`) with the next extension version.

22. **Onboarding from the phone** (2026-12-22): creating an account entirely in the Android app, for clients with
    only a phone (CarTrace's private owners first, then the services to come). Design proposed in
    [docs/mobile-onboarding.md](docs/mobile-onboarding.md): the recovery file (the recovery stick's format) required,
    the phone an administrator, Google Play's account deletion, the phone authorizing a computer, App Links for the
    invitation, invitations for many clients. Decided 2026-12-22 (its section 10): the recovery file required, the
    phone an administrator, account deletion as proposed, Android only, the stages in that order; invitations for many
    clients: the direction is the project's own service asking (option A), to be defined later; for now invitations
    stay made one by one by the maintainer. **The app 0.2.0** (released 2026-12-28): creation, recovery on a
    new phone and deletion (the maintainer's choice: the three together), see the release history; tried by the
    maintainer on a real tablet the same day: creation, recovery, a new recovery file, deletion, and a computer
    added with the phone's recovery file through the extension's "Do you have the recovery stick?" (guide,
    section 16).
    **The app 0.3.0** (asked by the maintainer 2026-12-28, written 2026-12-30; all but the last sentence): the profile (picture, name, description) and this
    device's name changed from the app, as the extension does; the account's authorized devices listed on the
    account's page (name, role, "this device"; `/api/profile/read` already gives them), proposed with "Revoke".
    Also: the profile's picture on the home; the picture always reduced under the card's 200 KB (`CARD_MAX`), a
    transparent PNG too (today shown as the placeholder; the extension as well); in the extension, the computer's
    name asked when it is added with a recovery file (today "Senza nome"). Then: a computer authorized from the phone without the recovery
    file, the invitation's App Link.

23. **Housekeeping and checks** (2026-12-26, before the chats are merged into one project):
    - The empty releases `android-v0.1.0` and `android-v0.1.1` (their workflow failed, no files) and their tags: to
      delete on GitHub by the maintainer (Releases → the release → Delete; then the tag under Tags).
    - Two old branches, to delete on GitHub by the maintainer (this session's GitHub access may not delete branches):
      `claude/account-check` here (nothing beyond `main`) and `claude/crypto-onboarding-profile-kv6vgb` in
      ChainIntegrate/Cross_Chain (two commits adding then removing `up-create.html`, no pull request).
    - Microsoft Edge Add-ons: not published. Edge installs from the Chrome Web Store (tried by the maintainer
      2026-12-22, guide section 2). Publish there only if clients need it: Edge's store gives the extension another
      ID, so the service's `rpcOrigins` must list it first.
    - The demo account's access for Google's reviewers (item 21) to try with a phone not linked to any account
      (demo.html, the QR, about a minute), and the server's journal (`journalctl -u up-onboarding-creator | grep demo:`)
      read to see whether a reviewer used it: neither done yet.

## Decisions after 0.6.2

- **The invitations page: any key the operator's account accepts to sign** (maintainer's decision, 2026-12-14, as
  CarTrace's backend with `ADMIN_SIGNER_ADDRESS=any`): the Key Manager decides (SIGN, ERC-1271); a key no longer fit
  is revoked on the account. UP Wallet's keys (not administrators) can then sign in.
  **Security, the maintainer's assessment: no decrease.** The main control is unchanged: the signature must be the
  operator account's, i.e. accepted by the Key Manager of that Universal Profile, which only does so for a key it
  authorized to sign; and the account must be listed in `operators`. Which keys may act for the account is the
  account owner's decision on the account itself (grant or revoke SIGN), not a second list kept by the service:
  that is the point of a Universal Profile. The rest of U-02 stays (the SIWE message bound to the site, 2-hour
  sessions for one browser, an e-mail at each sign-in naming the key that signed, the daily limit of codes).
  The administrator-key requirement added for audit U-02 is removed. No extension change: the service and the page
  only.

24. **The identity verified with the identity card, in the app** (UP CIE Link; decided by the maintainer on
    2026-12-27, for people's accounts only, never a company's). Written: extension 0.7.2, app 0.1.10, the service.
    Before releasing it:
    - on a real phone: CieSign opened with the text to sign (tried by hand on 2026-12-27: it takes a shared .txt and
      opens on the signature), its signed file shared back with the app, the file chooser, the return to the site when Android had closed the app;
    - the privacy notice is written (2026-12-27; its date to be brought to the release's); Google Play's data safety to
      be declared (docs/store/google-play.md); the terms cover adults too: a lawyer's reading before opening to many people (consumers);
    - the order: the service first (it refuses the operation for accounts that have "all" the projects), then the app;
      the extension only follows, it does not serve that site;
    - the maintainer decided on 2026-12-27 to release the app 0.1.10 now, in Google Play's closed test too.
    Later: the same from the extension, with other signing programs; the card read by the app itself (NFC).

## The service, after the app 0.2.0

- New and changed profiles stayed "anonymous" on Universal Everything from 2026-12-23: the IPFS node did not announce
  a new file at once, so LUKSO's gateway answered 404 when its indexer asked (tried on the server 2026-12-28: found
  within seconds of `routing/provide`). The service now announces the files itself before the gateway is asked and the
  account written. An account left "anonymous" is read again when its owner presses "Update the profile".

- A company's account is not deleted by one administrator alone (maintainer's decision, 2026-12-29): marked on the
  invitations page, the relay refuses `closeAccount`. It stops the app and the extension, which only use the relay; the
  account's own rules on the network do not change. The extension (0.7.2) says whom to ask instead of the button
  (`company` in `/api/profile/read`); the app too from 0.3.0.
- `web/operator.html`, the first versions' creation by hand, removed (maintainer's request, 2026-12-29), with the
  scripts only it used (`web/lib/shared/`, `networks.js`, `backup-check.js`, `deploy-check.js`) and its nginx location:
  the pages no longer load ethers from cdnjs. The permissions' tests stay in `test/e2e.js`.

## Next extension version

### 0.7.3 (not released)

- The catalog knows La mia Birra20Venti, whose site the extension does not serve; the privacy notice's new date
  (`UPRequest.TERMS`). Nothing changes for who uses the extension: to be released with the next real change.

## Release history

### Android app 0.3.0 (released 2026-12-30)

- The account's devices listed on the "Account" page, the others revoked from an administrator phone.
- The profile's picture, name and description, and this phone's name, changed in the app.
- The profile's picture on the home; pictures always under the service's 200 KB.
- A company's account: whom to ask for its deletion, instead of the button.
- La mia Birra20Venti, the reserved area of a brewery's own site: only for the accounts it is given to (none until the
  site is online), sign-in only.

### 0.7.2 (released 2026-12-29; on the Chrome Web Store since 2026-12-30)

- The catalog knows UP CIE Link, whose site the extension does not serve.
- "Delete my account" on an administrator's computer, as in the app: the account's name typed, a confirmation, the
  key unlocked. A company's account: whom to ask.
- The account deleted, or this computer revoked, from another device: the page says so, with a button to take the
  access off this computer; nothing is removed by itself.
- A picture over the service's 200 KB (a logo with transparency) is made smaller until it fits: before, the windows
  and the app did not show it.
- A computer added with the recovery stick or file is given a name.

### Android app 0.2.0 (released 2026-12-28)

Accounts with the phone only (item 22), with the service's changes. In Google Play's closed test the same day; not tried
on a real device yet when announced:
- an account created on the phone with an invitation: the phone and a recovery key as administrators, the recovery file
  (the recovery stick's format) required, saved by its owner and read back; never sent to ChainIntegrate;
- the account recovered on a new phone from that file, the lost devices removed; a lost file replaced from the phone;
- an eye in every password box, as in the extension and on the site;
- the account deleted from the app (`UPRelay.closeAccount`), the service's data and the profile's files with it; the page
  `/elimina-account/`; `creator.js forget` for a request by e-mail;
- `UPRequest.TERMS` 2026-12-29 (privacy notice and terms: the above).
- APK SHA-256 `54a7196152d5166ef6243dff0fa8f952dcbc586e39c7278d310746cfa31fcb0d`, signer `d0cd2540…c4a0`.

### Android app 0.1.11 (released 2026-12-28)

From the maintainer's try of 0.1.10 on a phone, which went through up to the Ministry's revocation service (down):
- CieSign cannot sign a file handed over by another app: the app now saves the text to sign, named by day and time
  (CieSign lists the older files first; earlier downloads are not touched, the maintainer's choice), shows the steps and
  opens CieSign empty; the signed file shared back is attached to the page by itself.
- Installed from Google Play, the update notice shows too and opens the app's page in the Play Store (as GasTrace's
  app). So a version is announced (`web/android/latest.txt`) only once Google Play serves it.
- APK SHA-256 `bba5abf524fd795733e904a9d93e612e6f251fd08b11a8709568f069f7745c35`, signer `d0cd2540…c4a0`.

### Android app 0.1.10 (released 2026-12-28)

- The identity verified with the identity card (item 24), for the accounts it is given to by name.
- The connected sites on the "Account" page, each disconnectable. On the site, `/telefono`: the extension's QR opened
  with the phone's camera instead of the app.
- APK SHA-256 `d4f12c5d5c327c078e5cb1cef0cae329782b6dfa9676a3822ec136ea2fa792d4`, signer `d0cd2540…c4a0`.

### 0.7.1 (released 2026-12-23; on the Chrome Web Store after its review)

After the presentation to a client, 2026-12-23:
- One backup copy only: the access is saved as soon as it is protected, and the backup copy is required right after
  the account exists (its creation, or this computer authorized), naming the account; the copy 0.7.0 asked for before
  the creation is gone (a key alone opens nothing, and the copy after was required anyway). The backup panel shows
  only once there is an account.
- Every password field has an eye that shows its characters (`SiteUI.passwordToggles`, `web/lib/ui.js`), the
  confirmation window's too; a new password's rule is checked while it is typed (✅ or what is missing).
- The account's creation shows the window over the page ("Creating your account…"), as the other writes.
- File fields with a button in the page's language ("Choose an image", "Choose the file"; `SiteUI.fileButtons`), not
  the browser's "Choose File".
- "Your account": the ways back in named (the backup copy, another administrator computer, the recovery stick).
- `UPRequest.TERMS` 2026-12-22 (the privacy notice of that day: the Chrome Web Store and Google Play as third
  parties), so the extension says it changed.
- The guide's sections 3 and 4 in the new order (the access, then the account and its backup copy), section 7 too;
  its screenshots made again.

### 0.7.0 (released 2026-12-21; on the Chrome Web Store, public, the same day)

The Chrome Web Store (item 18), decided 2026-12-21.
- `tools/pack-extension.js` makes `chainintegrate-account-store.zip` too: the same files at the zip's root and the
  manifest without `key` (the store refuses it); its SHA-256 in SHA256SUMS; attached to the release. On the first
  upload `key.pem` is added at its root by hand, so the store keeps the ID `djmmcc…` the service knows.
- Installed from the store (Chrome says `installType` "normal", and the store adds `update_url` to the manifest),
  the extension does not make its own file check (Chrome verifies the files and disables a changed copy; the store's
  manifest would differ from the published one) and shows no update notice (Chrome updates it).
- The listing: `docs/store/chrome-web-store.md` (texts in Italian and English, privacy practices, permissions),
  images from the guide's screenshots (`tools/store-images.js`, `docs/store/chrome/`); the guide's screenshots made
  again with the account's card.
- The guide and the install page point to the store (2026-12-22); the move from a folder install in the guide's
  section 11.

### Android app 0.1.9 (released 2026-12-21): Google Play

- The release has the App Bundle too (`chainintegrate-account-<v>.aab`, `bundleRelease`), signed with the release key
  (Play's upload key; Play App Signing with the same key through PEPK, so Play's updates install over the APK from
  the site); the workflow checks the bundle's certificate is the APK's; both in SHA256SUMS.
- Installed by Google Play (`getInstallSourceInfo`: `com.android.vending`), the app shows no notice of the APK: the
  Play Store updates it (Play's policy allows no other way).
- Targets Android 16 (API 36, Google Play's requirement since 2026-08-31); Android Gradle Plugin 8.9.1.
- The listing: `docs/store/google-play.md` (texts, declarations, data safety, signing), images in `docs/store/play/`.

### 0.6.9 and Android app 0.1.8 (released 2026-12-21)

- The account's card (`shared/card.js`), as LUKSO and CarTrace show an account: in the confirmation window (and the
  app's signing window) "@name#abcd" with the profile's picture, small and round (a neutral placeholder without one),
  and the full address in small type with "Copy"; also on the account's page of the extension and of the app. Name
  and picture from the account's LSP3Profile read by the service (`/api/profile/read` with `card: true`), the
  picture from ChainIntegrate's IPFS node checked with its hash and sent as data (no picture loaded from another
  site: the extension no longer uses LUKSO's gateway after a restore); kept on the device and read again in the
  background, never waited for. The name as text only, at most 24 characters. Without the service: the kept card,
  or the name this device knows and "#abcd" with the address.
- The privacy notice (point 7, approved by the maintainer 2026-12-21): the profile's name and picture through the
  service and ChainIntegrate's IPFS node, no other site; `UPRequest.TERMS` 2026-12-21, so the extension says it
  changed.

### Android app 0.1.7 (released 2026-12-20)

The projects' sites in the app behave as in a browser: their dialogs (alert, confirm, prompt) as the phone's; "choose a
file" with Android's file chooser; downloads into Download (a link's file through the download manager, a file the
page makes itself, such as GasTrace's CSV, through the provider and MediaStore). Before, none of the three worked in
the app.

### 0.6.8 (released 2026-12-20)

The recovery stick written by the extension itself (asked 2026-12-20): "Create the recovery stick" opens the system's
window to choose the USB stick (the File System Access API: the browser sees no device by itself), writes the key
(`ChainIntegrate-recupero-<profile>-<date>.json`) and a `LEGGIMI.txt`, reads it back and opens it with the recovery
password; only then the account changes (a failure removes the file and changes nothing). Checking and restoring
choose the stick the same way and find the newest key on it; a file chosen by hand remains for when the stick does
not show. 0.6.7 downloaded the file for the client to copy.

### 0.6.7 (released 2026-12-20)

The recovery stick (asked 2026-12-20: a physical object to restore the account, a plain USB stick to keep the cost low;
decides U-09's open recovery, with no key held by ChainIntegrate):
- from an administrator computer, "Recovery stick" creates a recovery key of its own, adds it to the account as an
  administrator named "Chiavetta di recupero" (`UPRelay.addDevice` over the relay), seals it with a recovery password
  (the password rule) and downloads its file (`shared/keystore.js` `backupFile`, `purpose: "recovery"`) for the USB
  stick; the key is wiped from the computer, which keeps only its address;
- "Check the recovery stick": the file opens and is a key of the account; a reminder after 6 months without a check;
- on a new computer ("Add this computer to an existing account"), "Do you have the recovery stick?": the stick's key
  authorizes this computer's own key as administrator, then is wiped: it never becomes a computer's access (restoring
  a backup copy refuses its file); the lost computers are then revoked from the account's computers;
- the guide's section 15 and its screenshot.

### 0.6.6 and Android app 0.1.6 (released 2026-12-18)

The projects each account sees, chosen by ChainIntegrate (asked 2026-12-18):
- the service keeps them (`projects.json`: account → catalog ids; an account not in it, every account made before,
  has all); an invitation names them (the invitations page's boxes, `creator.js invite --projects`) and the account
  created gets them; the invitations page's new section "Accounts and projects" changes them at any time;
- the Android app shows only those icons (`/api/profile/read` → `projects`) and its engine refuses the others' sites;
  the relay refuses a project's operation for an account without it (`project_not_assigned`); a project's server reads
  them from `/api/account/check`.
- Extension 0.6.6: "Add a phone" without "WIP", with the link to the Android app's latest APK (from `/api/health`).
- The extension's download links name the version's release (`releases/download/extension-v<version>/…`):
  `releases/latest` had become the Android app's release, so "Install" and the update notice pointed at it.
- Extension zip SHA-256 `d3e73421fb066e37f69b7e851fa601d060fe7b6c04a8f7d436b56f13350b0fa8`; APK SHA-256
  `fcd038533c24f282bd8d6a9d31a1519bac63d3b2ad1c9696e2b807e32d75e19a`, signer `d0cd2540…c4a0`.

### 0.6.5 (released 2026-12-17)

- While a change is written into the account (the extension's page: the profile, this computer's name, the devices;
  the confirmation window: a project's operation), a window over the page says so ("Recording the change into your
  account… Do not close this window") and the page cannot be used meanwhile; leaving it asks first (asked
  2026-12-17).
- The third-party notices name the projects' logos in the Android app.
- The privacy notice covers the Android app (its section 8); the terms date (UPRequest.TERMS) is 2026-12-17, so the
  extension says the terms and privacy notice were updated.

### Android app 0.1.5 (released 2026-12-18)

CarTrace's icon opens its app for private owners (`/app/`; the site's root is ChainIntegrate's operator page).

### Android app 0.1.4 (released 2026-12-17)

The signing window (SignerActivity, signer.html): a project's sign-in, signature or operation described with the
extension's words, checked on the network (registry, the car is yours, the 10-car limit, administrator-only requests),
confirmed with the fingerprint, face or PIN, signed by the phone's key natively; operations through the relay with a
window while written. The native side lets only readings reach a node. APK SHA-256
`e0aa07a95d67e9094d551a48873e8cc1fd594e40d37aced62582e6e420cb1e79`, signer `d0cd2540…c4a0`.

### Android app 0.1.3 (released 2026-12-17)

No permission to install packages (0.1.2 had it for its own update, and Play Protect blocked it as harmful): "Update"
opens the release's APK in the browser. The engine of a project's site loads (0.1.2 replaced the WebView client that
serves the app's files: a site's requests had no answer); a request never left waiting; the square mark as the
app's logo. APK SHA-256 `a08c2b1af3bf97d6914c5c293a53a686b18c672935fd8429ec2e3686fae82f78`, signer `d0cd2540…c4a0`.

### Android app 0.1.2 (released 2026-12-17)

The first signed release of ChainIntegrate Account for Android (android/README.md): the phone's key in native code
(a fingerprint, face or PIN per signature), linking to an account with the extension's QR, the home with the
projects' icons and their sites in the app (connecting, readings; signatures and operations: next, the signing
window), its own updates (announced by /api/health, downloaded and checked by the app). APK SHA-256
`2d67cb21a40892ff0b23370299c4d2c891af9776e8e0ed22e4a61b72baaa4943`, signer `d0cd2540…c4a0`. 0.1.0 and 0.1.1 stopped
at the release job's signature check (fixed), with no APK.

### 0.6.4 (released 2026-12-17)

Adding a phone with a QR, ready for the Android app (android/README.md, asked 2026-12-15):
- the service's `/api/pair` (open, answer, wait): a mailbox for 5 minutes, in memory only; the phone answers with its
  key's address signed by that key, once; the extension collects it with its own token;
- the extension's "Add a phone": name and role, a QR (`https://account.chainintegrate.it/telefono#pair=…&account=…`,
  QR Code Generator 1.4.4, MIT, in `extension/vendor/`), then the same confirmation as for a computer with the 4-digit
  code to compare (`UPPair.code`) and a box "the phone shows the same code"; the authorization is `addDevice`;
- shown to administrators, marked "WIP" until the app can be downloaded (decided 2026-12-17: the clients may see it).
  Still to write with the app: the page `/telefono` for a phone without the app.
- the extension's version in the page's footer;
- released by hand-made release + workflow: the workflow's token may not create a tag on a commit that changes the
  workflows (403); the release workflows now complete a release made by hand with no files on the commit built.

### 0.6.3 (released 2026-12-14)

CarTrace's free logbook: 10 cars (asked from CarTrace's conversation, 2026-12-14; no change to the contracts).
- `mint` and `acceptTransfer` on the vehicles' register: allowed when `balanceOf(account) < 10`; otherwise only when
  the account owns an active register of CarTrace's factory `0x0680Cb113E7A11513E60fA970081bEC95D33C5E7`
  (`registryCount()`, `registries(0, n)`, each register's `owner()`; for the account's, `isActive(register)` on the
  factory). The same calculation as CarTrace's backend (`api/lib/chain.js`, `registersOf`). The registers' owners are
  kept 5 minutes (an owner changes only after a 3-day handover); `isActive` is read each time.
- The catalog's need `kind: "carLimit"`; `UPCatalog.checkNeeds` gives the reason of a refusal (`car_limit`,
  `car_not_yours`, `car_not_offered`, else `not_a_project_contract`). The window says it ("Hai raggiunto il limite di 10
  auto del libretto gratuito." / "You reached the free logbook's limit of 10 cars."); the service's relay answers 400
  `not_allowed` with that reason, so the check holds also for a client that skips the window.
- Service: needs pull + restart on the VPS.

### 0.6.2 (released 2026-12-14)

CarTrace in the catalog (asked from CarTrace's conversation, 2026-12-14; contracts in `ChainIntegrate/MyCarBookService`,
`contracts/service/`):
- its site `cartrace.chainintegrate.it`; the sign-in "Sign in to CarTrace." from any computer of the account, valid up
  to 7 days from its `Issued At` (the check now counts the 7 days from `Issued At`, so a server a little ahead of the
  computer's clock is fine; the window shows the day when it lasts more than a day);
- the vehicles' register `0x7dEba0721335F97c25A48ad86bB4717B1E2c8Bd4` through the account service's relay: `mint`,
  `updateRecord`, `logEntry`, `cancelTransferOffer`, and, from an administrator's computer only, `offerTransfer`,
  `acceptTransfer` (left out of an access key's allowed calls: existing access computers show "Update"); checked on
  the network: the car is the account's, the offer is to the account; an offer's recipient neither nobody nor the
  account nor the register;
- the businesses' registers (factory `0x0680Cb113E7A11513E60fA970081bEC95D33C5E7`, domain `MyCarBookServiceRegistry`
  `1`): `RecordService`, `ShareRecordKey`, `IssueVehicle`, `SetOperator`, `TransferOwnership`,
  `CancelOwnershipTransfer`, `AcceptOwnership`, `CancelNonces`, for the register's owner from an administrator's
  computer; active register for `RecordService` and `IssueVehicle`, a dealer's or manufacturer's for `IssueVehicle`.
  `SetData` waits for the businesses' data keys.
- The catalog's engine: a function may be an administrator's only, check its arguments, and ask for on-chain values
  about the account (`verifyNeeds`: `equals` an address, `oneOf` numbers); `UPCatalog.call` and `UPRelay.check` take
  the account. Tests: `test/unit/cartrace.test.js`, and CarTrace's page in `test/extension.js`.

### 0.6.1 (released 2026-11-20)

GasTrace version 2 (asked from the GasTrace conversation, 2026-11-20): the factory V2
`0xd60146C03f288fCeEEdB90731f162fF57F7ebdd2`, domain version `2`; every request with `validFrom` and `deadline`
(`validFrom` at most 10 minutes ahead, at most 7 days long); `TransferOwnership` described as a start completed after
3 days and cancellable, `CancelOwnershipTransfer`, `AcceptOwnership` for this account only, `RecordDocument` (the
owner's own corrections) and `CancelNonces` (its own requests); `SetData` with a new data key (both wraps,
`GCRKeyEpoch`, `GCRKeyRing`, together, once set up). Version 1's requests are no longer served. The registry now
checks the administrator too (`isAdministrator`): audit A01 / X-01 closed for GasTrace. GasTrace's
`scripts/admin-demo.js` passes with this catalog (11 requests checked).

### 0.6.0 (released 2026-11-16)

Left from 0.5.x, done here: this computer's name read from the account at each opening; the restore screen says
restoring is for a computer that replaces the previous one; the password field inside the computers' confirmations;
the welcome text's step 3 (the invitation code); the guide in the extension's footer. The guide's screenshots made
again, and the guide says "Update" exists.

The access role (audit A01 / X-01, D-07; maintainer's decisions 2026-11-15):
- **CALL with AllowedCalls instead of SUPER_CALL** (`UPRelay.ACCESS_PERMS` = `UPDeploy.DEVICE_PERMS` = `0x640800`):
  an access key may call only the catalog's functions (`UPCatalog.allowedCalls`), enforced by the account itself,
  also without the service; no transfer of value or tokens, no ownership handed over. `test/creator.js` checks on
  LUKSO's own contracts what an access key cannot do when it sends the call itself.
- **"Update"** in "Your account's computers": an access whose allowed calls are not the catalog's of today (a project's
  new operation) or an access of 0.5.x is listed as such, and an administrator brings it up to date
  (`UPRelay.updateDevice`, the service checking it). Revocations clear the allowed calls; 0.5.x's are still accepted.
- **GasTrace from an administrator's computer only**: SIGN cannot be limited, and GasTrace accepts any signature its
  owner account accepts; the confirmation window reads this computer's permissions and refuses GasTrace's requests
  from an access. GasTrace stays as it is for the demo (its demo account has administrator keys only); if adopted,
  its next factory checks the signer's role on its side (decision in GasTrace's conversation, 2026-11-15).
- The role described as it is (extension, guide, README, docs/integration.md, the operator's page); the operator's
  page no longer sends LYX to the client's keys.

The audit's Medium findings (maintainer's consent 2026-11-15, all together):
- **U-01, A13**: limits per account (operations, profiles stored), a gas cap per operation; a profile stored only for
  an administrator key, each signed update once, within an hour.
- **U-02**: the invitations page signs in with SIWE, an administrator key of the operator's account, 2-hour sessions
  for one browser, an e-mail at each sign-in.
- **U-10**: "ChainIntegrate will never ask you to authorize a computer"; one more confirmation for an administrator;
  the computers added or revoked since the last opening, until "Seen". No e-mail (maintainer's choice).
- **A14, U-05**: passwords as GasTrace's (20 characters, or 14 mixed; no repetitions or sequences). The backup keeps
  naming its account: the key's address is in clear anyway.
- **A18**: the creation's transaction journaled before it is sent, finished at the next start.
- **A15**: the node's chain id asked to the node (service: at the start and every 10 minutes, stopping on another
  network; alert.js; the extension before using a node).
- **A17, Q-02**: the service on ethers 6.17.0, no advisory left; the rest is test tooling (Hardhat 2), triaged.
- **P-02, A20, I-04, X-03**: the privacy notice completed (controller Simone Cavalletti as ChainIntegrate, legal
  bases, retention, third parties, what the code guarantees, IP kept at most two minutes); DEPLOY.md keeps the
  journal 30 days.
- **U-12**: said in the privacy notice and the terms: that an account was made through ChainIntegrate is public;
  neutral names for discretion (maintainer: a minor issue, said clearly).
- **U-13**: the terms of service (`web/termini.html`, approved by the maintainer 2026-11-15, as the privacy notice),
  accepted in the extension before the creation (`UPRequest.TERMS` sent and kept with the account); the extension
  says when they change.

The audit's Low findings (maintainer's consent 2026-11-15):
- **U-14, A19**: the integrity check is "ok" only with every code file listed once; else "unknown".
- **U-07**: a request left behind (no window, or older than 15 minutes) no longer blocks its site; two at once are
  taken in turn.
- **U-06**: sign-in messages issued within 15 minutes, no later start, an expiry at most 7 days away (the projects'
  messages do not all carry one).
- **U-03**: `/api/rpc` only for the extension's origin, 60 a minute per address.
- **U-04**: the operator page never stores the IPFS authorization (page removed since).
- **U-08**: an invitation named by its id in the journal; today's relay count in memory; a key's likely account
  read first. Backups stay on the server, unencrypted, by the maintainer's decision (2026-11-12).
- **U-11**: after the check, move the backup copy off the computer; a reminder after six months.
- **Q-03, D-04**: a release runs every suite. **D-01, D-02, D-03, D-05**: the documents fixed; `?lang=` in a link
  wins, the toggle's choice then kept. **A22**: where the tests run, written in the README.
- **I-02**: nothing set on the pages' window. **I-03**: the guide says the offline check is skipped.
- **U-09** (High): one administrator only: the extension advises a second administrator computer, never required,
  "Later" for 30 days; no recovery by ChainIntegrate (maintainer's decision). **I-06**: support stays on Telegram,
  with the e-mail next to it on the pages and in the extension.
- Not changed, by the maintainer's decision: **X-04** (side-loaded extension, until clients are many: item 18) and
  **X-05** (one server, while the volume is small).

### 0.5.1 (released 2026-11-14)

GasTrace's data requests (audit A02 / G-04, asked from the GasTrace conversation, 2026-11-14):
- `SetData`: each data key classified (the data password's and the recovery code's wraps, the company's settings,
  a customer or refill centre, the collection's public description); any other key refused. The request's values
  (top-level `dataValues`, sent by GasTrace's page) are checked against the signed `dataValuesHash`; without them
  the request is accepted with a highlighted "content not verifiable" warning (transition, to be made required).
  The window reads the registry's current values (`UPCatalog.readCurrent`, then `typedData` with `ctx.current`) to
  tell a first setup from a change: both wraps only the first time, never deleted; customers added, changed or
  removed. Fixed line: the values are encrypted, the window shows the kind of change.
- Handing the registry over in red; GasTrace's own note under its requests ("With this confirmation you authorize
  this change of the registry; GasTrace's service records it") instead of "your account does not change"; the
  validity shown; requests valid for more than 7 days refused (G-07 / U-06).

### Pages, after 0.5.0 (no new extension version)

- **The guide** (`web/guida.html`, asked by the maintainer 2026-11-13): every step for the client in Italian and
  English, with the extension's button names; linked from the client's page and from the invitation message. The
  extension's footer will link it in its next version. Its screenshots (`web/guide/<lang>/`, 11 per language) are
  made from the extension itself with example data by `node tools/guide-screenshots.js`: run it again after any
  change to the extension's screens, and check the guide's text still matches.

### 0.5.0 (released 2026-11-13)

- **Invitation links** (pages and service): `creator.js invite` also prints the link to send the client,
  `https://account.chainintegrate.it/#invito=<code>`; the client's page shows the code with "Copy". The code is
  after "#", which the browser never sends to the server, so it is in no server log.
- **The invitations page** (`web/invites.html`, item 19, asked by the maintainer 2026-11-13): ChainIntegrate signs
  in once with an account listed in the service's `operators` (a signature, ERC-1271 for an account; a session of 8
  hours), makes an invitation (note, expiry) and gets the message to send the client in Italian or English (link
  and code, no crypto term), lists the codes and revokes an open one; at most `maxInvitesPerDay` a day, each action
  in the journal with its operator. Part of the security review (item 17).
- **A computer per key** (items 8 and 10). On a new computer, "Add this computer to an existing account": its own
  key, protected and backed up as a new access, its code shown in groups of 4. On a computer that has the account
  (an administrator), "Your account's computers": the list (name, role, this computer), "Authorize another
  computer" (its code, a name, administrator or access) and "Revoke" for the others, each confirmed on the page and
  sent over the relay, the service paying (`UPRelay.addDevice`, `removeDevice`: the service checks the account's
  current list of keys on the network and rebuilds the payload byte for byte). The new computer finds the account
  by itself (`/api/lookup` reads the keys on the network: authorized keys are found, revoked ones are not), then
  the backup copy naming it is required.
- **Roles** (maintainer's decision, 2026-11-13): administrator as at the creation; access = SIGN,
  EXECUTE_RELAY_CALL, SUPER_CALL (the relay allows only the catalog's calls) and SETDATA of its own name only: no
  transfer of value, no profile, no keys. The creation's "device" role (operator page, Android) is the same as
  access (`UPDeploy.DEVICE_PERMS` = `UPRelay.ACCESS_PERMS`). Devices made before keep their old permissions and can
  be revoked.
- **The confirmation window's words** (item 14): what the operation does, never costs, payments or what is written,
  in both languages; tests check every description of the catalog and the confirmation windows for crypto terms,
  costs and payments.

### 0.4.3 (released 2026-11-13)

GasTrace (gas-cylinder-registry) is served (item 13): its site `gastrace.chainintegrate.it` and its factory
`0xA128e7162fa8Dc779bf31EF569F06B53a499A50e` on LUKSO are in the catalog; the owner's four EIP-712 requests
(`SetOperator`, `SetData`, `TransferOwnership`, `AcceptOwnership`) are signed in the confirmation window, for
registries made by that factory only. Its admin page was checked against the catalog in its own repository
(`scripts/admin-demo.js`, 6 requests of 6 accepted).

### 0.4.2 (released 2026-11-13)

Found in the live test on LUKSO:
- after a restore the extension knew only the key and the account: it now reads the profile's name, description
  and picture and this computer's name from the account (`/api/profile/read`);
- Universal Everything kept "anonymous-profile" after a creation or a change: its indexer fetches the new profile
  from LUKSO's gateway as soon as the account changes and does not retry, and a file just added to ChainIntegrate's
  node is not found there yet. The service now asks that gateway for the new profile and picture (`warmGateways`)
  before the value is written on the account (server side: works with every version).

Also in the service: a full `withdraw` leaves nothing in the gas wallet (a fixed gas price).

### 0.4.1 (released 2026-11-12)

The relay no longer depends on the computer's clock (the Key Manager refused with `RelayCallBeforeStartTime`, the
laptop's clock being ahead of the latest block): the key signs a validity from 0 until ten minutes after the
network's time, which the service gives with the nonce; the service waits, up to a minute and a half, for the
network to reach a validity that starts later (0.4.0 extensions), and says by name why the Key Manager refused.
The update notice downloads the latest zip directly.

### 0.4.0 (released 2026-11-12)

- The relay (item 8): the profile and the computer's name changed from the extension, the gas paid by the service
  (LSP25 `executeRelayCall`).
- The backup copy names the account (item 11): after the creation a new copy naming the account is required; a
  restore finds the account from the file, the service confirming it.
- The projects' catalog (`shared/catalog.js`), the page provider (EIP-6963) and the confirmation window
  (`docs/integration.md`).
- The network read from ChainIntegrate's node through the service (`/api/rpc`), LUKSO's public node as the
  fallback.
- The privacy notice linked from the extension (item 9).

Service, at the same time: a nightly backup of its data, an alert when it is missing, `creator.js rebuild` (the
list of accounts rebuilt from the network).

### 0.3.1 (released 2026-11-12)

Checked on LUKSO Testnet before the release (`chaintest-tre`):
1. removing the access asks for a confirmation that names the account, "Cancel" focused;
2. the profile name: lowercase letters, digits and hyphens, 3 to 32 characters, no hyphen at the start or the end
   (`UPRequest.NAME_RE`), checked by the extension, the service and the operator's page: a name with capitals and
   underscores left the profile anonymous on Universal Everything;
3. the picture chosen again is sent (the file field is cleared after each creation);
4. PNG or JPEG, never WebP (PNG when the picture has transparent pixels);
7. the computer's name in the creation form, written into the account.

Notes from that test: Universal Everything shows a new profile only after its indexer has read it; see 0.4.2 for
the cause of the profiles that stayed anonymous.

### 0.2.0 (released 2026-11-12)

The access, the required backup copy, the restore, and the creation of the account with an invitation code.
