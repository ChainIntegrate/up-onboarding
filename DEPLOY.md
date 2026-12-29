# Publishing account.chainintegrate.it

The client's page (`https://account.chainintegrate.it/`), the guide, the privacy notice, the terms of service, the
invitations page and the operator's page (`/operator.html`) are static files: the `web/` folder of this repository, served by nginx, with the published
SHA256SUMS of each extension version (`/extension/<version>/SHA256SUMS`). The account service (`/api/`,
`tools/creator`: creation, relay, reading the network for the extension) runs next to them, from the same clone.

## Once

1. **DNS**: an `A` record (and `AAAA` if the server has IPv6) for `account.chainintegrate.it` pointing to the
   server, the same as `crosschain-lukso.chainintegrate.it`.
2. **The files**, as the web server's user can read them:

   ```bash
   sudo git clone https://github.com/ChainIntegrate/up-onboarding /var/www/up-onboarding
   ```

3. **The certificate**, before the site: nginx refuses an `ssl` server without its certificate, so first
   only the port 80 block, which serves certbot's check from the web root:

   ```bash
   sudo sed -n '/^server {/,/^}/p;/^}/q' /var/www/up-onboarding/tools/nginx/account.chainintegrate.it.conf | sudo tee /etc/nginx/sites-available/account.chainintegrate.it
   sudo ln -sf /etc/nginx/sites-available/account.chainintegrate.it /etc/nginx/sites-enabled/
   sudo nginx -t && sudo systemctl reload nginx
   sudo certbot certonly --webroot -w /var/www/up-onboarding/web -d account.chainintegrate.it
   ```

4. **The site**: the headers snippet and the whole site file, both from `tools/nginx/`:

   ```bash
   sudo cp /var/www/up-onboarding/tools/nginx/account-security-headers.conf /etc/nginx/snippets/
   sudo cp /var/www/up-onboarding/tools/nginx/account.chainintegrate.it.conf /etc/nginx/sites-available/account.chainintegrate.it
   sudo nginx -t && sudo systemctl reload nginx
   ```

   The certificate renews by itself (certbot's timer) through the same port 80 path; after a renewal nginx
   needs a reload: `sudo certbot renew --dry-run` checks it, and a deploy hook
   (`--deploy-hook "systemctl reload nginx"`) can be added to the renewal.

## The account service (once)

The service (`tools/creator`) runs from the same clone, as its own system user, on this machine only
(127.0.0.1:8811; 8787 and 8788 are Cross_Chain's relayer and sponsor service on the same server); nginx passes `/api/` to it. It needs Node.js 20 or later (`node -v`).

1. **User, folders, dependencies**:

   ```bash
   sudo useradd --system --home /var/lib/up-onboarding --shell /usr/sbin/nologin up-onboarding
   sudo install -d -m 700 -o up-onboarding -g up-onboarding /var/lib/up-onboarding
   sudo install -d -m 750 -o root -g up-onboarding /etc/up-onboarding
   cd /var/www/up-onboarding/tools/creator && sudo npm ci --omit=dev
   ```

2. **The gas wallet**: a new key, used only by the service, created on the server and never copied elsewhere:

   ```bash
   sudo sh -c 'cd /var/www/up-onboarding/tools/creator && node -e "console.log(require(\"ethers\").Wallet.createRandom().privateKey)" > /etc/up-onboarding/gas-key'
   sudo chown up-onboarding:up-onboarding /etc/up-onboarding/gas-key && sudo chmod 600 /etc/up-onboarding/gas-key
   ```

3. **The IPFS node**: the service adds and pins the images and profiles on ChainIntegrate's own node (Kubo), on
   another server, as traceability-registry and supplier-trust-registry do: its write API (`http://<node>:5001`)
   accepts only the servers its firewall allows, and this server already is one. In the configuration,
   `ipfsApi` takes the same value as `IPFS_API_URL` in those backends' `.env`:

   ```bash
   sudo grep -rh --include=.env "^IPFS_API_URL=" /var/www /opt /home 2>/dev/null | sort -u
   ```

4. **The configuration**: LUKSO (`"network": "lukso"`, `"chainId": 42`) with ChainIntegrate's node: an access key
   for this service only (made in the node's own conversation), its URL in a file that only the service reads. The
   extension reads the network through the service (`/api/rpc`), so the key never leaves the server; it follows the
   service's network by itself.

   ```bash
   sudo install -m 640 -o root -g up-onboarding /dev/null /etc/up-onboarding/rpc-url
   sudo nano /etc/up-onboarding/rpc-url
   ```

   (one line: `https://rpc.chainintegrate.it/rpc/<key>`; `"rpcFile": "/etc/up-onboarding/rpc-url"` in the
   configuration).

   ```bash
   sudo cp /var/www/up-onboarding/tools/creator/config.example.json /etc/up-onboarding/config.json
   sudo nano /etc/up-onboarding/config.json
   sudo chown root:up-onboarding /etc/up-onboarding/config.json && sudo chmod 640 /etc/up-onboarding/config.json
   ```

   **Projects' servers** (optional): a server that must serve ChainIntegrate Accounts only (CarTrace's `/api/`)
   asks `/api/account/check` with its own key. One line per server, `<name> <key>`, the key at least 32 characters
   (`openssl rand -hex 32`); the same key goes in that server's own configuration;
   `"projectKeysFile": "/etc/up-onboarding/project-keys"` in the configuration, then restart the service.

   ```bash
   sudo install -m 640 -o root -g up-onboarding /dev/null /etc/up-onboarding/project-keys
   echo "cartrace $(openssl rand -hex 32)" | sudo tee -a /etc/up-onboarding/project-keys
   ```

5. **systemd**:

   ```bash
   sudo cp /var/www/up-onboarding/tools/creator/up-onboarding-creator.service /etc/systemd/system/
   sudo systemctl daemon-reload && sudo systemctl enable --now up-onboarding-creator
   sudo journalctl -u up-onboarding-creator -n 5
   ```

   The log names the gas wallet's address: send it a few LYX (a creation costs about 0.01 LYX, an operation less).

   **E-mail alerts** (the same mailbox as Cross_Chain's relayer monitor): an e-mail when systemd gives up
   restarting the service, and, every 10 minutes, when the service does not answer, the gas wallet is low or a
   code is stuck in "review"; again every 6 hours while it lasts, and when it is solved.

   ```bash
   sudo install -m 600 -o up-onboarding -g up-onboarding /etc/crosschain-relayer/smtp.env /etc/up-onboarding/smtp.env
   sudo nano /etc/up-onboarding/smtp.env        # NOTIFICATION_EMAIL: where the alerts go
   cd /var/www/up-onboarding/tools/creator
   sudo cp up-onboarding-alert@.service up-onboarding-creator-check.service up-onboarding-creator-check.timer /etc/systemd/system/
   sudo systemctl daemon-reload && sudo systemctl enable --now up-onboarding-creator-check.timer
   sudo systemd-run --wait --pipe -p User=up-onboarding -p EnvironmentFile=/etc/up-onboarding/smtp.env -p WorkingDirectory=/var/www/up-onboarding/tools/creator /usr/bin/node alert.js test   # a test e-mail, with the service's settings
   ```

   **Backup** of the service's data every night, on this server (`/var/backups/up-onboarding`, the latest 30 copies),
   with an e-mail when one is missing; `creator.js rebuild` rebuilds the list of accounts from the network if every
   copy were lost ([tools/creator/README.md](tools/creator/README.md#backup-and-recovery)):

   ```bash
   sudo install -d -m 700 -o up-onboarding -g up-onboarding /var/backups/up-onboarding
   sudo cp up-onboarding-backup.service up-onboarding-backup.timer /etc/systemd/system/
   sudo systemctl daemon-reload && sudo systemctl enable --now up-onboarding-backup.timer
   sudo systemctl start up-onboarding-backup && ls -l /var/backups/up-onboarding   # the first copy, now
   ```

6. **nginx**: the site file has the `/api/` location; copy it again and reload:

   ```bash
   sudo cp /var/www/up-onboarding/tools/nginx/account.chainintegrate.it.conf /etc/nginx/sites-available/account.chainintegrate.it
   sudo nginx -t && sudo systemctl reload nginx
   curl -s --resolve account.chainintegrate.it:443:127.0.0.1 https://account.chainintegrate.it/api/health   # {"ok":true,"network":...}
   ```

7. **An invitation code**, and the status:

   ```bash
   cd /var/www/up-onboarding/tools/creator
   sudo -u up-onboarding env CREATOR_CONFIG=/etc/up-onboarding/config.json node creator.js invite --note "Test"
   sudo -u up-onboarding env CREATOR_CONFIG=/etc/up-onboarding/config.json node creator.js status
   ```

**The invitations page** (`/invites.html`, ChainIntegrate only): in the configuration, `"operators"` lists the
addresses allowed to use it (your account, as connected in LUKSO's extension or UP Wallet, signing with any of its
keys allowed to sign; or a key), and `"maxInvitesPerDay"` (default 20); restart the service. Each sign-in is e-mailed
by `alert.js check`; a session lasts 2 hours, from the browser that signed in. The site file has its location (`connect-src 'self'` and
WalletConnect's relay, for UP Wallet on a phone: the site's domain must be among the allowed ones of the project at
Reown, whose public ID is in `web/lib/wc.js`), so copy it again and reload nginx:

```bash
sudo node -e 'const f="/etc/up-onboarding/config.json",fs=require("fs"),c=JSON.parse(fs.readFileSync(f));c.operators=["0x…"];fs.writeFileSync(f,JSON.stringify(c,null,2)+"\n");console.log(c.operators)'
sudo cp /var/www/up-onboarding/tools/nginx/account.chainintegrate.it.conf /etc/nginx/sites-available/account.chainintegrate.it && sudo nginx -t && sudo systemctl reload nginx
sudo systemctl restart up-onboarding-creator
```

**The demo account for Google's reviewers** (`/demo.html`): set up as tools/creator/README.md, "The demo account",
says (the demo account, its key made with `creator.js demo-key`, `"demo"` in the configuration, restart). The site
file's `location = /demo.html` lets that page call the service (`connect-src 'self'`): copy the site file again and
reload nginx, as above. Removing `"demo"` and restarting switches the page off ("not available").

## Logs kept at most 30 days

The privacy notice (section 6) says the server's logs are kept at most 30 days. The service's own events go to
the system journal; nginx's logs are rotated by logrotate (Ubuntu's default: 14 days). Once, on the server:

```bash
sudo mkdir -p /etc/systemd/journald.conf.d && printf '[Journal]\nMaxRetentionSec=30day\n' | sudo tee /etc/systemd/journald.conf.d/retention.conf && sudo systemctl restart systemd-journald
```

## Every update

```bash
cd /var/www/up-onboarding && sudo git pull --ff-only
cd tools/creator && sudo npm ci --omit=dev && sudo systemctl restart up-onboarding-creator   # when tools/creator or shared/ changed
```

After a release of the extension or of the Android app, the pull alone brings `web/extension/latest.txt` or
`web/android/latest.txt` (and the APK's `SHA256SUMS`): `/api/health` reads them at each request and announces the new
version, no restart needed.

Pages and scripts are sent with `Cache-Control: no-cache`, so clients get the new version at once. A change
to the headers snippet or the site file needs them copied again and `sudo nginx -t && sudo systemctl reload nginx`.

## Check after every deploy

The server may not reach itself through its public address (no "hairpin"): from the server, point curl at
nginx on the machine itself with `--resolve`; from any other computer, drop `$R`.

```bash
R="--resolve account.chainintegrate.it:443:127.0.0.1 --resolve account.chainintegrate.it:80:127.0.0.1"
curl -sI $R https://account.chainintegrate.it/ | grep -i -E "^HTTP|content-security-policy|strict-transport|x-frame"   # 200, connect-src 'none'
curl -sI $R https://account.chainintegrate.it/operator.html | grep -i -E "^HTTP|connect-src|x-robots-tag"           # 200, LUKSO and the IPFS node only, noindex
curl -sI $R https://account.chainintegrate.it/demo.html | grep -i -E "^HTTP|connect-src|x-robots-tag"               # 200, connect-src 'self', noindex
for u in /.git/config /README.md; do curl -s $R -o /dev/null -w "$u %{http_code}\n" https://account.chainintegrate.it$u; done   # 404, 404
curl -s $R -o /dev/null -w "%{http_code} %{redirect_url}\n" http://account.chainintegrate.it/                       # 301 to https
sudo certbot renew --dry-run --cert-name account.chainintegrate.it
```

TLS versions, on the server. nginx picks the version before it knows which site is asked for, so what counts
is the default server of port 443 (or `nginx.conf`), not the line in this site alone. The check looks at the
negotiated cipher: s_client prints a "Protocol" line even when the server refuses.

```bash
for v in tls1 tls1_1 tls1_2 tls1_3; do printf "%-7s " $v; echo | openssl s_client -connect 127.0.0.1:443 -servername account.chainintegrate.it -$v -cipher 'DEFAULT@SECLEVEL=0' 2>/dev/null | grep -qE "^New, .*Cipher is [A-Za-z0-9_-]+$" && echo accepted || echo refused; done
# tls1 refused, tls1_1 refused, tls1_2 accepted, tls1_3 accepted
```

First deploy, 2026-11-12: every check as expected.

## What the headers do

- Every response: never framed (`X-Frame-Options: DENY`, `frame-ancestors 'none'`), declared types kept
  (`nosniff`), no referrer, HSTS for one year (without `includeSubDomains`: the other subdomains are not
  affected), no camera, microphone, location or payment.
- Content-Security-Policy: scripts only from the site and ethers 6.13.4 from cdnjs (the pages load it with its
  integrity hash). The client's pages connect to nothing (`connect-src 'none'`): they only explain the steps and
  link the extension, which creates the account; the invitation code from a link stays in the page. The operator's
  page may connect only to LUKSO's two RPCs and to ChainIntegrate's IPFS node, the demo page (`demo.html`,
  the demo account's pairing QR) only to this site, the invitations page to this site and WalletConnect's relay; none of them is indexed (`X-Robots-Tag:
  noindex`, and `robots.txt`).
- The web root is `web/`: the rest of the repository (tests, tools, the extension, `.git`) is never served.

Written for the server's nginx 1.18 (no directive newer than it) and tested on nginx 1.24 with a local
certificate: the pages work under these headers with no policy violation, the
operator's page reaches the RPC and nothing else, `.git` and the files outside `web/` answer 404.
