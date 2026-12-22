# Chrome Web Store: ChainIntegrate Account

Cosa serve per pubblicare l'estensione sul Chrome Web Store (dalla 0.7.0), da copiare nella dashboard. Le
immagini sono in `docs/store/chrome/<lingua>/` (rifatte con `node tools/store-images.js`).

## 1. Il pacchetto, la prima volta

1. Dalla release `extension-v0.7.0` scarica **`chainintegrate-account-store.zip`**: gli stessi file della release,
   alla radice dello zip, con il `manifest.json` senza il campo `key` (lo store non lo accetta). Il suo SHA-256 è in
   `SHA256SUMS` della release e in `https://account.chainintegrate.it/extension/0.7.0/SHA256SUMS`.
2. **Solo al primo caricamento**: aggiungi alla radice dello zip la chiave privata dell'estensione, con il nome
   esatto **`key.pem`** (su Windows: apri lo zip in Esplora file e trascinaci dentro il file). Così lo store tiene
   l'identificativo di oggi, `djmmccacningahefoaepjgefdojohmbj`, che il servizio riconosce. La chiave la gestisci
   solo tu; non va mai nel repository. Gli aggiornamenti successivi si caricano senza `key.pem`.
3. Nella dashboard: **Nuovo elemento**, carica lo zip.
4. **Controlla l'ID** che la dashboard mostra: deve essere `djmmccacningahefoaepjgefdojohmbj`. Se è diverso, non
   inviare in revisione: il servizio non riconoscerebbe l'estensione (va aggiunto il nuovo ID a `rpcOrigins` nella
   configurazione del servizio, oppure si elimina l'elemento e si ricarica con `key.pem`).

## 2. Scheda dello store

- **Lingua predefinita**: italiano; aggiungi l'inglese.
- **Categoria**: Produttività (Strumenti).
- **Icona**: `extension/img/icon-128.png`.
- **Screenshot (1280x800)**: `docs/store/chrome/it/screenshot-1…4.png` (in inglese `docs/store/chrome/en/`).
- **Riquadro promozionale piccolo (440x280)**: `docs/store/chrome/<lingua>/promo-440x280.png`.
- **Sito**: `https://account.chainintegrate.it` · **Assistenza**: `info@chainintegrate.it`

### Descrizione (italiano)

ChainIntegrate Account è il tuo accesso all'account ChainIntegrate e ai suoi progetti (GasTrace, CarTrace,
TraceabilityRegistry, Supplier Trust), con un solo account e senza parole tecniche.

- Crei il tuo account con il codice di invito ricevuto da ChainIntegrate.
- Proteggi l'accesso con il blocco del computer o con una password, e fai la copia di backup.
- Sui siti dei progetti ChainIntegrate colleghi il tuo account con un clic: il sito vede il tuo indirizzo solo
  dopo che lo hai collegato.
- Ogni richiesta di un sito si apre in una finestra che la spiega in parole semplici: confermi tu, ogni volta.
- Aggiungi altri computer e il telefono (app ChainIntegrate Account per Android); la chiave di ogni dispositivo
  resta su quel dispositivo.
- Le operazioni le invia ChainIntegrate: non paghi nulla.

L'estensione funziona solo sui siti di ChainIntegrate (*.chainintegrate.it). Informativa privacy:
https://account.chainintegrate.it/privacy.html

### Description (English)

ChainIntegrate Account is your access to your ChainIntegrate account and its projects (GasTrace, CarTrace,
TraceabilityRegistry, Supplier Trust): one account, no technical words.

- Create your account with the invitation code ChainIntegrate gave you.
- Protect the access with the computer's lock or a password, and make the backup copy.
- On ChainIntegrate's project sites, connect your account with one click: a site sees your address only after you
  connect it.
- Each request of a site opens a window that explains it in plain words: you confirm, every time.
- Add other computers and your phone (ChainIntegrate Account app for Android); each device's key stays on it.
- ChainIntegrate sends the operations: you pay nothing.

The extension works only on ChainIntegrate's sites (*.chainintegrate.it). Privacy notice:
https://account.chainintegrate.it/privacy.html

## 3. Pratiche di privacy

- **Scopo unico**: dare al cliente l'accesso al proprio account ChainIntegrate sui siti dei progetti ChainIntegrate:
  creare e proteggere l'accesso, collegare l'account ai siti *.chainintegrate.it e confermare le loro richieste.
  / *Single purpose: give the client access to their ChainIntegrate account on ChainIntegrate's project sites:
  create and protect the access, connect the account to *.chainintegrate.it sites and confirm their requests.*
- **storage**: conserva sul computer l'accesso protetto (la chiave cifrata), il nome del profilo e l'elenco dei siti
  collegati. / *Keeps on the computer the protected access (the encrypted key), the profile's name and the list of
  connected sites.*
- **Autorizzazioni host** (`account.chainintegrate.it`, `rpc.mainnet.lukso.network`, `rpc.testnet.lukso.network`):
  il servizio degli account di ChainIntegrate (creazione, operazioni, profilo) e la lettura della rete pubblica LUKSO
  quando il nodo di ChainIntegrate non risponde. / *ChainIntegrate's account service (creation, operations, profile)
  and reading LUKSO's public network when ChainIntegrate's node does not answer.*
- **Script nei siti** (`https://*.chainintegrate.it/*`): si fa trovare dalle pagine dei progetti ChainIntegrate
  (EIP-6963) e porta le loro richieste alla finestra di conferma; nessun altro sito. / *Lets ChainIntegrate's project
  pages find it (EIP-6963) and brings their requests to the confirmation window; no other site.*
- **Codice remoto**: No, tutto il codice è nel pacchetto. / *No, all code is in the package.*
- **Uso dei dati**: spunta **Informazioni che consentono l'identificazione personale** (il nome del profilo e i nomi
  dei dispositivi, scritti dal cliente e pubblicati nel registro pubblico alla creazione); nient'altro (la chiave e
  la password non lasciano il computer). Spunta le tre dichiarazioni (nessuna vendita, nessun uso estraneo allo scopo,
  nessun uso per credito).
- **Informativa privacy**: `https://account.chainintegrate.it/privacy.html`

## 4. Distribuzione

- **Visibilità**: *Pubblico* (scelto il 21 dicembre 2026: la descrizione dice che serve un codice di invito).
- **Paesi**: tutti.

## 5. Dopo l'approvazione (0.7.0 approvata e pubblicata il 21 dicembre 2026)

- La guida (sezioni 2, 11, 12) e la pagina di installazione puntano allo store (22 dicembre 2026). Chi ha l'estensione
  caricata da cartella passa a quella dello store come dice la sezione 11 della guida: rimuove quella vecchia,
  installa dallo store e ripristina dalla copia di backup (oppure entra come nuovo computer, o con la chiavetta).
  Da provare con l'account dimostrativo prima di dirlo ai clienti.
- Gli aggiornamenti: la stessa versione va sulla release di GitHub e sullo store (`chainintegrate-account-store.zip`,
  senza `key.pem`).
