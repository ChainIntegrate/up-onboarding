# Passaggio di consegne: ChainIntegrate Account (up-onboarding)

Scritto il 26 dicembre 2026 per una chat nuova che non ha letto nulla della precedente. Lo stato di repository,
release, PR e CI è stato **controllato quel giorno** (comandi `git` e API di GitHub); ciò che ha visto o provato solo
il maintainer è segnato **[dal maintainer]**; ciò che è supposto, **[supposto]**. Nessuna password, chiave, seed o
token è scritto qui: solo dove si trovano.

Da leggere dopo questo file, nel repository: `README.md`, `BACKLOG.md` (la lista viva delle cose aperte e la
cronologia dei rilasci), `DEPLOY.md`, `extension/README.md`, `android/README.md`, `tools/creator/README.md`,
`docs/integration.md`, `docs/store/*.md`, `docs/mobile-onboarding.md`.

## 1. Obiettivo e a chi serve

Dare a clienti che **non sanno nulla di cripto** (aziende e privati) un account loro, un **LUKSO Universal Profile**
creato da ChainIntegrate con un **codice di invito**, e con quello un accesso unico ai progetti ChainIntegrate:
GasTrace (bombole di gas), CarTrace (libretto auto), TraceabilityRegistry, Supplier Trust Registry. Rete: LUKSO
mainnet (chainId 42).

- **Estensione del browser "ChainIntegrate Account"**: la chiave del computer (protetta dal blocco del computer o da
  una password), la creazione dell'account, i computer e i telefoni dell'account, la finestra di conferma per ogni
  richiesta dei siti dei progetti (EIP-6963, in parole semplici).
- **Servizio degli account** (`tools/creator`, sul VPS): crea gli account, paga il gas di ogni operazione (relay
  LSP25), legge la rete dal nodo di ChainIntegrate, la pagina degli inviti, il collegamento dei telefoni.
- **App Android "ChainIntegrate Account"**: la chiave del telefono nel Keystore, collegata all'account con il QR
  dell'estensione; apre i siti dei progetti nell'app con la sua finestra di firma.
- **Sito** `https://account.chainintegrate.it`: pagina del cliente, guida, informativa, termini, pagina inviti,
  pagina operatore, pagina demo per i revisori di Google.
- **Non custodial**: le chiavi nascono sui dispositivi del cliente; ChainIntegrate non tiene chiavi né chiavi di
  recupero.

## 2. Stato attuale

### Verificato (26 dicembre 2026)
- **Repository** `ChainIntegrate/up-onboarding`, ramo `main` al commit `d02e900`, allineato con GitHub; nessuna
  modifica locale, nessuno stash. **Nessuna PR aperta** in up-onboarding né in Cross_Chain.
- **CI**: ultimo esito verde su `f98713e` (Tests) e `143c3cf` (Tests e Android app); `d02e900` (solo BACKLOG) era in
  corso al momento del controllo.
- **Versioni nel repository**: estensione **0.7.1** (`extension/manifest.json`), app **0.1.9**
  (`android/app/build.gradle.kts`), data di termini/informativa `UPRequest.TERMS` **2026-12-22**;
  `web/extension/latest.txt` = 0.7.1, `web/android/latest.txt` = 0.1.9.
- **Release su GitHub** (fatte a mano dal maintainer, i file aggiunti dal workflow): `extension-v0.7.1` (zip, zip
  con versione, `chainintegrate-account-store.zip`, SHA256SUMS), `extension-v0.7.0`, `android-v0.1.9` (APK, App
  Bundle `.aab`, SHA256SUMS). Gli zip e gli APK delle ultime release sono stati confrontati con i SHA256SUMS del
  repository e l'APK/AAB con il certificato di rilascio. Restano due release **vuote** `android-v0.1.0` e
  `android-v0.1.1` (BACKLOG 23).
- **Test** (`npm test`: unit, e2e del sito, servizio su chain locale, estensione in Chromium, app Android in
  Chromium): tutti verdi sull'ultimo codice.

### Fatto e provato dal maintainer **[dal maintainer]**
- Estensione **0.7.1 pubblicata sul Chrome Web Store** (pubblica; la sua estensione si è aggiornata alla 0.7.1);
  installazione provata anche in **Edge** dallo stesso link.
- Una **presentazione a un cliente** (23 dicembre) è andata bene; da lì le modifiche della 0.7.1 (una sola copia di
  backup, l'occhio nelle password, la finestra durante la creazione).
- **App 0.1.9 su Google Play**: test interno attivo dal 21 dicembre, **test chiuso "Alpha" attivo** dal 22 (release
  disponibile in 178 paesi); l'app del Play Store si è installata **sopra** l'APK del sito ("Aggiorna"), il telefono
  è rimasto collegato. Firma Play con la stessa chiave di rilascio (impronta `d0cd2540…c4a0` controllata nella Console).
- **VPS aggiornato** (pull fatto dopo l'ultimo rilascio): guida, informativa del 22 dicembre, pagina demo.
- **Pagina demo** `https://account.chainintegrate.it/demo.html` mostra il QR (dopo l'eccezione nginx).
- Il primo **tester esterno** ha dato un solo suggerimento (T-01, nessun percorso di cartella nella guida): fatto.

### Non fatto o non provato
- **L'accesso dimostrativo non è stato provato con un telefono** (collegamento automatico all'account demo), e non si
  è letto il registro del servizio per sapere se un revisore l'ha usato (BACKLOG 23).
- **Test chiuso**: non è verificato quanti tester abbiano aderito; per la produzione servono almeno 12 per 14 giorni
  di fila **[supposto: meno di 12 a oggi]**.
- **Il passaggio da cartella allo store** (rimuovi, installa, ripristina dalla copia di backup) non è stato provato
  con un account di prova prima di dirlo ai clienti.
- Le PR dei repository dei progetti (GasTrace, CarTrace…) **non sono verificate**: quei repository non erano
  collegati a questa sessione.

## 3. Lavori aperti, in ordine di priorità

Nessuna PR da unire (si lavora direttamente su `main`). Il dettaglio è in `BACKLOG.md`.

1. **Provare l'accesso dimostrativo** con un telefono non collegato a nessun account; leggere il registro
   (`sudo journalctl -u up-onboarding-creator --since "2026-12-22" | grep -i "demo:"`). Serve per la revisione di
   produzione di Google Play (BACKLOG 21 e 23).
2. **Test chiuso di Google Play**: almeno 12 tester (meglio 14–15) che aderiscono da
   `https://play.google.com/apps/testing/it.chainintegrate.account`, installano e aprono l'app; dopo 14 giorni la
   richiesta di produzione nella Console. Il link della pagina dell'app non iscrive come tester.
3. **Provare il passaggio dalla versione da cartella allo store** con l'account dimostrativo (guida, sezione 11),
   poi dirlo ai clienti che hanno l'estensione da cartella.
4. **Una copia di sicurezza della chiave di rilascio dell'app**: oggi esiste solo nei segreti di GitHub e presso
   Google (il file originale non è stato ritrovato). Proposta: un workflow che la cifra con una password del
   maintainer (BACKLOG 21).
5. **Pulizia su GitHub** (la fa il maintainer: la sessione non può cancellare rami): le release vuote
   `android-v0.1.0`/`0.1.1` e i loro tag; i rami vecchi `claude/account-check` (up-onboarding) e
   `claude/crypto-onboarding-profile-kv6vgb` (Cross_Chain) (BACKLOG 23).
6. **Onboarding da telefono, tappa 1** (app 0.2.0): progetto approvato in `docs/mobile-onboarding.md` (sezione 10
   con le decisioni), BACKLOG 22. Il maintainer ha detto di fermarsi qui e di vedere prima come vanno le
   installazioni.
7. Più avanti: aggiornamenti mandati agli store dai workflow (API di Google Play e del Chrome Web Store), R8 per
   l'app, l'elenco dei siti collegati nell'app, autorizzare un telefono o un computer dal telefono (BACKLOG 16, 21).
8. Dalla revisione del 20 novembre: N-01, R-03, R-02, R-05, F14, F12/F20, F21, da fare solo con il consenso del
   maintainer (BACKLOG 19).

## 4. Decisioni prese, e perché (con le strade scartate)

- **Non custodial**: nessuna chiave di recupero tenuta da ChainIntegrate. Scartato il recupero "tramite
  ChainIntegrate" (anche per l'onboarding da telefono): cambierebbe la natura del prodotto e le dichiarazioni sugli
  store.
- **Recupero**: copia di backup obbligatoria (file cifrato con password), chiavetta di recupero USB facoltativa
  (seconda chiave amministratore su una chiavetta, controllata ogni 6 mesi), secondo computer amministratore
  consigliato. Scartato un hardware tipo Ledger (costo, complessità per il cliente).
- **Una sola copia di backup, dopo la creazione** (0.7.1): la copia prima dell'account era superflua, perché una
  chiave senza account non apre nulla e la copia dopo era già obbligatoria.
- **Chrome Web Store, pubblico**, stesso ID `djmmccacningahefoaepjgefdojohmbj` (prima pubblicazione con `key.pem`):
  il servizio lo riconosce senza modifiche. Installata dallo store, l'estensione non fa il proprio controllo dei file
  (lo fa Chrome) e non mostra l'avviso di aggiornamento. Scartato "Non in elenco".
- **Edge Add-ons**: non pubblicata; Edge installa dal Chrome Web Store. Su Edge Add-ons l'ID cambierebbe.
- **Google Play con account sviluppatore personale** (non c'è una società; niente D-U-N-S), **non operatore
  commerciale**. App dichiarata **portafoglio di criptovalute** (non custodial): la Console non ha chiesto
  documenti. Scartato "nessuna funzionalità finanziaria" (meno onesto) e il "No" nei dettagli di accesso (sarebbe
  falso: rischio di rifiuto e per l'account sviluppatore).
- **Firma Play con la nostra chiave** (PEPK dal workflow `play-signing-key.yml`, perché il file della chiave non era
  sul computer del maintainer): l'app del Play Store aggiorna quella dal sito senza reinstallare. Scartata la chiave
  generata da Google.
- **Accesso per i revisori**: account dimostrativo con una pagina QR e conferma automatica del servizio, solo come
  "accesso", al massimo 10 telefoni, tolti dopo 30 giorni, limite giornaliero; l'app non cambia.
- **App installata da Play**: niente avviso dell'APK (le regole di Google vietano altri aggiornamenti).
- **Target Android 16 (API 36)**, richiesto da Google Play dal 31 agosto 2026.
- **Distribuzione dell'app per ora**: test interno/chiuso più APK dal sito; produzione più avanti. Gli APK fuori dal
  Play Store resteranno installabili dopo il 2027 se pacchetto e chiave sono registrati (verifica sviluppatore Android).
- **Inviti per molti privati**: direzione "chiesti dal servizio del progetto con la sua chiave", **da definire più
  avanti**; per ora li crea il maintainer uno per uno.
- **Scheda dell'account** "@nome#abcd" con foto: letta dal servizio dal profilo on-chain, la foto verificata con il
  suo hash e mandata come dato; nessuna immagine da altri siti. Scartato l'indice Envio.
- **Progetti per account**: scelti dall'invito (`projects.json`; null = tutti); il relay rifiuta gli altri.

## 5. Cose in attesa

| Chi | Che cosa |
|---|---|
| Maintainer | Provare l'accesso demo con un telefono; leggere il registro demo sul VPS |
| Maintainer | Raccogliere i 12+ tester del test chiuso (e per GasTrace i suoi) |
| Maintainer | Cancellare su GitHub le due release vuote e i due rami vecchi |
| Maintainer | Decidere quando partire con la tappa 1 dell'onboarding da telefono |
| Google | Revisione di produzione di Google Play, quando richiesta dopo i 14 giorni |
| Chat di GasTrace e CarTrace | Le note in `docs/notes/` (app, pagine nei siti, Google Play per l'app autisti) |

## 6. Repository, server, cartelle e comandi

- **Repository**: `https://github.com/ChainIntegrate/up-onboarding`, si lavora su **`main`** (push permesso).
  Struttura: `extension/`, `android/`, `tools/creator/` (servizio), `web/` (sito), `shared/` (codice comune,
  copiato da `npm run sync`), `test/`, `tools/` (pacchetto, screenshot, immagini degli store), `docs/`.
- **Test**: `npm test` (o `test:unit`, `test:e2e`, `test:creator`, `test:extension`, `test:android`).
- **Rilascio estensione**: versione in `extension/manifest.json` → `node tools/pack-extension.js` (scrive
  `web/extension/<v>/SHA256SUMS`) → commit e push → il maintainer crea a mano la release
  `extension-v<v>` su `main` **senza file** (link `…/releases/new?tag=extension-v<v>&target=main`) → il workflow
  aggiunge i file → controllare gli zip con i SHA256SUMS → `web/extension/latest.txt` e `ZIP_URL` in
  `web/account.js` (un test controlla che coincidano) → commit e push → il maintainer carica
  `chainintegrate-account-store.zip` sulla dashboard del Chrome Web Store (Pacchetto → Carica nuovo pacchetto, senza
  `key.pem`) e lo invia in revisione. Una versione rilasciata non cambia più.
- **Rilascio app**: `versionName` in `android/app/build.gradle.kts` → release `android-v<v>` fatta a mano → il
  maintainer approva il deploy (ambiente `release`) → controllare APK/AAB (SHA256SUMS e certificato) → copiare
  `SHA256SUMS` in `web/android/<v>/` e `web/android/latest.txt` → commit e push → caricare il `.aab` nella Play
  Console (traccia di test o produzione).
- **VPS** (indirizzo riservato, lo conosce il maintainer): codice in `/var/www/up-onboarding` (clone di questo
  repository, web root `web/`), configurazione in `/etc/up-onboarding/config.json`, dati in
  `/var/lib/up-onboarding`, copie nightly in `/var/backups/up-onboarding`, servizio systemd
  `up-onboarding-creator` (utente `up-onboarding`). Aggiornare:
  `cd /var/www/up-onboarding && sudo git pull --ff-only`; se cambia `tools/creator` o `shared/`:
  `sudo systemctl restart up-onboarding-creator`; se cambia il file nginx: confrontarlo con `diff`, copiarlo in
  `/etc/nginx/sites-available/account.chainintegrate.it`, `sudo nginx -t && sudo systemctl reload nginx` (DEPLOY.md).
- **Dove sono i segreti** (mai in chat né nel repository): chiave del gas `/etc/up-onboarding/gas-key`; URL del nodo
  con la sua chiave `/etc/up-onboarding/rpc-url`; chiavi dei server dei progetti `/etc/up-onboarding/project-keys`;
  chiave amministratore dell'account dimostrativo `/var/lib/up-onboarding/demo-key`; chiave di rilascio dell'app nei
  segreti dell'ambiente GitHub `release` (`ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`,
  `ANDROID_KEY_PASSWORD`) e presso Google (firma Play); chiave privata dell'estensione (`key.pem`) e chiave `.p12`
  dell'app GasTrace presso il maintainer.
- **Store**: Chrome Web Store (publisher "Chain Integrate", account Google del maintainer); Google Play Console
  (account personale "Chain Integrate", app `it.chainintegrate.account` e `it.chainintegrate.gascylinders`).
  Testi, dichiarazioni e immagini: `docs/store/`.
- **Account dimostrativo**: `0xE314205fD3b0705c8a53a29BcD45b31864D75a16` (progetto CarTrace), chiave del servizio
  autorizzata come amministratore `0xC55aC7227516F8c7Fc9edF1163c51B6754044Bd7` (indirizzi pubblici). Pagina
  `https://account.chainintegrate.it/demo.html`.

## 7. Collegamenti con gli altri progetti ChainIntegrate

Repository (cloni locali di questa sessione, non verificati online): `gas-cylinder-registry` (GasTrace, anche l'app
autisti `it.chainintegrate.gascylinders` su Google Play), `mycarbookservice` (CarTrace, `/app/` per i privati),
`traceability-registry`, `supplier-trust-registry`, `up-wallet-android` e `up-wallet-extension` (UP Wallet, per chi
usa già cripto; da `up-wallet-android` vengono `PhoneKey`/`Secp256k1` dell'app), `Cross_Chain` e
`cross-chain-sponsor` (relayer e sponsor di Cross_Chain, separati da questo progetto).

- Il **catalogo** dei progetti (`shared/catalog.js`) dice cosa ogni sito può chiedere e come descriverlo; i siti
  trovano l'account con EIP-6963 (`rdns` `it.chainintegrate.account`), stessi metodi dall'estensione e dall'app.
- I server dei progetti chiedono al servizio se un indirizzo è un account creato da ChainIntegrate e i suoi progetti
  (`/api/account/check`, con le loro chiavi).
- GasTrace: le richieste dell'owner si confermano solo da un dispositivo amministratore. CarTrace: limite di 10 auto
  del libretto gratuito.
- Note per le altre chat: `docs/notes/gastrace-app.md`, `docs/notes/cartrace-app.md`, `docs/notes/gastrace-play.md`.
- TraceabilityRegistry e Supplier Trust non offrono ancora l'account con EIP-6963 (BACKLOG 12, nei loro repository).

## 8. Problemi noti e cose da non toccare

- **Una versione rilasciata non cambia**: i suoi `web/extension/<v>/SHA256SUMS` sono pubblicati; ogni modifica
  all'estensione vuole una versione nuova (un test lo controlla).
- **Il token dei workflow non può creare tag** su commit che cambiano i workflow: le release si creano a mano, vuote.
- **Non cambiare** `key` in `extension/manifest.json` (fissa l'ID), il nome del pacchetto dell'app, la chiave di
  rilascio (`d0cd2540…c4a0`), `rpcOrigins` del servizio, il `TERMS` di una versione già rilasciata.
- Le pagine del sito hanno `connect-src 'none'`; solo inviti, demo e operatore hanno eccezioni in nginx.
- Play Protect segnalava l'app con il permesso di installare pacchetti (0.1.2): quel permesso non va rimesso.
- Le copie dei file condivisi (`web/lib/shared`, `extension/shared`, app `www/shared`) non si modificano a mano:
  si cambia `shared/` e si lancia `npm run sync`.
- La sessione GitHub di questa chat non poteva cancellare rami né release via API.
- I test dell'estensione registrano tentativi di connessione a `*.chainintegrate.it` bloccati dalla rete della
  sessione: sono attesi (le risposte sono simulate).

## 9. Come preferisce lavorare il maintainer (osservato)

- **Italiano**, risposte con passi brevi e comandi pronti da copiare (VPS, release); spiegare il perché delle scelte.
- **Nessuna azione senza il suo consenso**: proporre, aspettare il via, poi fare. Le cose solo "da segnare" si
  segnano (BACKLOG), non si fanno.
- **Rilasci**: crea lui le release e approva i deploy; poi si verificano i file e si aggiorna il repository, e si dà il
  comando per il VPS.
- **Riservatezza**: l'indirizzo IP del VPS è riservato; il nome "Officine Molinari" non deve mai comparire; la chiave
  del gas resta sul server; nessun segreto o file `.pem` in chat; le copie di backup del server restano interne.
- **Testi legali** (termini, informativa): li approva lui; nessun indirizzo postale nell'informativa.
- **Prodotto**: senza parole tecniche per il cliente; non custodial; il progetto deve restare sotto il suo
  controllo (inviti creati da lui).
- Gli piace provare di persona (installazioni, store, telefono) e riportare con screenshot; preferisce le soluzioni
  più rapide ma senza rischi per l'account sviluppatore.

## Cosa non è nei repository

Verificato il 26 dicembre 2026: **nessuna modifica non inviata, nessun ramo locale con lavoro, nessuno stash,
nessuna attività programmata, nessuna PR seguita, nessun processo in corso**. Nella cartella temporanea della
sessione restano solo copie di controllo delle release, screenshot di prova, log e piccoli script già sostituiti da
`tools/` e dai test: non servono e non vanno allegati. La configurazione di prova con chiavi di test è stata
cancellata. Questo file stesso è salvato in `docs/HANDOVER.md`.
