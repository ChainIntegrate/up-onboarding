# UP Onboarding

**ChainIntegrate Account: a LUKSO Universal Profile for people and companies new to crypto, with ChainIntegrate as
the operator, and the one access to ChainIntegrate's projects.**

A client who knows nothing about crypto gets an account of their own (a [LUKSO Universal Profile](https://docs.lukso.tech/standards/accounts/introduction))
without buying LYX, installing LUKSO's wallet or joining Telegram, Discord or X. ChainIntegrate sits in the middle,
as LUKSO's relayer does for Universal Everything: it creates the account with an invitation code and pays for every
operation. The account belongs to the client: the keys written in it are theirs, created on their computers, and
ChainIntegrate holds no key and no permission on it.

The same browser extension is then the client's access to ChainIntegrate's projects (GasTrace, CarTrace,
TraceabilityRegistry, Supplier Trust Registry): each request of a project's page is confirmed in the extension's own window, in plain
words, and ChainIntegrate's service sends the operations and pays for them.

**Status (2026-12-22): on LUKSO mainnet; the extension 0.7.0 on the [Chrome Web Store](https://chromewebstore.google.com/detail/djmmccacningahefoaepjgefdojohmbj) (public), the Android
app 0.1.9 in Google Play's closed test (and as an APK on this repository's releases).** An independent technical review of
this project and GasTrace (November 2026, not a formal smart-contract audit): its findings for this repository are
closed in 0.6.0 or decided by the maintainer, as [BACKLOG.md](BACKLOG.md) lists, with what is done and what is next.

## Where

| | |
|---|---|
| The client's page: "Create your ChainIntegrate account" (install the extension) | https://account.chainintegrate.it/ |
| The guide for the client (every step, in Italian and English) | https://account.chainintegrate.it/guida.html |
| The privacy notice (extension and account service) | https://account.chainintegrate.it/privacy.html |
| The terms of service, accepted in the extension before the creation | https://account.chainintegrate.it/termini.html |
| The invitations page (ChainIntegrate only): invitation codes and the message to send the client | https://account.chainintegrate.it/invites.html |
| The operator's page (ChainIntegrate only) | https://account.chainintegrate.it/operator.html |
| The extension on the Chrome Web Store (what "Install" opens) | https://chromewebstore.google.com/detail/djmmccacningahefoaepjgefdojohmbj |
| The Android app on Google Play (testers only, while in test: join with `https://play.google.com/apps/testing/it.chainintegrate.account`) | https://play.google.com/store/apps/details?id=it.chainintegrate.account |
| The demo account's page for Google's reviewers | https://account.chainintegrate.it/demo.html |
| Releases (the extension's zip and store package, the app's APK and App Bundle) | [GitHub releases](https://github.com/ChainIntegrate/up-onboarding/releases), `extension-v<version>`, `android-v<version>` |
| The stores' listings (texts, declarations, images) | [`docs/store/`](docs/store/) |
| How the site and the service are published | [DEPLOY.md](DEPLOY.md), nginx files in [`tools/nginx/`](tools/nginx/) |

## The parts

| Part | What it is | Where |
|---|---|---|
| **Browser extension** "ChainIntegrate Account" | The client's access on a computer: its own key, protected by the computer's lock or a password, with a required backup copy; the account's creation with an invitation code; changes to the profile; the account's computers (add, authorize, revoke); the access to the projects' pages, each request confirmed in its own window | [`extension/`](extension/) |
| **Account service** | Creates the accounts (invitation codes, daily and per-address limits) and sends the operations a key of the account signs (LSP25 relay), paying the gas with its own wallet; reads the network for the extension from ChainIntegrate's node; e-mail alerts, nightly backup | [`tools/creator/`](tools/creator/) |
| **The projects' catalog** | What each project's pages may ask of an account and how to say it in plain words: read by the extension (to describe and allow) and by the service (to relay), one file | [`shared/catalog.js`](shared/catalog.js), [`docs/integration.md`](docs/integration.md) |
| **Web pages** | `index.html`, for the client: the three steps, the extension on the Chrome Web Store, the invitation code from the link. `demo.html`, the demo account for Google's reviewers. `guida.html`, the guide. `invites.html` and `operator.html`, for ChainIntegrate only: invitations, and an account created by hand. `privacy.html`, `termini.html` | [`web/`](web/) |
| **Shared code** | The request and its signature, the key store, the creation call, the relay, the catalog, IPFS: one copy used by the extension, the service and the pages (`npm run sync` copies it) | [`shared/`](shared/) |
| **Android app** | On the phone: its own key (fingerprint, face or PIN), linked to an account with the extension's QR, the projects' sites in the app; the signing window; on Google Play (closed test) and as APKs on this repository's releases (0.1.9) | [`android/`](android/) |

This project is separate from [Cross_Chain](https://github.com/ChainIntegrate/Cross_Chain) and its UP Wallet
(the extension and the Android app), which serve people who already use crypto.

## How it works for the client

1. installs the extension from the Chrome Web Store (the client's page links it; a zip for browsers without the
   store) and protects the access on the computer
   (the computer's lock or a password);
2. downloads the backup copy and loads it back to check it (required before anything else);
3. types the invitation code from ChainIntegrate, the profile's name and, optionally, a description and a picture,
   and accepts the terms of service: the extension signs the request with the computer's key and the service creates the account, paying, in about a
   minute; then a backup copy naming the account is required;
4. uses the account on the projects' sites (`*.chainintegrate.it`): the site finds the extension, and every sign-in,
   signature or operation is confirmed in the extension's window;
5. adds another computer with its own key ("Add this computer to an existing account", authorized from a computer
   that has the account; a second administrator is advised, never required), revokes a lost one, restores from the
   backup copy on a computer that replaces the previous one.

What a creation writes, the same whether the service or the operator's page creates it: one `deployERC1167Proxies`
call to LUKSO's `LSP23LinkedContractsFactory` through `UniversalProfileInitPostDeploymentModule` (the mechanism
LUKSO's own tools use), which writes the profile (an LSP3Profile JSON on ChainIntegrate's IPFS node), LUKSO's LSP1
delegate, the client's keys with their permissions and names, then hands the account to its Key Manager. The
account is read back and checked afterwards.

**Keys and roles.** Each key is an **administrator** (the permissions LUKSO's own extension gives its main key,
`0x7f3f06`: everything, including the keys) or **access**: CALL limited by LSP6 AllowedCalls to the functions of the
projects' catalog, SETDATA limited to its own name, SIGN and EXECUTE_RELAY_CALL. The account itself refuses anything
else from an access key, whoever sends it: no transfer of value or tokens, no other contract, no profile, no keys.
SIGN cannot be limited, so an access key signs for the account (sign-ins to the projects' sites); GasTrace's owner
requests need an administrator's key, checked by the extension and by GasTrace's registries (version 2;
[docs/integration.md](docs/integration.md), section 7). The
creation's "device" role (operator's page, Android) is the same as access.

LUKSO contracts used (same address on LUKSO and LUKSO Testnet; the page and the service check each has code):

| Contract | Address |
|---|---|
| LSP23LinkedContractsFactory | `0x2300000A84D25dF63081feAa37ba6b62C4c89a30` |
| UniversalProfileInitPostDeploymentModule | `0x000000000066093407b6704B89793beFfD0D8F00` |
| UniversalProfileInit v0.14.0 | `0x3024D38EA2434BA6635003Dc1BDC0daB5882ED4F` |
| LSP6KeyManagerInit v0.14.0 | `0x2Fe3AeD98684E7351aD2D408A43cE09a738BF8a4` |
| LSP1UniversalReceiverDelegateUP | `0x7870C5B8BC9572A8001C3f96f7ff59961B23500D` |

**No recovery by ChainIntegrate, by design.** ChainIntegrate never adds a key of its own, so it has no power over
any account, holds nothing that could be stolen from all clients at once, and is not a custodian. What protects
the client is the backup copy (required, and checked when it is made) and a second administrator computer with its
own key (advised by the extension while there is only one).

**Wording.** The client is creating an account to use ChainIntegrate's services, and nothing they see should recall
crypto: an account, a public profile, computers and their codes. No blockchain, crypto, wallet, token, gas, LYX,
LUKSO, Universal Profile, Ethereum or Bitcoin, in either language, nor costs or payments in the confirmation
window: the tests fail if one appears (the client's page, the extension's page, the confirmation windows, every
description of the catalog). The operator's page keeps the technical terms: only ChainIntegrate uses it.

## Pages

Every page is in Italian and English, with a toggle at the top (kept in the browser; `?lang=en` or `?lang=it` in a
link wins), ChainIntegrate's look (light grey, ink, teal and slate blue) and a dark theme on request. Pages
load only their own scripts and ethers 6.13.4 from cdnjs with its integrity hash, and never hold a private key.

| Page | For | What it does |
|---|---|---|
| `web/index.html` | the client | "Create your ChainIntegrate account": the three steps in plain words, the extension's download (its latest version's release, `extension-v<version>`) and how to install it in a folder that is not synced, the questions people ask |
| `web/guida.html` | the client | The guide (screenshots in `web/guide/`, made by `tools/guide-screenshots.js` from the extension itself): installing, the access and the backup copy, the account, the projects' sites and the confirmation window, another computer, restoring, a lost computer, updates, safety; the names of the buttons as the extension shows them |
| `web/privacy.html` | everyone | The privacy notice of the extension and the account service: the controller, the legal bases, what is kept and for how long, third parties, what becomes public |
| `web/termini.html` | everyone | The terms of service, accepted in the extension before the creation (`UPRequest.TERMS`) |
| `web/elimina-account/` | everyone | How to delete the account (the address given to Google Play): from the app or by e-mail, what is deleted and what stays |
| `web/invites.html` | ChainIntegrate | Signs in (a SIWE message, any key the account accepts to sign; with a wallet in the browser, or UP Wallet on a phone through WalletConnect, `lib/wc.js`) with a ChainIntegrate account allowed by the service (`operators`), for 2 hours, makes an invitation (note, expiry) and gives the message to send the client, in Italian or English, with the link `…/#invito=<code>`; lists the codes and revokes an open one; not indexed |
| `web/operator.html` | ChainIntegrate | Creates an account by hand (a request file or filled in), with the operator's own wallet, and checks it; not indexed |

## Tests

```bash
npm install
npx playwright install chromium
npm test
npm run pack:extension   # the extension's zip, in dist/ (reproducible)
```

- `npm run test:unit` (`test/unit/`): the request, the key store and the password rule, the relay (profile, names,
  devices, the access's allowed calls, updates), the catalog (every project's requests, GasTrace version 2 with its
  validity and data key change, sign-in times, refusals, and no crypto term, cost or payment in any description),
  the integrity check's file list, the extension's package against its published SHA256SUMS, the vendored ethers,
  the shared copies.
- `npm run test:e2e` (`test/e2e.js`): a local Hardhat chain with LUKSO's own contracts at their official addresses
  (`test/fixtures/lukso-contracts.json`, bytecode from `@lukso/lsp-smart-contracts@0.14.0` and
  `@lukso/lsp23-contracts@0.15.0`), the operator's page creating and checking an account, the keys' permissions,
  the client's page (no crypto term, the invitation link), the guide (no crypto term, both languages), the privacy
  notice and the terms, the invitations page (sign-in, an invitation and its message, revoke), the operator page's
  IPFS settings, the language toggle and the layout at phone width.
- `npm run test:creator` (`test/creator.js`): the account service on that chain with LUKSO's chain id: creation and
  its limits, the terms kept, a creation stopped after signing finished at the next start, a node on another
  network, the relay (profile, names, the projects' catalog with its on-chain checks, devices authorized, updated
  and revoked, everything the Key Manager refuses, per-account limits), what an access key cannot do on the network
  without the service, profile updates served once, `/api/rpc` and its origin (and the Android app's header), the
  pairing of a phone (`/api/pair`), `/api/health`, the invitations page (SIWE, an administrator key, one browser), the
  alerts, backup and rebuild, withdraw.
- `npm run test:extension` (`test/extension.js`): the extension in Chromium: setup with a password and with the
  computer's lock (a virtual authenticator with PRF), backup and restore, creation, changes, the account's
  computers (authorize, revoke, update, changes since last time, the second administrator), joining an account,
  the terms, integrity (an incomplete list is not "ok"), the projects' pages (EIP-6963, connect, sign-in,
  operations, GasTrace's typed data and its administrator-only rule, a request left behind, a node on another
  network, the origin the service requires, refusals), adding a phone (the QR, the 4-digit code), the window while a
  change is written, and no crypto term on any screen or confirmation window.
- `npm run test:android` (`test/android-app.js`): the Android app's pages in Chromium, the native side simulated:
  the phone's key (made natively), linking by the QR, the home and the account, a revoked phone, the update notice,
  the engine of a project's site (readings, connecting, the catalog's refusals), its provider (announced at once) and
  the signing window (a sign-in, an operation through the relay, the administrator-only and 10-car refusals, cancelling).
  The native code (`PhoneKeyTest`, `Secp256k1Test`, against ethers), lint and the APK: `.github/workflows/android.yml`.

**Dependencies** (audit A17 / Q-02, checked 2026-11-15 with `npm audit`). What runs on the server, the account
service (`tools/creator`: ethers 6.17.0, nodemailer), has no known advisory; CI installs it as the server does. The
pages and the extension load ethers 6.13.4 (its integrity hash pinned; the root `devDependencies` keep that version
to check it). The advisories left are all in the test tooling (Hardhat 2 and what it brings: a local chain for the
tests, never deployed nor packaged), which only Hardhat 3, a rewrite of the test setup, removes.

**Where the tests run** (audit A22): Linux (Ubuntu, as on GitHub Actions) with Node 22, `zip` (for the package)
and Chromium from Playwright; `test:creator` starts a Hardhat node through `npx` and uses the fixed local ports
8545 and 8788–8795 (`test:e2e`: 8766, and its own Hardhat node on 8545), so two runs cannot share a machine at once. Windows is not supported for the tests: use WSL or a
Linux container. The account service's own dependencies (`tools/creator`) are installed as on the server.

All run on GitHub Actions at every push (`.github/workflows/test.yml`); a release runs them again
(`.github/workflows/extension-release.yml`).

## License

The code is released under the MIT License, see [LICENSE](LICENSE). Third-party material included in the
repository and its licenses: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Trademarks

"ChainIntegrate" and its logo are ChainIntegrate's and are **not** licensed under the MIT License.
You may use the code, but a copy or a modified version must not present itself as ChainIntegrate or as
ChainIntegrate's service, and must not use its name or logo except to say, truthfully, that it is based on this
project.

Not an official LUKSO product. LUKSO, Universal Profile and Universal Everything are names of their respective
owners, used only to describe what this software works with.
