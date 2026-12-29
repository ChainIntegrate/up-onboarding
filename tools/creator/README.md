# The account service

ChainIntegrate in LUKSO's place, as LUKSO's relayer does for Universal Everything: it creates a client's account when
their extension asks, with an invitation code, and sends the operations one of the account's keys signs, paying the
gas with its own wallet. It also reads the network for the extension from ChainIntegrate's node. Node.js, one file
(`creator.js`), ethers 6.17.0 as its only dependency (nodemailer for the alerts), behind nginx at `/api/`
(127.0.0.1:8811). At the start and every 10 minutes it asks the node its chain id and stops if it is not the
configuration's (audit A15); at the start it also finishes a creation stopped after its transaction was signed. The service's wallet and
ChainIntegrate have **no key and no permission** on the accounts: they belong to the clients' keys only.

## Endpoints

| | |
|---|---|
| `GET /api/health` | `{ ok, network, extension: { version, download }, android: { version, download, sha256 } \| null }`: the network, the latest released extension and Android app (`web/android/latest.txt` and `web/android/<version>/SHA256SUMS`, null before the first release) |
| `POST /api/pair { op, … }` | adding a phone with a QR (`shared/pair.js`, [android/README.md](../../android/README.md)): `open { account }` (an account of this service) → `{ id, token, expires }`; `answer { id, address, signature }` (the phone, signing `UPPair.answerMessage` with its key; once) → `{ account }`; `wait { id, token }` → `{ state: "waiting" }` or `{ state: "answered", address }`. Valid 5 minutes, at most 3 open per account; in memory only, nothing written or logged; 10 opens/answers and 60 waits per minute per address. `demo {}` (with `demo` configured, else 404 `demo_off`; 6 a minute per address, 20 open at once) → `{ id, token, account, link }` for the demo account: the phone that answers it is authorized by the service (see "The demo account"), and `wait` answers `{ state: "waiting" | "linking" | "linked" | "failed" }` |
| `POST /api/create` | a new account (below) |
| `POST /api/lookup { address }` | the account a key controls today, among the accounts this service created, read on the network (a key authorized later is found, a revoked one is not); 10 per minute per address |
| `POST /api/account/check { address }` | for a project's server only (`Authorization: Bearer <key>`, one key per server in `projectKeysFile`, compared in constant time): `{ account, network }`, whether this service created that account (the account's address, not a key's), and for one of its accounts `projects`, the projects ChainIntegrate assigned to it (null: all), for a project's server to refuse an account that does not have it. CarTrace's `/api/` serves ChainIntegrate Accounts only through it. Without a valid key 401; with no keys configured 404; nothing logged |
| `POST /api/relay/nonce { account, signer }` | the account's Key Manager, the signer's LSP25 nonce, the chain id, the network's time |
| `POST /api/relay { account, nonce, validity, payload, signature }` | an operation on the account, signed by one of its keys, sent and paid by the service (below) A project's operation for an account that does not have that project (`projects.json`, set from the invitations page) is refused (403, `project_not_assigned`). |
| `POST /api/profile { update, signature }` | a new profile stored on IPFS, asked by an administrator key of the account (each signed update served once, within an hour of its `at`), keeping the current picture when none is given; the extension then writes its value with the relay |
| `POST /api/profile/read { account, card: true, have }` | the account's card for the confirmation windows and account pages (`shared/card.js`): `{ readable, name, picture, pictureData }`, the LSP3Profile read on the network and checked with its VerifiableURI's hash, the picture from the service's IPFS node checked with its `keccak256(bytes)` hash (the entry nearest 128 px, at most 200 KB, PNG/JPEG/WebP/GIF by its first bytes) as a `data:` URL; `same: true` without the bytes when `have` is still the picture; a limit of its own (30 a minute per address), not the relay's |
| `POST /api/profile/read { account, signer }` | the profile's name, description and picture, the signer's name and role, the account's computers (with `update: true` for an access to bring up to date) and its list of keys (after a restore, and for "Your account's computers"); `projects`, the projects ChainIntegrate assigned to the account (null: all), the Android app's icons |
| `POST /api/admin/challenge { address }`, `/api/admin/session { nonce, signature }`, `/api/admin/invites { token, action, … }` | the invitations page (`web/invites.html`), for the keys in `operators` only: a sign-in message for the address in the EIP-4361 (SIWE) format, bound to the site, signed once (personal_sign; an account checked with ERC-1271: any key its Key Manager accepts to sign), a session of 2 hours in memory, for that browser only (IP and user agent); each sign-in in `admin.jsonl` and e-mailed by `alert.js check`; then `create { note, days }` (the code and its link, answered once), `list`, `revoke { id }`; at most `maxInvitesPerDay` codes a day from the page; each action in the journal with its operator Actions: `list` (the codes, the accounts made with their projects, the catalog's projects), `create` (`note`, `days`, `projects`: the catalog ids the account will see, or null for all), `revoke`, `projects` (`account`, `projects` or null: the projects an account sees and may use through the relay; `company`, true or false: a company's account, which the relay does not delete) |
| `POST /api/rpc` | reading the network for the extension and the Android app (only reading methods, one call per request, logs over at most 100,000 blocks and one address, `rpcPerIpPerMinute`, only with the extension's Origin (`rpcOrigins`) or, with no Origin, the app's header `x-chainintegrate-client: android`, nothing logged): the node's URL carries an access key, which public code cannot hold. Neither the origin nor the header is a secret (an extension or an APK is public): the reading-only list and the limits protect the node |

**Creation** (`/api/create { invite, request, signature }`):

1. **Limits**: requests per IP address per minute (`perIpPerMinute`), accounts per day in total (`maxPerDay`).
2. **The invitation code**: known, open, not expired. Codes are stored as SHA-256 hashes only.
3. **The request** (`shared/request.js`): cleaned and checked (the profile name's rule, PNG or JPEG); the network
   must be the service's; at most `maxControllers` keys, at least one administrator; the date of the terms of
   service the client accepted (`terms`, kept with the account; optional for 0.5.x).
4. **The signature**: `personal_sign` of `UPRequest.signingMessage(request)` by one of the request's administrator
   keys: an account is created only for keys their owner holds.
5. **Creation**, one at a time: the picture and the profile to ChainIntegrate's IPFS node (`shared/ipfs.js`, Kubo's
   `/api/v0/add`, pinned), announced to the IPFS network (`/api/v0/routing/provide`: on its own the node announces
   a new file much later), then asked from LUKSO's gateway (`warmGateways`) so Universal Everything's indexer finds
   them at once; the LSP23 call of `shared/deploy.js` with a random salt, sent by the gas wallet, refused while the
   wallet would fall under `minBalance`; the account read back (owner, Key Manager, keys, permissions, profile).
6. **The code** becomes `used`, with the account's address. The transaction is signed and written in the code's
   journal (account address, hash, bytes) **before** it is sent: a stop or an unknown answer after that never opens
   the code again for a second account. At the next start the service finishes it (sends the same bytes again if
   the network does not know them; once mined, lists the account and uses the code; audit A18). If something fails
   after the transaction was sent, the code stays in `review` with the transaction (`invites`).

**Relay** (`/api/relay`, LSP25 `executeRelayCall`, `shared/relay.js`). Allowed, whoever signs:
- the profile (an IPFS VerifiableURI) and the signer's own name;
- a call in the projects' catalog (`shared/catalog.js`: `execute(CALL, target, 0, data)`), with its on-chain checks
  (e.g. "a registry made by the project's factory", "a car this account owns");
- a computer authorized or revoked (`UPRelay.addDevice`, `removeDevice`): checked against the account's current
  list of keys on the network and rebuilt byte for byte (an access with its allowed calls, the catalog's on the
  service's network; a revocation as 0.5.x built it, without clearing the allowed calls, is still accepted); a key
  cannot revoke itself, LUKSO's delegate cannot be removed;
- an access brought up to date (`UPRelay.updateDevice`: its permissions and allowed calls as the catalog's of today):
  only for a key of the account with an access role (0.5.x's included) that is not up to date already;
- the account deleted (`UPRelay.closeAccount`: every key and the profile cleared): only by one of its administrators, built
  from the current list of keys, never for an operator's account or the demo one, nor for a company's (`companies.json`, marked on the
  invitations page or with `invite --company`: 403, `company_account`; ChainIntegrate takes the mark off when the
  company asks). Then the service forgets the account
  (`created.jsonl`, `projects.json`, its code's note, its address in `relay.jsonl`) and unpins its profile's files, earlier versions
  included, unless another account uses them; `deletions.json` keeps what is still to do, tried again every hour and
  at each start (an alert after 24 hours). The nightly copies expire in 30 days.

Then: the account is one this service created; the request is valid for at most an hour (the key signs a validity
until ten minutes after the network's time; a validity that starts after the latest block is waited for, up to a
minute and a half); a simulation, so whatever the Key Manager refuses (a stranger's key, an access key changing the
profile or the keys, a used nonce) costs nothing and is answered with its reason by name (`NotAuthorised`,
`NoPermissionsSet`, `InvalidRelayNonce`, ...); at most `maxRelayGas` per operation; `maxRelayPerAccountPerDay` per
account (operations and profiles stored, reserved at once), `maxRelayPerDay` for the whole service (200, with an
alert e-mail when reached) and `relayPerIpPerMinute` (20). Each operation sent is logged in `relay.jsonl` (account,
signer, operation, transaction, outcome); a refusal is logged in the journal (account and key, never a profile's
or an invitation's note).

## Commands

```bash
node creator.js invite --note "Rossi Srl"   # a new code, printed once, and the link to send the client:
                                            #   https://account.chainintegrate.it/#invito=<code> (siteUrl)
node creator.js invite --days 7             # one that expires sooner (default: inviteDays, 30)
node creator.js invites                     # id, state, dates, account, note
node creator.js revoke <code or id>         # an open code that may no longer be used
node creator.js status                      # network, gas wallet, balance, accounts and operations today
node creator.js inspect <account>           # the profile: its value on the network, the JSON and the picture on the
                                            #   IPFS node and public gateways, LUKSO's index (Universal Everything)
node creator.js withdraw 0x… [amount]       # the gas wallet's LYX to an address of yours (all of it: nothing left)
node creator.js backup                      # a dated copy of the data folder (every night by the timer)
node creator.js rebuild [--dry-run]         # the list of created accounts rebuilt from the network (deleted ones left out)
node creator.js forget <account> --yes      # a deletion asked by e-mail: the service's data and the profile's files; the
                                            #   account's keys stay (only the owner can remove them), so a later rebuild
                                            #   would list it again: check who asks before, and repeat it after a rebuild
```

The gas wallet's key stays on the server (`gasKeyFile`): the service is the only one that uses it, and `withdraw`
takes the LYX back without it leaving the server. Never use that address for anything else.

With `CREATOR_CONFIG=/etc/up-onboarding/config.json` (the service's) and as the service's user, so the files keep
their owner: `sudo -u up-onboarding CREATOR_CONFIG=/etc/up-onboarding/config.json node creator.js invite`.

## Alerts

`alert.js`, by e-mail through the same mailbox as Cross_Chain's relayer monitor (`smtp.env.example`):

- `failed <unit>`: systemd gave up restarting the service (5 restarts in 10 minutes; `OnFailure=` starts
  `up-onboarding-alert@.service`);
- `check`, every 10 minutes (`up-onboarding-creator-check.timer`): the service answers at `/api/health`, the gas
  wallet holds more than `minBalance` + 0.1, no code is in `review` (or `creating` for more than 15 minutes), the
  relay's daily cap is not reached, the nightly backup is there (at most 26 hours old), the node answers the
  configuration's chain id. An e-mail when a problem appears, every 6 hours while it lasts, and when it is solved;
  and one listing the sign-ins to the invitations page since the last check (`admin.jsonl`);
- `test`: a test e-mail.

## Configuration

`config.example.json`; paths relative to the configuration file.

| Key | |
|---|---|
| `network`, `chainId` | `lukso` (42) or `lukso-testnet` (4201) |
| `maxRelayPerAccountPerDay`, `maxPinsPerAccountPerDay`, `maxRelayGas` | per account: operations relayed a day (default 40), profiles stored on IPFS a day (default 10); the gas one relayed operation may cost at most (default 2,000,000). The global `maxRelayPerDay` still holds (audit U-01, A13) |
| `rpcFile` or `rpc` | the network's node. `rpcFile`: a file (one line, mode 640, group `up-onboarding`) with the URL of ChainIntegrate's node, `https://rpc.chainintegrate.it/rpc/<key>`, with an access key for this service only; its URL is never logged or sent in alerts. `rpc`: a plain URL (LUKSO's public node, tests) |
| `rpcPerIpPerMinute` | `/api/rpc`, the extension's reading of the network through this service (only reading methods, one call per request; logs over at most 100,000 blocks and one address): per-address limit (60). `rpcOrigins`: the origins answered (default the extension's, `chrome-extension://djmmccacningahefoaepjgefdojohmbj`; audit U-03) |
| `gasKeyFile` | the gas wallet's private key, one line, mode 600: a wallet used only for this, with little LYX |
| `ipfsApi` | the IPFS node's write API, `http://<node>:5001`: the same value as `IPFS_API_URL` in the other ChainIntegrate backends on this server (traceability-registry, supplier-trust-registry). The node's firewall accepts only allowed servers; no secret in the address |
| `ipfsAuthFile` | optional: an `Authorization` header value, one line, mode 600, when the node's API is behind a proxy that asks for one |
| `dataDir` | the codes (`invites.json`), the created accounts (`created.jsonl`: the relay serves only these), the relay's log (`relay.jsonl`), the profile updates served (`profile-updates.txt`, their hashes), the invitations page's sign-ins (`admin.jsonl`) |
| `maxPerDay`, `perIpPerMinute`, `maxControllers`, `inviteDays` | 20, 1, 5, 30 |
| `minBalance` | the gas wallet's floor, in LYX (0.05) |
| `maxRelayPerDay`, `relayPerIpPerMinute` | the relay's daily cap for the whole service and its per-address limit (200, 20) |
| `confirmSeconds` | how long to wait for the transaction (180) |
| `siteUrl` | the client's page, for the invitation links (`https://account.chainintegrate.it/`) |
| `operators`, `maxInvitesPerDay` | the addresses (ChainIntegrate's accounts or keys) that may use the invitations page, and how many codes it may make a day (none: the page is off; 20) |
| `warmGateways` | public IPFS gateways asked for a new profile and picture before the value is written on the account, so LUKSO's indexer (Universal Everything) finds them at once (`["https://api.universalprofile.cloud/ipfs/"]`) |
| `backupDir`, `backupKeep` | where `creator.js backup` keeps its dated copies of the data folder, and how many (`/var/backups/up-onboarding`, 30) |
| `demo` | optional, the demo account for Google's reviewers: `{ "account": "0x…", "keyFile": "/var/lib/up-onboarding/demo-key", "maxPhones": 10, "days": 30, "opsPerDay": 30 }`. `web/demo.html` shows a pairing QR for it (`/api/pair`, op `demo`); the phone that answers is authorized by the service itself with the demo account's own administrator key (`keyFile`, made by `creator.js demo-key --out <file>`, mode 600; that key is an administrator of the demo account only), as an access, never an administrator; at most `maxPhones` (the oldest removed), each removed after `days`; `opsPerDay` operations a day on that account. Absent: the page answers "not available" |
| `explorerApi` | LUKSO's explorer (Blockscout API v2), read only by `creator.js rebuild` (the mainnet or testnet explorer by `network`) |

A creation costs about 0.01 LYX with the profile on IPFS. Installation: [../../DEPLOY.md](../../DEPLOY.md).
Tests: `npm run test:creator` (a local chain with LUKSO's contracts, the IPFS API answered locally).

## The demo account (Google's reviewers)

Google Play's reviewers must reach every part of the app without contacting us; the app links to an account with a
QR shown by the extension. The demo account is a client's account like any other (made with an invitation, projects:
one with test data), holding nothing of value; `https://account.chainintegrate.it/demo.html` shows a pairing QR for
it, and the service confirms the phone itself. To set it up:

1. Make the demo account: an invitation (one project), created in an extension of its own (a separate Chrome
   profile), with its backup copy kept like a client's.
2. On the server, the demo account's administrator key for the service, written in the data folder (kept by the
   nightly backup, readable by the service only):
   `sudo -u up-onboarding CREATOR_CONFIG=/etc/up-onboarding/config.json node creator.js demo-key --out /var/lib/up-onboarding/demo-key`
   prints its address.
3. In the demo account's extension, "Add a computer": that address as the code, role **administrator**, name
   "Service (demo)".
4. In the configuration, `"demo": { "account": "<the demo account's address>", "keyFile": "/var/lib/up-onboarding/demo-key" }`,
   then `sudo systemctl restart up-onboarding-creator`. Removing `demo` (and restarting) switches the page off.
5. nginx: the site file's `location = /demo.html` lets that page call the service (`connect-src 'self'`, as the
   invitations page; the client's pages connect to nothing). Copy the site file again and reload nginx (DEPLOY.md, 6).

## Backup and recovery

`dataDir` holds the codes (`invites.json`), the created accounts (`created.jsonl`: the relay serves only these), the
projects assigned to accounts (`projects.json`: account → catalog ids; an account not in it has all), the relay's log
and the files above. Every night `up-onboarding-backup.timer` runs `creator.js backup`: a dated `.tar.gz` in `backupDir`,
readable by the service only, the latest 30 kept; `alert.js check` sends an e-mail when the latest is older than 26
hours. To restore one: stop the service, `sudo tar -xzf <copy> -C /var/lib/up-onboarding`, start it.

Without any copy, `creator.js rebuild` rebuilds `created.jsonl` from the network: LUKSO's explorer lists the gas
wallet's transactions, each creation is read back (the account, its Key Manager, its keys) and checked on the network
(the account owned by its Key Manager), and the accounts missing from the list are added (`--dry-run`: only listed).
The accounts themselves never depend on these files: they live on the network and in the clients' extensions.
