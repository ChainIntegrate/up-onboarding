# CarTrace nell'app ChainIntegrate Account per Android

Nota per la chat di MyCarBook / CarTrace (MyCarBookService), 20 dicembre 2026. Scritta da chi sviluppa ChainIntegrate
Account (repository `ChainIntegrate/up-onboarding`): descrive come l'app apre CarTrace, perché la pagina possa
funzionare bene anche lì. Riferimenti: `android/README.md` e `docs/integration.md` del repository up-onboarding.

## Cosa è l'app

Oltre all'estensione per il computer, i clienti hanno ora l'app **ChainIntegrate Account per Android** (versione
0.1.7). Il telefono ha una sua chiave, collegata all'account con il QR dell'estensione, come accesso o come
amministratore. La pagina iniziale dell'app mostra un'icona per ogni progetto attivato per l'account; l'icona di
CarTrace apre **`https://cartrace.chainintegrate.it/app/`**, l'app per i privati (la radice del sito è la pagina
operatore di ChainIntegrate), **dentro l'app**, in un browser interno (Android System WebView, cioè Chrome per Android).

## Cosa resta uguale all'estensione

- L'account si presenta alla pagina **come l'estensione**: EIP-6963, `rdns` `it.chainintegrate.account`, nome
  "ChainIntegrate Account", annunciato subito all'apertura della pagina. Nessun `window.ethereum` né `window.lukso`.
- Gli stessi metodi: `eth_requestAccounts`, `eth_accounts`, `eth_chainId`, `personal_sign`, `eth_signTypedData_v4`,
  `eth_sendTransaction` e le letture della rete (tramite il servizio degli account, `/api/rpc`).
- Le **stesse regole** dallo stesso catalogo (`shared/catalog.js`):
  - l'accesso "Sign in to CarTrace." (EIP-4361, fino a 7 giorni da `Issued At`);
  - sul registro dei veicoli `0x7dEba0721335F97c25A48ad86bB4717B1E2c8Bd4`: `mint`, `updateRecord`, `logEntry`,
    `cancelTransferOffer` da qualunque dispositivo dell'account; `offerTransfer` e `acceptTransfer` **solo da un
    dispositivo amministratore**: un telefono collegato come "accesso" viene rifiutato (`admin_only`). Un privato che
    vuole cedere o ricevere un'auto dal telefono deve collegarlo come amministratore, oppure farlo dal computer;
  - i controlli sulla rete: l'auto è dell'account, l'offerta è per l'account, il **limite delle 10 auto** del libretto
    gratuito (salvo un registro attivo della factory `0x0680Cb113E7A11513E60fA970081bEC95D33C5E7`);
  - le richieste EIP-712 dei registri delle officine, solo da un dispositivo amministratore.
- Le operazioni passano dal **relay del servizio degli account**, che paga il gas, come con l'estensione.
- La conferma avviene nella **finestra di conferma dell'app**, una schermata a sé sopra il sito, poi con impronta,
  volto o PIN. La pagina riceve la firma o il riferimento dell'operazione esattamente come dall'estensione.

## Cosa cambia nel browser interno

1. **La pagina può essere chiusa da Android in background.** Se l'app resta in standby, Android può chiudere la
   pagina per liberare memoria; alla riapertura la pagina riparte da zero. Quello che la pagina tiene **solo in
   memoria** o in `sessionStorage` si perde (per esempio una sessione d'accesso tenuta solo lì: il cliente dovrebbe
   rifare l'accesso). Restano invece cookie, `localStorage` e IndexedDB. Se l'accesso a CarTrace vale 7 giorni,
   conviene che la sessione stia in un cookie o in `localStorage`, così sopravvive allo standby.
2. **Testi che nominano l'estensione.** Nell'app non c'è un'estensione: dove la pagina dice "conferma nella finestra
   dell'estensione" o "installa l'estensione", meglio testi neutri ("Conferma nella finestra di ChainIntegrate
   Account…"; "Non trovo ChainIntegrate Account: l'estensione sul computer o l'app sul telefono").
3. **Dialoghi, file e download** funzionano (dall'app 0.1.7): `alert`, `confirm` e `prompt` appaiono come finestre del
   telefono; "Scegli file" (foto, documenti) apre il selettore di Android; i download vanno nella cartella Download del
   telefono. Un file creato dalla pagina viene salvato se è un link `blob:` o `data:` con l'attributo `download`
   (cliccato o con `a.click()`), fino a 20 MB; un link `https` scaricabile passa dal gestore dei download di Android,
   con i cookie del sito.
4. **Navigazione.** Dentro l'app restano solo i siti dei progetti ChainIntegrate; ogni altro link si apre nel
   browser del telefono. `window.open` e `target="_blank"` aprono nella stessa schermata.
5. **Schermo.** Larghezza da telefono; in alto c'è una barra dell'app con il nome del progetto e il pulsante di
   chiusura.

## I progetti assegnati agli account

ChainIntegrate sceglie per ogni account quali progetti vede (pagina inviti, dal 18 dicembre). L'app mostra solo
quelli; il servizio degli account rifiuta le operazioni del relay dei progetti non assegnati. La risposta di
`POST https://account.chainintegrate.it/api/account/check { address }`, che CarTrace usa già, ora contiene anche
`projects` (`null` = tutti i progetti; altrimenti l'elenco, dove CarTrace è `"cartrace"`): il vostro backend può
rifiutare un account che non ha CarTrace anche per ciò che non passa dal relay (le richieste firmate inviate dal
vostro relayer).
