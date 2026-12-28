# Onboarding da telefono: documento di progetto

Proposta del 22 dicembre 2026, approvata dal maintainer (punto 10). **La prima parte è nell'app 0.2.0** (28 dicembre
2026, scelta del maintainer: creazione, recupero su un telefono nuovo ed eliminazione insieme): cosa c'è e cosa manca
al punto 11. Prima della 0.2.0 un account nasce solo
nell'estensione, su un computer; il telefono si collega dopo, con il QR. Qui: un cliente che ha solo il telefono
riceve l'invito, crea l'account e lo usa, tutto dall'app ChainIntegrate Account per Android. Generale per ogni
servizio, presente e futuro; primo caso reale: i privati di CarTrace.

## 1. Cosa resta uguale

- **L'account** è lo stesso di oggi (LUKSO Universal Profile, creato dal servizio con l'invito, il gas pagato da
  ChainIntegrate). Nessuna differenza tra un account nato sul telefono e uno nato sul computer: dopo, si usano tutti e
  due i dispositivi allo stesso modo.
- **Non custodial**: le chiavi nascono sui dispositivi del cliente; ChainIntegrate non tiene chiavi né permessi.
- **I progetti** li decide l'invito (`projects`, pagina degli inviti); l'app mostra solo quelli. Un servizio nuovo
  entra nel catalogo (`shared/catalog.js`) e funziona nell'estensione e nell'app senza altro.
- **Le regole dell'app**: la chiave del telefono è solo nel codice nativo, ogni firma passa da impronta, volto o PIN,
  la pagina non riceve mai la chiave.

## 2. Il percorso del cliente (schermata per schermata)

1. **L'invito.** ChainIntegrate (o il servizio del progetto, punto 7) manda un link d'invito. Sul telefono il link apre
   l'app se è installata (App Links, punto 6); se no la pagina del sito porta al Play Store e poi all'app, con il
   codice già compilato. Senza link: il codice si scrive a mano.
2. **Benvenuto.** Due scelte: "Ho un invito: crea il mio account" (nuova) e "Ho già un account: collega questo
   telefono" (il QR di oggi, e il file di recupero, punto 5).
3. **La chiave del telefono**, come oggi ("Crea la chiave di questo telefono", conferma con il blocco schermo).
4. **Il profilo**: nome (le regole di oggi, `UPRequest.NAME_RE`), facoltativi descrizione e immagine (galleria o
   fotocamera, tramite il selettore di Android: nessun permesso della fotocamera), il nome del telefono
   (precompilato, "Telefono di <nome>" o il modello).
5. **Il file di recupero (obbligatorio)**, punto 4: password di recupero, salvataggio con il selettore di Android,
   rilettura e verifica. Senza, non si va avanti: come la copia di backup nell'estensione.
6. **Termini e informativa**: i link alle pagine del sito, la spunta, la data `UPRequest.TERMS` nella richiesta.
7. **Creazione**: la richiesta con due chiavi amministratore (il telefono e la chiave di recupero), firmata dalla
   chiave del telefono dopo l'impronta (il testo della conferma dice "Crea l'account <nome>"); il servizio la crea
   in circa un minuto (la schermata "Sto creando il tuo account", come la finestra sopra la pagina dell'estensione).
8. **La home** con i progetti dell'account (CarTrace per un privato). Un avviso, come oggi nell'estensione per il
   secondo amministratore: "Il tuo account è solo su questo telefono: tieni il file di recupero al sicuro; puoi
   aggiungere un computer quando vuoi".

## 3. Il servizio

- `/api/create` accetta già una richiesta firmata da una chiave amministratore elencata nella richiesta: la chiave del
  telefono è una chiave secp256k1 come quella del computer, firma lo stesso `UPRequest.signingMessage` (EIP-191).
  Da verificare e provare: probabilmente nessuna modifica, solo i test con una richiesta "da telefono".
- Il ruolo del telefono: **amministratore** (`admin`), perché è il primo dispositivo. Il ruolo "device" della
  creazione (oggi uguale ad accesso) non basta: un accesso non potrebbe poi aggiungere altri dispositivi.
- I limiti di oggi restano (inviti, creazioni al giorno, per indirizzo IP).

## 4. Il file di recupero

- È **la chiavetta di recupero di oggi, in un file**: una seconda chiave, amministratore, generata dall'app (nella
  pagina, con `UPKeystore`, come fa l'estensione), cifrata con la password di recupero, formato
  `shared/keystore.js` con `purpose: "recovery"` e l'indirizzo dell'account. Stesso formato della chiavetta: il
  file funziona sia nell'estensione ("Hai la chiavetta di recupero?") sia nell'app (punto 5).
- La chiave di recupero entra nell'account **già alla creazione** (secondo controller nella richiesta): nessuna
  operazione in più.
- **Dove lo mette il cliente**: il selettore di Android ("Salva in…"): Google Drive, la memoria del telefono, una
  chiavetta USB-C, un'e-mail a sé stessi. L'app lo rilegge dal posto scelto e lo apre con la password prima di
  andare avanti; poi cancella la chiave dalla memoria della pagina. L'app ricorda la data della verifica e chiede di
  ricontrollarlo ogni 6 mesi, come per la chiavetta.
- **Perché non un recupero tramite ChainIntegrate**: renderebbe il sistema in parte custodial (ChainIntegrate
  potrebbe entrare negli account), contro la scelta di fondo, l'informativa e le dichiarazioni sugli store
  (portafoglio non custodial).
- **Il rischio che resta**: chi perde il telefono **e** il file (o la sua password) perde l'account, come oggi chi
  perde computer e copia di backup. La guida lo dice chiaramente; l'avviso del punto 2.8 invita ad aggiungere un
  secondo dispositivo.

## 5. Dopo la creazione: gli altri dispositivi

- **Telefono nuovo con il file di recupero** (app): "Ho già un account" → "Ho il file di recupero" → scegli il file,
  password → la chiave di recupero firma (pagina, poi dimenticata) l'aggiunta della chiave del nuovo telefono come
  amministratore, tramite il relay, come fa oggi l'estensione con la chiavetta.
- **Aggiungere un computer** (estensione + app): oggi è il computer che autorizza il telefono; serve il contrario.
  L'estensione, in "Aggiungi questo computer a un account esistente", mostra anche un **QR** con il codice del
  computer; l'app di un telefono amministratore lo inquadra ("Aggiungi un computer"), mostra il nome e il ruolo da
  scegliere, conferma con l'impronta e firma l'aggiunta tramite il relay. Il QR contiene solo l'indirizzo pubblico
  del computer (come il codice a 4 gruppi di oggi): nessun segreto. Lo stesso meccanismo copre "autorizzare un
  telefono da un telefono amministratore" (BACKLOG, voce 16).
- **Revocare** un dispositivo dall'app (oggi solo dall'estensione): la lista dei dispositivi nella pagina "Account"
  dell'app, con "Revoca" per un telefono amministratore.

## 6. Il link d'invito che apre l'app (App Links)

- Il link nuovo: `https://account.chainintegrate.it/invito#<codice>` (il codice resta dopo `#`, quindi non arriva
  al server, come oggi `#invito=`). La pagina `invito` del sito, per chi non ha l'app: "Installa l'app da Google Play"
  (o l'APK) e "Hai un computer? Usa l'estensione", con il codice da copiare.
- L'app dichiara il link (intent filter con `autoVerify`) e il sito pubblica
  `https://account.chainintegrate.it/.well-known/assetlinks.json` con il pacchetto `it.chainintegrate.account` e
  l'impronta della chiave di firma (la stessa per APK e Play: `d0cd2540…c4a0`). nginx oggi blocca i percorsi con il
  punto (`location ~ /\.`): serve un'eccezione solo per quel file.
- Il link di oggi (`/#invito=…`) continua a funzionare per l'estensione.

## 7. Gli inviti per molti privati

Oggi ogni codice lo crei tu, uno per uno. Per un'adozione larga (i privati di CarTrace, i servizi futuri) due strade,
da scegliere:

- **A. Inviti chiesti dal servizio del progetto** (la direzione scelta dal maintainer, da definire più avanti): il server di CarTrace, con la sua chiave di progetto
  (già usata per `/api/account/check`), chiede al servizio un codice monouso per il suo progetto, per un utente che
  si è registrato da lui; il servizio applica un tetto al giorno per progetto. Il progetto decide chi invitare; il gas
  resta pagato da ChainIntegrate, ma sotto controllo.
- **B. Un link d'invito riutilizzabile per progetto** ("Registrati a CarTrace"), con un tetto giornaliero e per
  indirizzo IP. Più semplice, ma chiunque abbia il link crea account (e consuma gas) fino al tetto.

In tutti e due i casi l'account ha solo il progetto dell'invito; la pagina degli inviti mostra gli account creati così.

## 8. Google Play, informativa, termini, guida

- **Eliminazione dell'account** (obbligatoria su Google Play per le app che creano account): nell'app, "Elimina il
  mio account" (telefono amministratore, impronta), e una pagina del sito per chiederla senza l'app. Che cosa
  significa, da scrivere nell'informativa: tutte le chiavi tolte dall'account (che resta nel registro pubblico, ma
  nessuno può più usarlo), i dati del servizio cancellati (elenco degli account, progetti), il profilo e l'immagine
  tolti dal nodo IPFS; i registri pubblici dei progetti non si cancellano.
- **Sicurezza dei dati**: si aggiungono nome (profilo), foto (immagine del profilo, facoltativa), e la creazione
  dell'account nell'app ("Nome utente e altra autenticazione": chiave del dispositivo); il link per l'eliminazione.
- **Dettagli di accesso per i revisori**: l'account dimostrativo resta; la creazione si mostra con un codice di
  invito dimostrativo riutilizzabile, limitato e solo per gli indirizzi dei revisori? Da decidere (probabilmente
  basta l'account dimostrativo per la parte "account esistente" e la descrizione per la creazione).
- **Informativa e termini**: la creazione dal telefono, il file di recupero, l'eliminazione, gli inviti dei
  progetti (chi riceve cosa); la data `UPRequest.TERMS` nuova.
- **Guida**: un percorso "solo telefono" (sezioni nuove), il file di recupero, aggiungere un computer dal telefono.

## 9. Le tappe

1. **App 0.2.0 (+ servizio)**: creazione dal telefono con il codice scritto a mano, file di recupero obbligatorio,
   termini, eliminazione dell'account (app e pagina del sito); informativa, termini e dichiarazioni Play aggiornati.
   Prova con un account di prova e un invito "solo CarTrace".
2. **App 0.2.x + estensione 0.7.x**: telefono nuovo dal file di recupero; il telefono amministratore autorizza un
   computer o un altro telefono (QR); revoca dall'app.
3. **App Links**: `/invito`, `assetlinks.json`, la pagina per chi non ha l'app.
4. **Inviti dei progetti** (punto 7): sospesa, da definire (decisione 4).

## 10. Decisioni del maintainer (22 dicembre 2026)

1. File di recupero **obbligatorio** alla creazione dal telefono: **sì**.
2. Telefono **amministratore** alla creazione: **sì**.
3. **Eliminare l'account** (punto 8): **come proposto**: tutte le chiavi tolte dall'account, i dati del servizio
   cancellati, profilo e immagine tolti dal nodo IPFS; ciò che è nel registro pubblico resta, ma nessuno può più
   usarlo, e l'informativa lo dice.
4. Inviti per molti privati: la direzione è **A** (chiesti dal servizio del progetto, con un tetto per progetto), ma
   **da definire più avanti**: per ora gli inviti restano come oggi, creati dal maintainer uno per uno dalla pagina
   degli inviti, così il progetto resta sotto il suo controllo. La tappa 4 non è in programma.
5. **Ordine delle tappe**: come al punto 9 (creazione dal telefono, poi recupero e autorizzazione di un computer,
   poi App Links); la tappa 4 sospesa.
6. **Solo Android**: iPhone resta fuori.

## 11. Com'è fatto nella 0.2.0 (28 dicembre 2026)

- **Creazione**: come ai punti 2-4. Il file di recupero nasce **prima** dell'account (così nessun account resta senza),
  quindi non contiene l'indirizzo dell'account: al recupero lo trova il servizio dall'indirizzo pubblico della chiave.
- **Il recupero non passa mai da ChainIntegrate** (confermato con il maintainer il 28 dicembre): il servizio riceve
  solo l'indirizzo pubblico della chiave di recupero e le operazioni firmate.
- **Recupero su un telefono nuovo**: file e password, poi l'elenco degli altri dispositivi, da spuntare se persi.
- **Eliminazione**: `UPRelay.closeAccount` (tutte le chiavi, anche il delegato di LUKSO, e il profilo), firmata da un
  telefono amministratore; poi il servizio cancella i suoi dati e toglie i file dal nodo IPFS (`finishDeletions`,
  ripetuta finché riesce). Senza l'app: la pagina `/elimina-account/` e il comando `creator.js forget`.
- **File di recupero perso, telefono ancora in mano**: l'app ne crea uno nuovo (chiesto dal maintainer il 28 dicembre). Il
  telefono autorizza la nuova chiave (finestra di conferma, `addRecovery`), poi la nuova chiave toglie la vecchia.
- **Manca ancora**: aggiungere un computer dal telefono (oggi un computer lo autorizza solo un altro computer
  amministratore, quindi chi ha solo il telefono non può ancora aggiungerne uno), revocare dispositivi dall'app, il link
  d'invito che apre l'app.
