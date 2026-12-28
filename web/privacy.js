// The privacy notice of the ChainIntegrate Account extension and of the account service (privacy.html).
// Modelled on Cross_Chain's UP Wallet notice (up-wallet-app-privacy.html): same controller, contacts, log retention
// and rights. Static text only: every string below is written in this file, none comes from outside.
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  let LANG = SiteUI.initialLang();
  const TG = `<a href="https://t.me/Simone_1977_2" target="_blank" rel="noopener">Telegram</a>`;
  const LI = `<a href="https://www.linkedin.com/company/chainintegrate" target="_blank" rel="noopener">LinkedIn</a>`;
  const ME = `<a href="https://www.linkedin.com/in/simone-cavalletti" target="_blank" rel="noopener">Simone Cavalletti</a>`;
  const I18N = {
    it: {
      pageTitle: "Informativa sulla privacy — ChainIntegrate Account",
      h1: "Informativa sulla privacy",
      subtitle: "Ultimo aggiornamento: 28 dicembre 2026 (estensione 0.7.2, app per Android 0.1.11). Riguarda l'estensione ChainIntegrate Account, l'app ChainIntegrate Account per Android e il servizio degli account su account.chainintegrate.it. Le condizioni d'uso sono nei <a href=\"termini.html\">termini di servizio</a>.",
      langToggleBtn: "English",
      s1t: "1 · In breve",
      s1: `<ul>
        <li><b>La tua chiave resta sul tuo computer.</b> L'estensione crea la chiave del tuo accesso sul computer e la conserva solo cifrata. ChainIntegrate non la riceve e non ne ha una copia. La copia di backup è un file che salvi tu, protetto da una password che scegli tu.</li>
        <li><b>Sul telefono, lo stesso</b>: l'app per Android crea una chiave sua, che resta nel telefono protetta dalla tua impronta, dal volto o dal PIN, senza copie (punto 8).</li>
        <li><b>Nessuna password viene mandata a nessuno</b>, nemmeno a ChainIntegrate.</li>
        <li><b>Il profilo è pubblico e permanente.</b> Nome, descrizione, immagine e nomi dei computer vengono scritti in un registro pubblico (la blockchain LUKSO e il sistema di archiviazione IPFS): chiunque può leggerli, e anche dopo una modifica le versioni precedenti restano consultabili. È pubblico anche che l'account è stato creato tramite ChainIntegrate.</li>
        <li>Nessuna pubblicità, nessun tracciamento, nessuna statistica d'uso.</li>
      </ul>`,
      s2t: "2 · Chi è il titolare",
      s2: `Il titolare del trattamento è <b>${ME}</b>, che offre servizi di integrazione dati e blockchain con il nome <b>ChainIntegrate</b>: sviluppa l'estensione e gestisce il sito account.chainintegrate.it e il servizio degli account. Contatti per la privacy e per ogni richiesta: e-mail <b>info@chainintegrate.it</b>; anche ${TG} e la pagina ${LI} di ChainIntegrate. Non è stato nominato un responsabile della protezione dei dati (non è obbligatorio per questa attività).`,
      s3t: "3 · Cosa resta sul tuo computer",
      s3: `Nella memoria dell'estensione, sul computer:<ul>
        <li>la chiave del tuo accesso, solo cifrata (con il blocco del computer o con la password che hai scelto), e il suo indirizzo pubblico (il "codice del dispositivo");</li>
        <li>l'indirizzo del tuo account, il nome del profilo, una miniatura dell'immagine, il nome del computer, la data dell'ultimo controllo della copia di backup e l'elenco dei computer dell'account visto l'ultima volta (per avvisarti dei cambiamenti);</li>
        <li>i siti dei progetti ChainIntegrate a cui hai collegato l'account (si scollegano dalla pagina dell'estensione);</li>
        <li>la lingua e il tema scelti.</li>
      </ul>Restano sul computer: si cancellano con "Togli l'accesso da questo computer" o disinstallando l'estensione. Alcuni di questi dati (indirizzo dell'account, codice del dispositivo, nomi) passano anche dal servizio, nei casi del punto 4. La copia di backup è un file che salvi dove vuoi tu: non passa da ChainIntegrate. Meglio non tenerla in una cartella sincronizzata o sullo stesso computer.`,
      s4t: "4 · Cosa riceve ChainIntegrate, e perché",
      s4: `<ul>
        <li><b>Quando crei l'account</b>: il codice di invito, il nome, la descrizione e l'immagine del profilo, il nome del computer, il codice del dispositivo, la data dei termini di servizio che hai accettato e la firma della richiesta. Servono a creare l'account, che hai chiesto (base giuridica: esecuzione del servizio richiesto, art. 6.1.b GDPR). Il profilo e il nome del computer vengono scritti nel registro pubblico (punto 5).</li>
        <li><b>Quando ripristini l'accesso o aggiungi un computer</b>: il codice del dispositivo, per trovare l'account a cui appartiene, e poi i dati pubblici dell'account (profilo, computer e loro nomi). Base: esecuzione del servizio.</li>
        <li><b>Quando modifichi l'account</b> (profilo, nome del computer, computer autorizzati o revocati) <b>o confermi un'operazione</b> su un sito di un progetto ChainIntegrate: l'indirizzo dell'account, il codice del dispositivo, l'operazione firmata e, per il profilo, il nuovo profilo da salvare. Il servizio la controlla e la invia, e annota account, codice del dispositivo, tipo di operazione, riferimento e data: servono ai limiti d'uso, a non ripetere due volte la stessa richiesta e a rispondere a una tua segnalazione. Base: esecuzione del servizio e legittimo interesse alla sicurezza del servizio (art. 6.1.f).</li>
        <li><b>A ogni apertura</b>: l'estensione chiede al sito l'ultima versione disponibile e l'elenco delle impronte dei suoi file, per controllare di non essere stata modificata. Base: legittimo interesse alla sicurezza.</li>
        <li><b>L'indirizzo IP</b>: il servizio lo usa per limitare le richieste ripetute, solo in memoria, per al massimo due minuti, senza salvarlo; il server web lo registra come per ogni sito (punto 6). Base: legittimo interesse alla sicurezza.</li>
      </ul>Non usiamo i dati per altri scopi, non li vendiamo e non facciamo profilazione.`,
      s5t: "5 · Cosa diventa pubblico",
      s5: `Il servizio scrive nel registro pubblico LUKSO, e archivia su IPFS (sul nodo di ChainIntegrate, ipfs.chainintegrate.it):<ul>
        <li>il nome, la descrizione e l'immagine del profilo, a ogni creazione o modifica;</li>
        <li>il codice di ogni dispositivo e il nome del computer, con i suoi permessi sull'account.</li>
      </ul>Questi dati sono pubblici e permanenti: non si possono cancellare dal registro, nemmeno da ChainIntegrate. Possono essere letti e mostrati da chiunque, per esempio da Universal Everything (il visualizzatore di profili di LUKSO) o dal suo indice dei profili, e copiati da altri nodi IPFS. Su richiesta ChainIntegrate smette di conservare sul proprio nodo IPFS le versioni precedenti del profilo, ma non può farle sparire dalle copie altrui.<br><br>
      È pubblico anche <b>che l'account è stato creato tramite ChainIntegrate</b>: chiunque, dal registro, può ricostruire l'elenco degli account creati dal servizio e vedere quanto vengono usati. Se preferisci discrezione, scegli un nome di profilo neutro e nessuna immagine.<br><br>
      Non inserire dati che vuoi tenere riservati: niente indirizzo di casa, telefono personale o documenti, e nei <b>nomi dei computer</b> niente nomi di persone (meglio «Computer ufficio» che «Portatile di Mario Rossi»).`,
      s6t: "6 · Cosa conserva ChainIntegrate, e per quanto",
      s6: `<ul>
        <li>Per ogni codice di invito: un'impronta del codice (non il codice stesso), le date, una nota scritta da ChainIntegrate per riconoscerlo e l'indirizzo dell'account creato.</li>
        <li>Per ogni account creato: data e ora, indirizzo dell'account, identificativo della transazione, codici dei dispositivi e data dei termini accettati. Servono a ritrovare l'account dopo un ripristino o da un nuovo computer.</li>
        <li>Il registro delle operazioni inviate (punto 4) e le impronte delle richieste di profilo già servite.</li>
      </ul>Questi dati restano finché il servizio è attivo; se il servizio chiude, vengono cancellati entro 12 mesi. Una copia di sicurezza notturna, sullo stesso server, è conservata 30 giorni.
      <ul>
        <li>I registri tecnici del server (eventi del servizio, che possono contenere l'indirizzo e il nome di un profilo) e quelli del server web (indirizzo IP di chi apre il sito) servono alla sicurezza e sono conservati al massimo 30 giorni.</li>
      </ul>Il nome, la descrizione e l'immagine non vengono conservati dal servizio fuori dal registro pubblico e dal nodo IPFS (punto 5).`,
      s7t: "7 · Con chi parlano l'estensione e il servizio",
      s7: `<ul>
        <li><b>L'estensione</b> si collega ad account.chainintegrate.it. Sulle pagine dei progetti ChainIntegrate (per esempio gastrace.chainintegrate.it) si fa trovare dalla pagina; il sito vede l'indirizzo del tuo account solo dopo che lo hai collegato, e riceve solo ciò che confermi tu nella finestra dell'estensione. Per quelle pagine legge la rete pubblica tramite il servizio, dal nodo di ChainIntegrate (queste letture non vengono registrate); solo se non risponde, dal nodo pubblico di LUKSO (rpc.mainnet.lukso.network), che in quel caso vede l'indirizzo IP. Su ogni altro sito l'estensione non fa nulla.</li>
        <li><b>Il nome e l'immagine del profilo</b> che l'estensione e l'app mostrano li legge il servizio dal registro pubblico e dal nodo IPFS di ChainIntegrate, e restano salvati sul dispositivo: nessun altro sito vede il tuo indirizzo IP per mostrarli. Il link "Vedi il tuo profilo pubblico" apre Universal Everything nel browser, solo se lo premi.</li>
        <li><b>Chrome Web Store</b> e <b>Google Play</b> (Google), da cui installi e aggiorni l'estensione e l'app: vedono il tuo account Google, l'indirizzo IP e il dispositivo, secondo l'informativa di Google. Se l'app è nel test di Google Play, il tuo indirizzo e-mail Google lo inserisce ChainIntegrate nell'elenco dei tester, su tua richiesta.</li>
        <li><b>GitHub</b> (GitHub, Inc., USA), se scarichi l'estensione da cartella o l'app dal sito: vede l'indirizzo IP di chi scarica, secondo la sua informativa.</li>
        <li><b>Telegram</b> (Telegram Messenger Inc.), solo se scrivi all'assistenza su Telegram: vede quello che scrivi e il tuo profilo Telegram, secondo la sua informativa. Puoi sempre usare l'e-mail.</li>
        <li><b>Il servizio</b> gira su un server in affitto presso un fornitore di hosting, che lo custodisce per conto di ChainIntegrate senza accedere ai dati. Usa il nodo LUKSO e il nodo IPFS di ChainIntegrate, e il punto di accesso IPFS di LUKSO per rendere visibile subito un nuovo profilo: questi vedono l'indirizzo IP del server, non il tuo.</li>
        <li><b>La posta elettronica</b> del servizio manda avvisi tecnici solo a ChainIntegrate (servizio fermo, saldo basso, accessi alla pagina degli inviti): non contiene i tuoi dati.</li>
      </ul>`,
      s8t: "8 · L'app ChainIntegrate Account per Android",
      s8: `<ul>
        <li><b>Cosa resta sul telefono.</b> La chiave del telefono, creata dall'app: è cifrata con una chiave del sistema Android (Android Keystore, nell'hardware sicuro del telefono quando c'è), che funziona solo dopo la tua impronta, il volto o il PIN, a ogni firma. Non viene mai inviata, mostrata o copiata, e i dati dell'app sono esclusi dal backup di Android: disinstallare l'app o cancellarne i dati elimina la chiave (il telefono si revoca dall'estensione e si collega di nuovo). Restano inoltre l'indirizzo dell'account, i siti dei progetti a cui l'hai collegato e la lingua.</li>
        <li><b>Il collegamento al tuo account.</b> Quando inquadri il QR mostrato dall'estensione, l'app manda al servizio il codice del telefono (l'indirizzo pubblico della sua chiave), firmato con la chiave. Il servizio lo tiene solo in memoria, al massimo 5 minuti, perché l'estensione lo ritiri; non lo salva e non lo registra. Poi l'app chiede al servizio l'account del telefono e i suoi dati pubblici (nome del profilo, ruolo del telefono), come per un computer (punto 4). Il codice del telefono e il nome che gli dai nell'estensione diventano pubblici come quelli dei computer (punto 5).</li>
        <li><b>I siti dei progetti nell'app.</b> L'app apre solo i siti dei progetti ChainIntegrate, come l'estensione: un sito vede l'indirizzo del tuo account solo dopo che hai confermato il collegamento, e legge la rete pubblica tramite il servizio (letture non registrate) o, se non risponde, dal nodo pubblico di LUKSO, che vede l'indirizzo IP. Ogni altro link si apre nel browser del telefono, senza l'account. I siti dei progetti, come ogni sito, ricevono dal telefono le normali richieste web (e l'indirizzo IP).</li>
        <li><b>I permessi.</b> Solo la connessione a internet. L'app non ha il permesso della fotocamera: il QR lo legge lo scanner di Google Play services, che le passa solo il testo del codice (lo scanner segue l'informativa di Google e le manda dati diagnostici: modello del telefono, versione di Android, errori). Nessun accesso a posizione, contatti, microfono o notifiche, e nessun permesso di installare app. Ai file l'app non accede da sola: un file lo scegli tu, con il selettore di Android, quando un sito dei progetti chiede di caricarlo, e quello che scarichi va nella cartella Download.</li>
        <li><b>Gli aggiornamenti.</b> All'apertura l'app chiede al servizio qual è l'ultima versione. "Aggiorna" scarica il nuovo file dell'app con il browser del telefono da GitHub (GitHub, Inc., USA), che vede l'indirizzo IP, come per il primo scaricamento. Se hai installato l'app da Google Play, il pulsante apre la pagina dell'app nel Play Store, che la aggiorna.</li>
        <li><b>La verifica dell'identità con la carta d'identità elettronica</b> (facoltativa, solo per gli account a cui ChainIntegrate l'ha attivata). La fa UP CIE Link, un altro servizio di ChainIntegrate, con la sua <a href="https://up-cie-link.chainintegrate.it/privacy" target="_blank" rel="noopener">informativa</a>: lì trovi quali dati legge dalla carta, cosa conserva e cosa diventa pubblico. L'app fa solo da tramite:<ul>
          <li>salva nella cartella Download il testo da firmare, che contiene l'indirizzo del tuo account, e apre CieSign, l'app dell'Istituto Poligrafico e Zecca dello Stato in cui lo scegli e lo firmi. Il PIN della carta lo scrivi in CieSign: la nostra app non lo vede. CieSign segue la sua informativa;</li>
          <li>se condividi il file firmato con la nostra app, lo tiene nella propria memoria riservata e lo allega alla pagina di UP CIE Link, che lo riceve quando premi «Invia il file firmato». <b>Quel file contiene il tuo nome, il cognome e il codice fiscale.</b> L'app non lo legge e non lo manda ad altri. Lo elimina quando chiudi la verifica dopo averlo consegnato o quando ne inizi una nuova; dopo 15 minuti non lo usa più e lo elimina alla prima apertura dell'app;</li>
          <li>le copie nella cartella Download o in CieSign restano finché non le cancelli tu: ti consigliamo di farlo a verifica finita;</li>
          <li>nella pagina "Account" l'app mostra se la verifica è valida e fino a quando, leggendolo dal registro pubblico.</li>
        </ul>Base giuridica per la parte svolta dall'app: esecuzione del servizio che hai chiesto (art. 6.1.b GDPR). La verifica è solo per persone maggiorenni.</li>
        <li>Nessuna pubblicità, nessun tracciamento, nessuna statistica d'uso, nemmeno nell'app.</li>
      </ul>`,
      s9t: "9 · Cosa garantisce il codice, e cosa no",
      s9: `Il codice dell'estensione e del servizio è pubblico (link qui sotto). Le garanzie di questa informativa (la chiave non lascia il computer, nessuna password viene inviata) valgono per l'estensione pubblicata: a ogni apertura controlla che i suoi file siano quelli di cui ChainIntegrate pubblica le impronte, e se non lo sono non sblocca l'accesso. Un'estensione installata da altre fonti o modificata non ha queste garanzie: scaricala solo dalla pagina di ChainIntegrate. Lo stesso vale per l'app per Android: è firmata con la chiave di ChainIntegrate (l'impronta del certificato è pubblicata con ogni versione) e Android installa un aggiornamento solo se ha la stessa firma. Il servizio non riceve mai chiavi né password: invia soltanto le operazioni che hai firmato tu, e non può crearne di nuove a tuo nome. ChainIntegrate non ha nessun permesso sul tuo account e non può recuperarlo: per questo la copia di backup è importante.`,
      s10t: "10 · I tuoi diritti",
      s10: `Secondo il Regolamento UE 2016/679 (GDPR) puoi chiedere l'accesso ai dati che ti riguardano conservati da ChainIntegrate (punto 6), la loro rettifica o cancellazione, la limitazione del trattamento, o opporti al trattamento basato sul legittimo interesse, scrivendo a info@chainintegrate.it (indica l'indirizzo del tuo account, così possiamo trovarli). Rispondiamo entro un mese. I dati scritti nel registro pubblico (punto 5) non si possono cancellare né modificare, da nessuno: per questo ti chiediamo di non inserirvi dati riservati. Puoi anche presentare reclamo al Garante per la protezione dei dati personali (garanteprivacy.it).`,
      s11t: "11 · Minori e modifiche",
      s11: `Il servizio è pensato per aziende, professionisti e persone maggiorenni: non è per chi ha meno di 18 anni. Se questa informativa cambia, cambia la data in alto e l'estensione lo segnala; le versioni precedenti restano nella cronologia del repository.`,
      footerHtml: `ChainIntegrate · <a href="index.html">Crea il tuo account</a> · <a href="termini.html">Termini di servizio</a> · Assistenza: info@chainintegrate.it, ${TG} · <a href="https://github.com/ChainIntegrate/up-onboarding" target="_blank" rel="noopener">Codice sorgente</a>`,
    },
    en: {
      pageTitle: "Privacy policy — ChainIntegrate Account",
      h1: "Privacy policy",
      subtitle: "Last updated: 28 December 2026 (extension 0.7.2, Android app 0.1.11). Covers the ChainIntegrate Account extension, the ChainIntegrate Account app for Android and the account service at account.chainintegrate.it. The conditions of use are in the <a href=\"termini.html\">terms of service</a>.",
      langToggleBtn: "Italiano",
      s1t: "1 · In short",
      s1: `<ul>
        <li><b>Your key stays on your computer.</b> The extension creates your access's key on the computer and keeps it only encrypted. ChainIntegrate never receives it and has no copy. The backup copy is a file you save, protected by a password you choose.</li>
        <li><b>On the phone, the same</b>: the Android app makes a key of its own, which stays in the phone guarded by your fingerprint, face or PIN, with no copies (section 8).</li>
        <li><b>No password is sent to anyone</b>, ChainIntegrate included.</li>
        <li><b>The profile is public and permanent.</b> Name, description, picture and the computers' names are written to a public record (the LUKSO blockchain and the IPFS storage system): anyone can read them, and after a change the earlier versions can still be read. It is also public that the account was created through ChainIntegrate.</li>
        <li>No ads, no tracking, no usage statistics.</li>
      </ul>`,
      s2t: "2 · Who is responsible",
      s2: `The controller is <b>${ME}</b>, who offers data and blockchain integration services as <b>ChainIntegrate</b>: he develops the extension and runs the site account.chainintegrate.it and the account service. Contact for privacy and any request: e-mail <b>info@chainintegrate.it</b>; also ${TG} and ChainIntegrate's ${LI} page. No data protection officer has been appointed (not required for this activity).`,
      s3t: "3 · What stays on your computer",
      s3: `In the extension's storage, on the computer:<ul>
        <li>your access's key, only encrypted (with the computer's lock or the password you chose), and its public address (the "device code");</li>
        <li>your account's address, the profile's name, a thumbnail of the picture, the computer's name, the date the backup copy was last checked and the list of the account's computers as last seen (to tell you about changes);</li>
        <li>the ChainIntegrate project sites you connected the account to (disconnected from the extension's page);</li>
        <li>the language and theme you chose.</li>
      </ul>They stay on the computer: they are deleted with "Remove the access from this computer" or by uninstalling the extension. Some of them (the account's address, the device code, names) also go through the service, in the cases of section 4. The backup copy is a file you save wherever you like: it does not go through ChainIntegrate. Better not to keep it in a synced folder or on the same computer.`,
      s4t: "4 · What ChainIntegrate receives, and why",
      s4: `<ul>
        <li><b>When you create the account</b>: the invitation code, the profile's name, description and picture, the computer's name, the device code, the date of the terms of service you accepted and the request's signature. They are used to create the account you asked for (legal basis: performing the service requested, Art. 6.1.b GDPR). The profile and the computer's name are written to the public record (section 5).</li>
        <li><b>When you restore the access or add a computer</b>: the device code, to find the account it belongs to, then the account's public data (profile, computers and their names). Basis: performing the service.</li>
        <li><b>When you change the account</b> (profile, computer's name, computers authorized or revoked) <b>or confirm an operation</b> on a ChainIntegrate project's site: the account's address, the device code, the signed operation and, for the profile, the new profile to store. The service checks and sends it, and notes account, device code, kind of operation, reference and date: for the usage limits, to never serve the same request twice and to answer a report of yours. Basis: performing the service and the legitimate interest in its security (Art. 6.1.f).</li>
        <li><b>Each time it opens</b>: the extension asks the site for the latest version and the list of its files' fingerprints, to check it has not been modified. Basis: legitimate interest in security.</li>
        <li><b>The IP address</b>: the service uses it to limit repeated requests, in memory only, for at most two minutes, without storing it; the web server logs it as for any site (section 6). Basis: legitimate interest in security.</li>
      </ul>The data is used for nothing else, never sold, and there is no profiling.`,
      s5t: "5 · What becomes public",
      s5: `The service writes to LUKSO's public record, and stores on IPFS (on ChainIntegrate's node, ipfs.chainintegrate.it):<ul>
        <li>the profile's name, description and picture, at each creation or change;</li>
        <li>each device's code and the computer's name, with its permissions on the account.</li>
      </ul>This data is public and permanent: it cannot be deleted from the record, by ChainIntegrate either. Anyone can read and show it, for example Universal Everything (LUKSO's profile viewer) or its profile index, and other IPFS nodes can copy it. On request ChainIntegrate stops keeping the profile's earlier versions on its own IPFS node, but cannot remove other people's copies.<br><br>
      It is also public <b>that the account was created through ChainIntegrate</b>: from the record anyone can rebuild the list of the accounts the service created and see how much they are used. If you prefer discretion, choose a neutral profile name and no picture.<br><br>
      Do not enter data you want to keep private: no home address, personal phone or documents, and no people's names in the <b>computers' names</b> (“Office computer” rather than “Mario Rossi's laptop”).`,
      s6t: "6 · What ChainIntegrate keeps, and for how long",
      s6: `<ul>
        <li>For each invitation code: a fingerprint of the code (not the code itself), the dates, a note written by ChainIntegrate to recognise it and the address of the account created.</li>
        <li>For each account created: date and time, the account's address, the transaction identifier, the device codes and the date of the terms accepted. They are used to find the account again after a restore or from a new computer.</li>
        <li>The log of the operations sent (section 4) and the fingerprints of the profile requests already served.</li>
      </ul>This data is kept while the service runs; if the service closes, it is deleted within 12 months. A nightly safety copy, on the same server, is kept for 30 days.
      <ul>
        <li>The server's technical logs (the service's events, which may contain a profile's address and name) and the web server's logs (the IP address of whoever opens the site) serve security and are kept for at most 30 days.</li>
      </ul>The name, description and picture are not kept by the service outside the public record and the IPFS node (section 5).`,
      s7t: "7 · Who the extension and the service talk to",
      s7: `<ul>
        <li><b>The extension</b> connects to account.chainintegrate.it. On ChainIntegrate's project pages (for example gastrace.chainintegrate.it) it lets the page find it; the site sees your account's address only after you connect it, and receives only what you confirm in the extension's window. For those pages it reads the public network through the service, from ChainIntegrate's node (these readings are not logged); only when that does not answer, from LUKSO's public node (rpc.mainnet.lukso.network), which then sees the IP address. On any other site the extension does nothing.</li>
        <li><b>The profile's name and picture</b> that the extension and the app show are read by the service from the public register and from ChainIntegrate's IPFS node, and are kept on the device: no other site sees your IP address to show them. The "See your public profile" link opens Universal Everything in the browser, only if you press it.</li>
        <li><b>Chrome Web Store</b> and <b>Google Play</b> (Google), where you install and update the extension and the app: they see your Google account, the IP address and the device, under Google's privacy policy. While the app is in Google Play's test, ChainIntegrate puts your Google e-mail address on the testers' list, at your request.</li>
        <li><b>GitHub</b> (GitHub, Inc., USA), if you download the folder version of the extension or the app from the site: it sees the IP address of whoever downloads, under its own policy.</li>
        <li><b>Telegram</b> (Telegram Messenger Inc.), only if you write to support on Telegram: it sees what you write and your Telegram profile, under its own policy. You can always use e-mail.</li>
        <li><b>The service</b> runs on a server rented from a hosting provider, which keeps it on ChainIntegrate's behalf without accessing the data. It uses ChainIntegrate's LUKSO node and IPFS node, and LUKSO's IPFS access point to make a new profile visible at once: these see the server's IP address, not yours.</li>
        <li><b>The service's e-mail</b> sends technical alerts to ChainIntegrate only (service down, low balance, sign-ins to the invitations page): it holds none of your data.</li>
      </ul>`,
      s8t: "8 · The ChainIntegrate Account app for Android",
      s8: `<ul>
        <li><b>What stays on the phone.</b> The phone's key, made by the app: it is encrypted with a key of the Android system (the Android Keystore, in the phone's secure hardware where there is one), which works only after your fingerprint, face or PIN, at each signature. It is never sent, shown or copied, and the app's data is excluded from Android's backup: uninstalling the app or clearing its data deletes the key (the phone is revoked from the extension and linked again). Also kept: the account's address, the projects' sites you connected it to, and the language.</li>
        <li><b>Linking it to your account.</b> When you scan the QR the extension shows, the app sends the service the phone's code (its key's public address), signed with the key. The service keeps it in memory only, for at most 5 minutes, for the extension to collect; it neither saves nor logs it. Then the app asks the service for the phone's account and its public data (the profile's name, the phone's role), as for a computer (section 4). The phone's code and the name you give it in the extension become public as the computers' do (section 5).</li>
        <li><b>The projects' sites in the app.</b> The app opens only ChainIntegrate's projects' sites, as the extension: a site sees your account's address only after you confirmed connecting it, and reads the public network through the service (readings not logged) or, when it does not answer, from LUKSO's public node, which sees the IP address. Any other link opens in the phone's browser, without the account. The projects' sites, as any site, receive the phone's ordinary web requests (and the IP address).</li>
        <li><b>Permissions.</b> The internet connection only. The app has no camera permission: the QR is read by Google Play services' code scanner, which gives the app only the code's text (the scanner follows Google's privacy policy and sends Google diagnostic data: the phone's model, Android's version, errors). No access to location, contacts, microphone or notifications, and no permission to install apps. The app does not reach files by itself: you choose a file, with Android's chooser, when a project's site asks to upload one, and what you download goes into the Download folder.</li>
        <li><b>Updates.</b> When opened, the app asks the service which is the latest version. "Update" downloads the app's new file with the phone's browser from GitHub (GitHub, Inc., USA), which sees the IP address, as for the first download. If you installed the app from Google Play, the button opens the app's page in the Play Store, which updates it.</li>
        <li><b>Verifying your identity with the Italian electronic identity card</b> (optional, only for the accounts ChainIntegrate enabled it for). It is done by UP CIE Link, another ChainIntegrate service, with its own <a href="https://up-cie-link.chainintegrate.it/privacy" target="_blank" rel="noopener">privacy policy</a>: it says what it reads from the card, what it keeps and what becomes public. The app only passes files along:<ul>
          <li>it saves the text to sign, which holds your account's address, in the Download folder and opens CieSign, the app of the Italian State Mint (Istituto Poligrafico e Zecca dello Stato) in which you choose it and sign it. You type the card's PIN in CieSign: our app does not see it. CieSign follows its own policy;</li>
          <li>if you share the signed file with our app, it keeps it in its private storage and attaches it to UP CIE Link's page, which receives it when you press «Send the signed file». <b>That file holds your name, surname and tax code.</b> The app does not read it and sends it to nobody else. It deletes it when you close the verification after handing it over or when you start a new one; after 15 minutes it no longer uses it, and deletes it the next time the app is opened;</li>
          <li>the copies in the Download folder or in CieSign stay until you delete them: we suggest doing so once the verification is finished;</li>
          <li>on the "Account" page the app shows whether the verification is valid and until when, reading it from the public record.</li>
        </ul>Legal basis for the app's part: performing the service you asked for (Art. 6.1.b GDPR). The verification is for adults only.</li>
        <li>No advertising, no tracking, no usage statistics, in the app either.</li>
      </ul>`,
      s9t: "9 · What the code guarantees, and what it does not",
      s9: `The code of the extension and of the service is public (link below). The guarantees of this policy (the key never leaves the computer, no password is sent) hold for the published extension: each time it opens it checks that its files are the ones whose fingerprints ChainIntegrate publishes, and if they are not it does not unlock the access. An extension installed from elsewhere or modified has none of these guarantees: download it only from ChainIntegrate's page. The same holds for the Android app: it is signed with ChainIntegrate's key (the certificate's fingerprint is published with each version), and Android installs an update only if it carries the same signature. The service never receives keys or passwords: it only sends the operations you signed, and cannot make new ones in your name. ChainIntegrate has no permission on your account and cannot recover it: that is why the backup copy matters.`,
      s10t: "10 · Your rights",
      s10: `Under EU Regulation 2016/679 (GDPR) you can ask for access to the data about you kept by ChainIntegrate (section 6), its correction or deletion, the restriction of its processing, or object to processing based on legitimate interest, by writing to info@chainintegrate.it (give your account's address, so we can find it). We answer within one month. Data written to the public record (section 5) cannot be deleted or changed, by anyone: that is why we ask you not to put private data there. You can also lodge a complaint with the Italian data protection authority (Garante per la protezione dei dati personali, garanteprivacy.it).`,
      s11t: "11 · Minors and changes",
      s11: `The service is meant for companies, professionals and adults: it is not for people under 18. If this policy changes, the date at the top changes and the extension tells you; earlier versions stay in the repository's history.`,
      footerHtml: `ChainIntegrate · <a href="index.html">Create your account</a> · <a href="termini.html">Terms of service</a> · Support: info@chainintegrate.it, ${TG} · <a href="https://github.com/ChainIntegrate/up-onboarding" target="_blank" rel="noopener">Source code</a>`,
    },
  };
  const t = (k) => I18N[LANG][k] ?? I18N.it[k];
  function applyI18n() {
    document.documentElement.lang = LANG;
    document.title = t("pageTitle");
    document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.getAttribute("data-i18n")); });
    document.querySelectorAll("[data-i18n-html]").forEach((el) => { el.innerHTML = t(el.getAttribute("data-i18n-html")); });
    $("langToggle").textContent = t("langToggleBtn");
  }
  $("langToggle").addEventListener("click", () => { LANG = LANG === "it" ? "en" : "it"; SiteUI.saveLang(LANG); applyI18n(); });
  applyI18n();
})();
