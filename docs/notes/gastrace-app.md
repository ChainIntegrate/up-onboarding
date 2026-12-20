# GasTrace nell'app ChainIntegrate Account per Android

Nota per la chat di GasTrace (gas-cylinder-registry), 20 dicembre 2026. Scritta da chi sviluppa ChainIntegrate Account
(repository `ChainIntegrate/up-onboarding`): descrive come l'app apre GasTrace, perché la pagina possa funzionare bene
anche lì. Riferimenti: `android/README.md` e `docs/integration.md` del repository up-onboarding.

## Cosa è l'app

Oltre all'estensione per il computer, i clienti hanno ora l'app **ChainIntegrate Account per Android** (versione
0.1.7). Il telefono ha una sua chiave, collegata all'account con il QR dell'estensione, come accesso o come
amministratore. La pagina iniziale dell'app mostra un'icona per ogni progetto attivato per l'account; GasTrace apre
`https://gastrace.chainintegrate.it/` **dentro l'app**, in un browser interno (Android System WebView, cioè Chrome per
Android).

## Cosa resta uguale all'estensione

- L'account si presenta alla pagina **come l'estensione**: EIP-6963, `rdns` `it.chainintegrate.account`, nome
  "ChainIntegrate Account", annunciato subito all'apertura della pagina (anche dentro la finestra di 1,2 secondi di
  `findExtension`). Nessun `window.ethereum` né `window.lukso`.
- Gli stessi metodi: `eth_requestAccounts`, `eth_accounts`, `eth_chainId`, `personal_sign`, `eth_signTypedData_v4`,
  `eth_sendTransaction` e le letture della rete (tramite il servizio degli account, `/api/rpc`).
- Le **stesse regole**, dallo stesso catalogo (`shared/catalog.js`): le richieste EIP-712 del proprietario
  (`SetOperator`, `SetData` con i `dataValues`, `TransferOwnership`…) sono descritte con le stesse parole e
  rifiutate negli stessi casi. Le richieste del proprietario si confermano **solo da un dispositivo amministratore**:
  un telefono collegato come "accesso" viene rifiutato (`admin_only`), come un computer in accesso.
- La conferma avviene nella **finestra di conferma dell'app**, una schermata a sé sopra il sito, poi con impronta,
  volto o PIN. La pagina riceve la firma esattamente come dall'estensione.

## Cosa cambia nel browser interno

1. **La pagina può essere chiusa da Android in background.** Se l'app resta in standby, Android può chiudere la
   pagina per liberare memoria; alla riapertura la pagina riparte da zero. Quello che GasTrace tiene **solo in
   memoria** si perde: in particolare la **password dei dati**, che oggi la pagina dimentica alla chiusura o dopo 30
   minuti senza uso. Per il cliente sembra che "l'app chieda la password ogni volta".
   Restano invece, per ogni sito: cookie, `localStorage` e IndexedDB. `sessionStorage` si perde con la pagina.
   *Da decidere qui:* un'opzione del tipo "Ricorda la password dei dati su questo dispositivo per N ore", per esempio
   con la chiave dei dati cifrata da una chiave WebCrypto non esportabile in IndexedDB, che scade dopo N ore. È una
   scelta di sicurezza vostra: chi ha il telefono sbloccato in quelle ore vedrebbe i dati.
2. **Testi che nominano l'estensione.** Nell'app non c'è un'estensione. Da rendere neutri, per esempio:
   - `confirmInExtension`: "Conferma nella finestra dell'estensione…" → "Conferma nella finestra di ChainIntegrate
     Account…" (EN "Confirm in the ChainIntegrate Account window…");
   - `noExtension`: "Non trovo l'estensione ChainIntegrate Account in questo browser." → "Non trovo ChainIntegrate
     Account (l'estensione sul computer o l'app sul telefono)."; il pulsante "Installa l'estensione" ha senso solo sul
     computer.
3. **Dialoghi, file e download** funzionano (dall'app 0.1.7): `alert`, `confirm` e `prompt` appaiono come finestre del
   telefono; "Scegli file" apre il selettore di Android; i download vanno nella cartella Download del telefono. Un file
   creato dalla pagina (come i CSV di "Scarica dati") viene salvato se è un link `blob:` o `data:` con l'attributo
   `download` (cliccato o con `a.click()`), fino a 20 MB. Un link `https` scaricabile passa dal gestore dei download di
   Android, con i cookie del sito.
4. **Navigazione.** Dentro l'app restano solo i siti dei progetti ChainIntegrate; ogni altro link si apre nel
   browser del telefono. `window.open` e `target="_blank"` aprono nella stessa schermata.
5. **Schermo.** Larghezza da telefono; in alto c'è una barra dell'app con il nome del progetto e il pulsante di
   chiusura. Le pagine si vedono come in Chrome su Android.

## I progetti assegnati agli account

ChainIntegrate sceglie per ogni account quali progetti vede (pagina inviti, dal 18 dicembre). L'app mostra solo
quelli; il servizio degli account rifiuta le operazioni del relay dei progetti non assegnati. Le richieste firmate
di GasTrace vanno al **vostro relayer** e non passano dal servizio: per rifiutare un account senza GasTrace anche
lì, il vostro server può chiedere `POST https://account.chainintegrate.it/api/account/check { address }` (con la
chiave del progetto, come fa CarTrace): la risposta ora contiene `projects` (`null` = tutti i progetti; altrimenti
l'elenco, dove GasTrace è `"gas-cylinders"`).

## Cosa non cambia

L'app degli autisti di GasTrace resta la vostra, con la sua chiave: ChainIntegrate Account non la sostituisce.
