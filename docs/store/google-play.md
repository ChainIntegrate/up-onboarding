# Google Play: ChainIntegrate Account per Android

Cosa serve per mettere l'app sul Play Store (dalla 0.1.9), da copiare nella Play Console. Le immagini sono in
`docs/store/play/` (rifatte con `node tools/store-images.js`).

## La strada più veloce

1. **Test interno** (subito): fino a 100 tester indicati per e-mail; la build è disponibile in pochi minuti, senza
   la revisione completa, anche prima di aver finito la configurazione dell'app. I tester la scaricano dal Play
   Store con il link di adesione. È la "beta" più rapida.
2. **Test chiuso** (in parallelo): per un account personale nuovo Google chiede almeno 12 tester iscritti per 14
   giorni di fila prima di poter chiedere la produzione. Il test aperto si sblocca con la produzione.
3. **Produzione**: la domanda dopo i 14 giorni, poi la revisione.

Stato (22 dicembre 2026): test interno attivo dal 21 dicembre; test chiuso "Alpha" attivo dal 22 dicembre (release
109, 0.1.9, disponibile in 178 paesi). I tester del test chiuso sono un elenco separato da quello del test interno, e
contano solo dopo aver aderito dal link `https://play.google.com/apps/testing/it.chainintegrate.account` ("Diventa un
tester"); il link della pagina dell'app serve solo a installarla. GasTrace (`it.chainintegrate.gascylinders`) ha il
suo test chiuso e i suoi tester.

### Novità della 0.3.0 (da incollare in "Note sulla release")

```
<it-IT>
- Nella pagina Account vedi tutti i dispositivi autorizzati e puoi revocare quelli persi.
- Cambi immagine, nome e descrizione del profilo, e il nome del telefono, direttamente dall'app.
- L'immagine del profilo compare nella schermata iniziale.
</it-IT>
<en-US>
- The Account page lists every authorized device, and you can revoke the lost ones.
- Change the profile's picture, name and description, and the phone's name, in the app.
- The profile's picture is on the home screen.
</en-US>
```

### Novità della 0.2.0 (da incollare in "Note sulla release")

Prima di caricarla: il server aggiornato (la pagina `/elimina-account/`, l'informativa, il servizio) e le dichiarazioni
del punto 3 "dalla 0.2.0". Prima il **test interno**, poi il test chiuso.

```
<it-IT>
- Crei il tuo account direttamente dal telefono, con il codice di invito.
- File di recupero: se perdi il telefono, rientri nel tuo account da un telefono nuovo. Il file e la password li hai solo tu.
- Puoi eliminare il tuo account dall'app.
</it-IT>
<en-US>
- Create your account directly on the phone, with the invitation code.
- Recovery file: if you lose the phone, you get back into your account from a new one. Only you have the file and its password.
- You can delete your account from the app.
</en-US>
```

### Novità della 0.1.11

```
<it-IT>
- Verifica dell'identità: il file da firmare ha un nome con giorno e ora, i passi per CieSign sono spiegati e il file firmato si allega da solo.
- L'app avvisa quando c'è una nuova versione e apre la sua pagina nel Play Store.
</it-IT>
<en-US>
- Identity verification: the file to sign is named with day and time, the steps in CieSign are explained and the signed file is attached by itself.
- The app tells you when a new version is out and opens its page in the Play Store.
</en-US>
```

### Novità della 0.1.10

```
<it-IT>
- Nella pagina Account trovi i siti collegati e puoi scollegarli quando vuoi.
- Per gli account a cui ChainIntegrate la attiva: verifica dell'identità con la carta d'identità elettronica.
</it-IT>
<en-US>
- The Account page lists the connected sites, and you can disconnect them at any time.
- For the accounts ChainIntegrate turns it on for: identity verification with the Italian electronic identity card.
</en-US>
```

## 1. La firma (al primo caricamento)

L'app installata dal sito è firmata con la chiave di rilascio (certificato SHA-256
`d0cd2540399e5e9924520f7aa7e9ec092cd4055c903a91706b682c658703c4a0`). Perché il Play Store la aggiorni senza
reinstallarla (e senza perdere la chiave del telefono), Google deve firmare con **la stessa chiave**:

1. Test interno → **Crea nuova release** → nella sezione **Firma dell'app** scegli di usare una chiave tua:
   **"Esporta e carica una chiave da un archivio Java"** (non lasciare che Google ne generi una nuova).
2. Scarica dalla pagina la **chiave di crittografia** di Google (`encryption_public_key.pem`) e aprila con il
   Blocco note: è una chiave pubblica, si può copiare.
3. La chiave di rilascio è nei segreti di GitHub (ambiente `release`): l'esportazione la fa il workflow
   **Play signing key** (`.github/workflows/play-signing-key.yml`). In GitHub: Actions → "Play signing key" →
   "Run workflow" su `main`, incolla il contenuto di `encryption_public_key.pem` e avvia; approva il deploy come per
   le release. Il workflow controlla che sia la chiave delle release (certificato `d0cd2540…`), la esporta con lo
   strumento PEPK di Google cifrata per Google e pubblica `output.zip` tra gli artifact del run (per un giorno).
   Scaricalo (è uno zip che contiene `output.zip`), caricalo nella pagina della Play Console, poi cancellalo.
   Solo Google può aprirlo.
4. Il file da caricare come release è **`chainintegrate-account-<versione>.aab`** della release GitHub
   `android-v<versione>`: è firmato con la stessa chiave, che per Google diventa la "chiave di caricamento".

## 2. Scheda dello store

- **Nome**: ChainIntegrate Account
- **Descrizione breve** (max 80): `Il tuo accesso all'account ChainIntegrate e ai suoi progetti, sul telefono.`
  / EN: `Your access to your ChainIntegrate account and its projects, on your phone.`
- **Icona**: `docs/store/play/icon-512.png` · **Grafica in primo piano**: `docs/store/play/<lingua>/feature-1024x500.png`
- **Screenshot del telefono**: `docs/store/play/<lingua>/phone-1…4.png`
- **Categoria**: Produttività · **E-mail**: `info@chainintegrate.it` · **Sito**: `https://account.chainintegrate.it`
- **Informativa privacy**: `https://account.chainintegrate.it/privacy.html`

### Descrizione completa (italiano)

ChainIntegrate Account è l'app del tuo account ChainIntegrate: apri i progetti ChainIntegrate (GasTrace, CarTrace,
TraceabilityRegistry, Supplier Trust) e confermi le loro richieste dal telefono, con un solo account e senza parole
tecniche.

• Crei il tuo account dal telefono con il codice di invito, e salvi un file di recupero per rientrare da un telefono
  nuovo: il file e la sua password li hai solo tu.
• Oppure colleghi il telefono al tuo account inquadrando il codice QR che mostra l'estensione ChainIntegrate Account sul
  computer.
• La chiave del telefono resta nel telefono, protetta dal suo blocco schermo (impronta, volto o PIN).
• Apri i siti dei progetti dall'app; ogni richiesta si apre in una finestra che la spiega in parole semplici:
  confermi tu, ogni volta.
• Le operazioni le invia ChainIntegrate: non paghi nulla.
• Puoi eliminare il tuo account dall'app.

Serve un codice di invito di ChainIntegrate per creare l'account, oppure un account che hai già.

### Full description (English)

ChainIntegrate Account is the app of your ChainIntegrate account: open ChainIntegrate's projects (GasTrace, CarTrace,
TraceabilityRegistry, Supplier Trust) and confirm their requests from your phone, with one account and no technical
words.

• Create your account on the phone with the invitation code, and save a recovery file to get back in from a new phone:
  only you have the file and its password.
• Or link the phone to your account by scanning the QR code the ChainIntegrate Account extension shows on your computer.
• The phone's key stays on the phone, protected by its screen lock (fingerprint, face or PIN).
• Open the projects' sites from the app; each request opens a window that explains it in plain words: you confirm,
  every time.
• ChainIntegrate sends the operations: you pay nothing.
• You can delete your account from the app.

You need an invitation code from ChainIntegrate to create the account, or an account you already have.

## 3. Contenuti dell'app (dichiarazioni)

- **Informativa privacy**: l'URL sopra.
- **Annunci**: No.
- **Dettagli di accesso** ("Accesso all'app"): **Sì** (QR, biometria, un altro dispositivo). Istruzioni (in inglese,
  meno di 500 caratteri), senza nome utente né password:

  ```
  No login needed. On a computer, open https://account.chainintegrate.it/demo.html : it shows a QR code for a demo account. In the app, press "I already have an account" (confirm with the screen lock), then "Scan the QR" and scan that code. After about a minute the app opens the demo account: its home, the projects' sites and the confirmation window. The code renews itself; the page can be opened any time.
  ```

  La pagina e la conferma automatica: `tools/creator/README.md`, "The demo account". L'account dimostrativo non
  contiene nulla di valore; i telefoni collegati sono accessi, tolti dopo 30 giorni.
- **Classificazione dei contenuti**: questionario; categoria "Utilità, produttività, comunicazione o altro"; tutte le
  risposte No (nessuna violenza, contenuto per adulti, gioco d'azzardo, acquisti digitali, contenuti degli utenti
  condivisi tra utenti).
- **Pubblico di destinazione**: 18 anni e oltre; non attrae i bambini.
- **App di notizie / governativa / salute / COVID**: No.
- **Funzioni finanziarie**: portafoglio di criptovalute (non custodial), vedi sotto.
- **Sicurezza dei dati**:
  - Raccoglie o condivide dati: **Sì** (raccolti, non condivisi).
  - **ID dispositivo o altri ID**: l'indirizzo della chiave del telefono e quello dell'account (per collegarlo e
    confermare le operazioni). Raccolti, non condivisi, obbligatori; scopo: funzionalità dell'app, gestione
    dell'account.
  - **Dati diagnostici** (dal lettore di QR di Google, ML Kit: modello, versione di Android, codici di errore):
    raccolti, non condivisi, obbligatori; scopo: analisi.
  - **File e documenti** e **Altri contenuti generati dagli utenti** (dai siti dei progetti aperti nell'app: i
    documenti vanno sul nodo IPFS di ChainIntegrate): raccolti, non condivisi, facoltativi; scopo: funzionalità.
  - Dalla 0.1.10, con la verifica dell'identità (da dichiarare **prima** di caricarla): **Informazioni personali**, "Nome"
    e "Altre informazioni" (il codice fiscale), nel file firmato con la carta che va a UP CIE Link: raccolti, non
    condivisi, facoltativi; scopo: funzionalità dell'app.
  - Account, fino alla 0.1.11: "La mia app non consente agli utenti di creare un account", accesso con account creati
    fuori dall'app ("Altro": nell'estensione, con un codice di invito).
  - **Dalla 0.2.0** (da cambiare **prima** di caricarla):
    - Creazione dell'account: l'app **consente** di creare un account; metodo **"Altro"**: una chiave creata sul telefono,
      protetta da impronta, volto o PIN, con un codice di invito (nessuna password dell'account).
    - **URL per eliminare l'account**: `https://account.chainintegrate.it/elimina-account/`. Eliminazione dei soli
      dati senza eliminare l'account: No.
    - **Informazioni personali**, "Nome" (il nome del profilo, che può essere quello di una persona) e "Altre
      informazioni" (la descrizione): raccolti; scopo: funzionalità dell'app, gestione dell'account. Il profilo è
      pubblico per scelta dell'utente, e l'app lo dice prima della creazione.
    - **Foto e video**, "Foto" (l'immagine del profilo): raccolta, facoltativa; scopo: funzionalità dell'app.
    - Il file di recupero e la sua password non lasciano il telefono verso ChainIntegrate: non sono dati raccolti.
  - Nient'altro (la chiave non lascia il telefono; nessuna posizione, contatto, arresti anomali).
  - Crittografati in transito: **Sì** (HTTPS).
  - Eliminazione: **Sì**, dall'app (dalla 0.2.0) o su richiesta a `info@chainintegrate.it` (quello che è già nel registro pubblico non si
    cancella, come dice l'informativa).

### Funzioni finanziarie: la scelta

Dichiarato il 21 dicembre 2026: **"Portafoglio di criptovalute"** (in "Trading e fondi"), nient'altro. L'app tiene la
chiave privata di un account LUKSO e firma con quella: è un portafoglio **non custodial** (la chiave resta nel
telefono; ChainIntegrate non ha chiavi di recupero), anche se non mostra saldi né invia o scambia criptovalute (firma
solo le operazioni dei progetti previste dal catalogo). La Console non ha chiesto documentazione ("al momento non devi
inviare ulteriore documentazione"): le regole di Google sulle licenze (MiCA in Europa) riguardano exchange e
portafogli custodial. Non dichiarati: exchange, NFT (le auto di CarTrace sono registri, non si vendono né si
guadagnano nell'app), pagamenti. Se un progetto vendesse un giorno asset tokenizzati, la dichiarazione va rivista.
