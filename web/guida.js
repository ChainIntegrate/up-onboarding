// The guide (guida.html): how to use the ChainIntegrate Account extension, step by step, with the names of its
// buttons as the extension shows them (extension/app.js, confirm.js). For clients who do not use crypto: no crypto
// term in either language (test/e2e.js checks it, as for the client's page).
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  let LANG = SiteUI.initialLang();
  const B = (s) => `<span class="btn">${s}</span>`;

  const I18N = {
    it: {
      langToggleBtn: "English",
      pageTitle: "Guida all'account ChainIntegrate",
      h1: "Guida all'account ChainIntegrate",
      subtitle: "Tutto quello che serve per usare il tuo account: dall'installazione ai servizi di ChainIntegrate, passo per passo.",
      tocTitle: "In questa guida",
      footerHtml: `<a href="https://www.chainintegrate.it" target="_blank" rel="noopener">ChainIntegrate</a> · <a href="./">Crea il tuo account</a> · <a href="termini.html">Termini</a> · <a href="privacy.html">Privacy</a> · Assistenza: <a href="mailto:info@chainintegrate.it">info@chainintegrate.it</a> o <a href="https://t.me/Simone_1977_2" target="_blank" rel="noopener">Telegram</a>`,
      sections: [
        { id: "prima", title: "1. Prima di iniziare", html: `
          <p>Ti servono:</p>
          <ul>
            <li>un <b>computer</b> con Chrome, Edge o Brave (l'estensione non funziona sul telefono: per il telefono c'è l'app per Android, sezione 14, da collegare dopo aver creato l'account; se hai <b>solo il telefono</b>, vai alla sezione 16);</li>
            <li>il <b>codice di invito</b> che ti ha mandato ChainIntegrate (di solito con un link: aprendolo, il codice compare in cima alla pagina);</li>
            <li>un posto sicuro <b>fuori dal computer</b> per la copia di backup: una chiavetta USB, l'archivio documenti dell'azienda.</li>
          </ul>
          <p>L'account è tuo: nessuno, nemmeno ChainIntegrate, può usarlo o recuperarlo al posto tuo. Per questo la copia di backup è obbligatoria.</p>
          <div class="tip"><b>Copia di backup o secondo computer?</b> Sono due cose diverse:
            <ul>
              <li>la <b>copia di backup</b> serve a riportare il tuo accesso su un computer che <b>sostituisce</b> quello di prima: perso, rotto, formattato o reinstallato (sezione 9); la <b>chiavetta di recupero</b> fa rientrare nell'account da un computer nuovo anche senza copia di backup (sezione 15);</li>
              <li>per usare l'account da <b>due postazioni insieme</b> (per esempio ufficio e casa) <b>aggiungi un secondo computer</b>: ognuno ha il suo accesso, il suo nome e la sua copia di backup (sezione 7).</li>
            </ul></div>` },
        { id: "installa", title: "2. Installare l'estensione", html: `
          <ol>
            <li>Dalla pagina <a href="./">Crea il tuo account ChainIntegrate</a> premi ${B("Installa l'estensione")}: si apre la sua pagina sul <b>Chrome Web Store</b> (<a href="https://chromewebstore.google.com/detail/djmmccacningahefoaepjgefdojohmbj" target="_blank" rel="noopener">link diretto</a>).</li>
            <li>Premi ${B("Aggiungi a Chrome")} e conferma con ${B("Aggiungi estensione")}. Vale anche per Brave e per gli altri browser basati su Chrome.</li>
            <li>Si apre la pagina dell'estensione. Per riaprirla in seguito, premi la sua icona nella barra del browser (se non la vedi, è nel menu a forma di puzzle: puoi fissarla).</li>
          </ol>
          <div class="tip"><b>Con Microsoft Edge</b> si usa lo stesso link del Chrome Web Store:
            <ol>
              <li>premi il pulsante dell'estensione (${B("Scarica")} o ${B("Installa estensione")}) e conferma con ${B("Aggiungi estensione")};</li>
              <li>solo se in alto compare la barra «Ora puoi aggiungere estensioni dal Chrome Web Store»: premi prima ${B("Consenti estensioni da altri store")} e poi ${B("Consenti")};</li>
              <li>l'icona è nel menu delle estensioni (il pezzo di puzzle): puoi fissarla nella barra.</li>
            </ol>
            Gli aggiornamenti arrivano dal Chrome Web Store anche in Edge.</div>
          <p>Il browser controlla i file dell'estensione e la aggiorna da solo. Se hai ancora l'estensione installata da una cartella (le versioni prima dello store), toglila prima e passa a quella dello store come spiega la sezione 11.</p>` },
        { id: "accesso", title: "3. Creare l'accesso", html: `
          <ol>
            <li>Nella pagina dell'estensione premi ${B("Inizia: crea il tuo accesso")}.</li>
            <li><b>Proteggi l'accesso su questo computer</b>: con il <b>blocco del computer</b> (impronta, volto o PIN, come per sbloccare il computer) oppure con una <b>password</b>: una frase di almeno 20 caratteri, oppure almeno 14 con maiuscole, minuscole, numeri o simboli, senza ripetizioni o sequenze come 123456. Mentre scrivi, sotto la casella vedi se la password va bene; l'icona a forma di occhio mostra i caratteri. Ti verrà chiesto ogni volta che usi l'account.</li>
            <li>Premi ${B("Continua")}: si apre <b>Crea il tuo account</b> (sezione 4).</li>
          </ol>` },
        { id: "account", title: "4. Creare l'account e la copia di backup", html: `
          <ol>
            <li>In <b>Crea il tuo account</b> scrivi il <b>Codice di invito</b>.</li>
            <li><b>Nome del profilo</b>: solo lettere minuscole, numeri e trattini, da 3 a 32 caratteri (per esempio <b>rossi-srl</b>). Il nome completo dell'azienda scrivilo nella descrizione.</li>
            <li><b>Nome di questo computer</b>: per riconoscerlo, per esempio «Portatile ufficio».</li>
            <li>Facoltativi: una <b>descrizione</b> e un'<b>immagine o logo</b> (${B("Scegli un'immagine")}).</li>
            <li>Spunta i termini, scrivi la password di questo computer e premi ${B("Crea il mio account")}. Compare la finestra <b>«Sto creando il tuo account…»</b>: ci vuole circa un minuto, non chiudere la pagina.</li>
            <li><b>Crea la copia di backup</b>, obbligatoria: scegli una password per la copia (diversa da quella del computer va benissimo) e premi ${B("Scarica la copia di backup")}. Si scarica un file, che contiene il tuo accesso e l'indirizzo del tuo account.</li>
            <li><b>Controlla la copia di backup</b>: ricarica il file, scrivi la sua password e premi ${B("Controlla")}. Solo dopo il controllo puoi usare l'account: così sei sicuro che la copia si apre.</li>
            <li>Sposta il file in un posto sicuro fuori dal computer e annota la password in un posto separato.</li>
          </ol>
          <div class="warn"><b>Il profilo è pubblico</b>: nome, descrizione e immagine sono visibili a chiunque. Non inserire dati riservati. Puoi cambiarli, ma le versioni precedenti restano consultabili.</div>` },
        { id: "pronto", title: "5. La pagina del tuo account", html: `
          <p>Aprendo l'estensione trovi:</p>
          <ul>
            <li><b>Il tuo account</b>: il nome, l'immagine, ${B("Copia l'indirizzo dell'account")} e ${B("Vedi il tuo profilo pubblico")}.</li>
            <li>${B("Modifica il profilo o il nome di questo computer")}: cambia nome, descrizione o immagine e premi ${B("Aggiorna il profilo")}; per il nome del computer ${B("Cambia il nome nell'account")}. Se non scegli una nuova immagine resta quella di adesso. Le modifiche compaiono sul profilo pubblico dopo qualche minuto.</li>
            <li><b>I computer del tuo account</b>, <b>Siti collegati</b>, <b>Questo computer</b>, <b>Copia di backup</b>: li trovi spiegati più avanti.</li>
          </ul>
          <div class="tip">Ogni modifica la confermi con il blocco del computer o con la password di questo computer.</div>` },
        { id: "siti", title: "6. Usare l'account sui siti di ChainIntegrate", html: `
          <p>I servizi di ChainIntegrate (per esempio i registri di tracciabilità e delle bombole) sono su indirizzi <b>…chainintegrate.it</b>. Quando un servizio ti chiede di accedere:</p>
          <ol>
            <li>tra i modi di accesso proposti dal sito scegli <b>ChainIntegrate Account</b>;</li>
            <li>la prima volta si apre la finestra dell'estensione «Collegare il tuo account a questo sito?»: controlla l'indirizzo del sito e premi ${B("Collega")};</li>
            <li>ogni volta che il sito ti chiede una conferma o un'operazione si apre la <b>finestra dell'estensione</b>: dice in parole semplici cosa succede, per quale servizio e da quale sito. Leggila e premi ${B("Conferma")}, oppure ${B("Annulla")} se non ti torna.</li>
          </ol>
          <div class="warn">La conferma avviene <b>sempre nella finestra dell'estensione</b>, mai dentro la pagina del sito. Se un sito ti chiede la password del computer o della copia di backup in una sua pagina, non scriverla.</div>
          <p>In <b>Siti collegati</b> vedi i siti a cui hai collegato l'account; ${B("Scollega")} toglie il collegamento (il sito non vede più il tuo account finché non lo ricolleghi).</p>
          <p>L'estensione funziona solo sui siti di ChainIntegrate previsti: altrove non fa nulla. Dal telefono, gli stessi servizi si aprono nell'app (sezione 14).</p>` },
        { id: "computer", title: "7. Usare l'account da più computer", html: `
          <p>Consigliato: <b>almeno due computer amministratori</b>, ognuno con la sua copia di backup. Se l'account ne ha uno solo, l'estensione lo ricorda (si può rimandare): perso quel computer con la sua copia, l'account non si potrebbe più modificare.</p>
          <p>Per usare l'account da <b>più postazioni</b> (per esempio l'ufficio e casa, o due colleghi) aggiungi ogni computer così. Ognuno ha il <b>suo accesso</b>, il <b>suo nome</b> e la <b>sua copia di backup</b>, e puoi revocarlo da solo senza toccare gli altri.</p>
          <div class="warn"><b>Non usare la copia di backup per questo.</b> Ripristinata su un secondo computer, la copia ci porta <b>lo stesso accesso</b> del primo: i due computer risultano un computer solo, con un solo nome, e non puoi revocarne uno senza bloccare anche l'altro.</div>
          <p><b>Sul computer nuovo</b>:</p>
          <ol>
            <li>installa l'estensione (passo 2) e premi ${B("Aggiungi questo computer a un account esistente")};</li>
            <li>proteggi l'accesso (passo 3);</li>
            <li>compare il <b>codice di questo computer</b>, a gruppi di 4 caratteri: copialo con ${B("Copia il codice")} e tienilo a portata.</li>
          </ol>
          <p><b>Sul computer che usa già l'account</b>:</p>
          <ol>
            <li>in <b>I computer del tuo account</b> apri ${B("Autorizza un altro computer")};</li>
            <li>incolla il codice, dai un nome (per esempio «Computer ufficio») e scegli il tipo:
              <ul>
                <li><b>Accesso</b>: usa l'account nei servizi di ChainIntegrate e conferma per conto tuo, anche l'accesso ai siti; non può cambiare il profilo, autorizzare o revocare altri computer, né fare operazioni fuori dai servizi di ChainIntegrate. Le richieste di GasTrace si confermano solo da un computer amministratore. Autorizza come accesso solo computer della tua azienda;</li>
                <li><b>Amministratore</b>: può fare tutto, come il primo computer.</li>
              </ul></li>
            <li>premi ${B("Autorizza questo computer")}, controlla il riepilogo e conferma.</li>
          </ol>
          <p>Sul computer nuovo l'account compare da solo entro pochi secondi (oppure premi ${B("Controlla adesso")}); l'estensione chiede poi la sua copia di backup, che contiene l'account, come nella sezione 4. È la copia <b>di questo computer</b>: conservala insieme a quella del primo, sono due copie diverse (sezione 8).</p>
          <p>Se accanto a un computer di tipo accesso compare <b>«da aggiornare per i nuovi servizi»</b>, un amministratore preme ${B("Aggiorna")}: quel computer potrà usare anche le operazioni aggiunte di recente.</p>
          <p>Non serve fare tutto subito: puoi creare l'accesso sul computer nuovo, copiare il codice e autorizzarlo anche giorni dopo dall'altro computer. Riaprendo l'estensione sul computer nuovo, l'account compare da solo.</p>
          <div class="tip">Se un computer si rompe o lo cambi, con la <b>copia di backup</b> ritrovi l'accesso su un altro computer, come il primo giorno. I computer che hai autorizzato restano autorizzati.</div>` },
        { id: "backup", title: "8. La copia di backup", html: `
          <ul>
            <li>È un file, protetto dalla password che hai scelto, che contiene l'accesso di quel computer. Chi ha <b>il file e la password</b> può usare il tuo account.</li>
            <li>Serve a <b>riportare l'accesso</b> se quel computer non c'è più o è stato reinstallato (sezione 9). Non serve ad aggiungere un secondo computer: per quello c'è la sezione 7.</li>
            <li>Conservalo fuori dal computer; tieni la password in un posto separato. <b>Non mandarli mai a nessuno</b>, nemmeno a ChainIntegrate: non te li chiederemo mai.</li>
            <li>In <b>Copia di backup</b>: ${B("Controlla la copia di backup")} verifica che il file si apra ancora (fallo ogni tanto); ${B("Crea una nuova copia di backup")} ne fa una nuova, per esempio se hai perso la vecchia o vuoi cambiarne la password.</li>
          </ul>
          <p><b>Se usi più computer, ognuno ha la sua copia</b>, e non sono uguali:</p>
          <ul>
            <li>la copia di un computer riporta <b>l'accesso di quel computer</b>: il suo codice, il suo nome e il suo tipo (amministratore o accesso). Ripristinata su un computer nuovo, è come avere di nuovo quel computer;</li>
            <li>non c'è una copia «principale»: <b>ognuna basta da sola</b> per rientrare nell'account con i permessi di quel computer. Se due computer sono entrambi amministratori, le loro copie valgono uguale; la copia di un computer di tipo accesso riporta un accesso, non un amministratore;</li>
            <li>la copia di un computer che hai <b>revocato</b> non serve più: quell'accesso non è più nell'account;</li>
            <li>sullo stesso computer conta l'<b>ultima</b> copia che hai fatto (quella che contiene anche l'account): le copie precedenti di quel computer aprono lo stesso accesso, ma tieni l'ultima.</li>
          </ul>` },
        { id: "ripristino", title: "9. Computer perso, rotto o reinstallato: ripristinare dalla copia di backup", html: `
          <p>Quando il computer di prima <b>non c'è più</b> (perso, rotto, formattato) o hai reinstallato il sistema o il browser, ritrovi l'accesso così, sul computer che lo sostituisce:</p>
          <ol>
            <li>installa l'estensione (passo 2) e premi ${B("Ho già un accesso: ripristina dalla copia di backup")};</li>
            <li>scegli il file della copia, scrivi la sua password e premi ${B("Ripristina")};</li>
            <li>proteggi l'accesso su questo computer: l'account, il profilo e il nome del computer tornano da soli.</li>
          </ol>
          <div class="warn">Il ripristino porta sul nuovo computer <b>lo stesso accesso</b> di quello di prima. Se il computer di prima <b>funziona ancora</b> e vuoi usarli entrambi, non ripristinare: aggiungi il nuovo come secondo computer (sezione 7).</div>` },
        { id: "perso", title: "10. Se perdi un computer", html: `
          <ul>
            <li><b>Hai un altro computer autorizzato come amministratore</b>: da lì, in <b>I computer del tuo account</b>, premi ${B("Revoca")} accanto a quello perso. Da quel momento non può più usare l'account.</li>
            <li><b>Era il tuo unico computer</b>: ripristina dalla copia di backup su un computer nuovo (sezione 9).</li>
            <li><b>Non hai né un altro computer né la copia di backup</b>: l'account non si può più usare. Nessuno può recuperarlo al posto tuo, nemmeno ChainIntegrate. Puoi chiedere a ChainIntegrate un nuovo account.</li>
          </ul>` },
        { id: "aggiorna", title: "11. Aggiornare l'estensione", html: `
          <p>L'estensione installata dal <b>Chrome Web Store</b> si aggiorna da sola: non devi fare nulla.</p>
          <p><b>Se l'hai installata da una cartella</b> (con la "Modalità sviluppatore"), passa a quella dello store, una volta sola. Ti serve la <b>copia di backup</b> con la sua password (oppure un altro computer amministratore, o la chiavetta di recupero):</p>
          <ol>
            <li>Tieni a portata di mano il file della copia di backup e la sua password. Se non sei sicuro che si apra, controllalo prima dalla pagina dell'estensione.</li>
            <li>In <b>chrome://extensions</b> premi ${B("Rimuovi")} su ChainIntegrate Account (quella con la scritta "Estensione non pacchettizzata"). Il tuo account non cambia: è nel registro pubblico, e la copia di backup riporta il tuo accesso.</li>
            <li>Installa l'estensione dal <a href="https://chromewebstore.google.com/detail/djmmccacningahefoaepjgefdojohmbj" target="_blank" rel="noopener">Chrome Web Store</a> (sezione 2).</li>
            <li>Nella pagina dell'estensione premi ${B("Ho già un accesso: ripristina dalla copia di backup")}, scegli il file e scrivi la sua password (sezione 9). Ritrovi il tuo account, il nome del computer e i siti da ricollegare.</li>
            <li>Puoi cancellare la vecchia cartella chainintegrate-account e, nel browser, spegnere la "Modalità sviluppatore".</li>
          </ol>
          <div class="tip">Senza la copia di backup ma con un altro computer amministratore: installa dallo store, scegli ${B("Aggiungi questo computer a un account esistente")} e autorizzalo dall'altro computer (sezione 7); poi revoca il vecchio accesso di questo computer. Con la chiavetta di recupero: sezione 15.</div>` },
        { id: "sicurezza", title: "12. Sicurezza", html: `
          <ul>
            <li>L'estensione del Chrome Web Store la controlla Chrome: se i suoi file venissero cambiati, Chrome la disattiva. Installala solo dal link della pagina di ChainIntegrate.</li>
            <li>Un'estensione installata da una cartella controlla da sola, ogni volta che si apre, che i suoi file siano quelli pubblicati da ChainIntegrate. Se compare <b>«Questa estensione è stata modificata»</b>, non scrivere nessuna password: togli l'estensione, installala dal Chrome Web Store e ripristina dalla copia di backup. Avvisa ChainIntegrate.</li>
            <li>ChainIntegrate non ti chiederà mai le tue password, il file della copia di backup, di installare altro o di <b>autorizzare un computer</b>. Autorizza solo computer che hai davanti, tuoi o della tua azienda.</li>
            <li>Se nella pagina dell'estensione compare <b>«Dall'ultima volta, nel tuo account»</b> con un computer che non conosci, revocalo subito (sezione 10) e avvisa ChainIntegrate.</li>
            <li>Conferma nella finestra dell'estensione solo ciò che hai chiesto tu, su un sito <b>…chainintegrate.it</b> che conosci.</li>
          </ul>` },
        { id: "togli", title: "13. Togliere l'accesso da un computer", html: `
          <p>Se lasci un computer (per esempio lo restituisci o lo vendi): in <b>Togli l'accesso da questo computer</b> spunta la conferma di avere la copia di backup, premi ${B("Togli l'accesso da questo computer")} e poi ${B("Sì, togli l'accesso")}. L'accesso viene cancellato da quel computer; l'account resta, e lo usi dagli altri computer o dalla copia di backup.</p>
          <p>Se il computer è autorizzato come computer separato, è bene anche revocarlo da un computer amministratore (sezione 10).</p>
          <p><b>Assistenza</b>: scrivi a ChainIntegrate (info@chainintegrate.it o Telegram). Per aiutarti potremmo chiederti l'indirizzo dell'account o il codice del computer: non sono segreti. Mai le password o la copia di backup.</p>` },
        { id: "telefono", title: "14. Il telefono: l'app ChainIntegrate Account", html: `
          <p>Con l'app per Android usi lo stesso account dal telefono: i servizi di ChainIntegrate si aprono dentro l'app e le conferme si danno con l'impronta, il volto o il PIN del telefono. Il telefono ha <b>una sua chiave</b>, che resta nel telefono: non si copia e non ha una copia di backup.</p>
          <p>Ti servono un telefono <b>Android 11 o più recente</b>, con il blocco schermo attivo (PIN, sequenza o impronta), e un computer con l'account già pronto, autorizzato come <b>amministratore</b>.</p>
          <ol>
            <li><b>Scarica l'app.</b> Nell'estensione, in <b>Aggiungi un telefono</b>, c'è il link all'ultima versione: aprilo sul telefono (puoi mandartelo per e-mail). Apri il file scaricato: la prima volta Android chiede di consentire l'installazione da quell'app (Chrome o File); se avvisa che l'app è sconosciuta, scegli <b>Altri dettagli</b> e poi <b>Installa comunque</b>. <b>Se ChainIntegrate ti ha invitato al test su Google Play</b>, apri invece il link dell'invito con l'account Google del telefono, premi <b>Diventa un tester</b> e installa l'app dal Play Store.</li>
            <li><b>Crea la chiave del telefono.</b> Apri l'app, premi ${B("Ho già un account")} e conferma con impronta o PIN.</li>
            <li><b>Sul computer</b>, in <b>Aggiungi un telefono</b>: scrivi un nome per il telefono (meglio «Telefono ufficio» che il nome di una persona), scegli <b>Accesso</b> (consigliato) o <b>Amministratore</b> e premi ${B("Mostra il QR")}.</li>
            <li><b>Sul telefono</b> premi ${B("Inquadra il QR")} e inquadralo. Il telefono chiede l'impronta e mostra un <b>codice di 4 cifre</b>.</li>
            <li><b>Sul computer</b> compare lo stesso codice: se è uguale, spunta «Il telefono mostra lo stesso codice» e conferma con la password del computer. Se è diverso, annulla.</li>
            <li>Il telefono trova l'account da solo e mostra la sua pagina iniziale.</li>
          </ol>
          <div class="tip">Inquadra il QR <b>dall'app</b>, non con la fotocamera: la fotocamera apre solo una pagina con le istruzioni. Se il telefono non riesce a inquadrarlo: in «Non riesci a inquadrarlo?» trovi il codice del telefono; scrivilo sul computer in <b>Autorizza un altro computer</b>, come per un secondo computer (sezione 7), poi premi ${B("Controlla")} sul telefono.</div>
          <p><b>La pagina iniziale</b> mostra un'icona per ogni servizio che ChainIntegrate ha attivato per il tuo account, e <b>Account</b> (indirizzo, ruolo del telefono, profilo pubblico e, dalla versione 0.1.10, i <b>siti collegati</b>, che puoi scollegare quando vuoi). Tocca un'icona: il servizio si apre dentro l'app. Come sul computer (sezione 6), la prima volta l'app chiede se collegare il sito; ogni conferma o operazione apre la <b>finestra di conferma</b> dell'app, che dice cosa succede: premi ${B("Conferma")} e poi l'impronta, oppure ${B("Annulla")}. Le richieste riservate agli amministratori si confermano solo da un telefono o computer amministratore.</p>
          <p><b>Aggiornare l'app</b>: installata da Google Play, la aggiorna il Play Store da solo; dalla versione 0.1.11 anche qui compare l'avviso, e ${B("Aggiorna")} apre la sua pagina nel Play Store. Installata dal file: quando esce una nuova versione, in alto compare «È disponibile la versione…»: premi ${B("Aggiorna")}, apri il file scaricato e installalo <b>sopra</b> l'app. La chiave e il collegamento restano; puoi anche passare a Google Play, se sei tra i tester: il Play Store mostra ${B("Aggiorna")} e installa sopra l'app, senza perdere la chiave. <b>Non disinstallare l'app per aggiornarla</b>: la chiave del telefono verrebbe cancellata.</p>
          <div class="warn"><b>Telefono perso, rubato o da cambiare</b>: dal computer, in <b>I computer del tuo account</b>, premi ${B("Revoca")} accanto al telefono; poi collega il telefono nuovo come sopra. Chi trova il telefono non può confermare nulla senza la tua impronta o il tuo PIN. Anche disinstallare l'app, cancellarne i dati o togliere il blocco schermo elimina la chiave del telefono: revocalo dal computer e collegalo di nuovo. Se non hai un computer ma hai il <b>file di recupero</b>: sezione 16.</div>` },
        { id: "chiavetta", title: "15. La chiavetta di recupero", html: `
          <p>La chiavetta di recupero è una chiavetta USB che contiene una <b>chiave di recupero</b> del tuo account, protetta da una password di recupero. Se perdi tutti i computer (e la copia di backup), su un computer nuovo la chiavetta ti fa rientrare nell'account. La chiave di recupero non resta su nessun computer: sta solo sulla chiavetta.</p>
          <p><b>Crearla</b> (da un computer <b>amministratore</b>):</p>
          <ol>
            <li>Nella pagina dell'estensione, in <b>Chiavetta di recupero</b>, apri ${B("Crea la chiavetta di recupero")}.</li>
            <li>Scegli una <b>password di recupero</b>, diversa da quella del computer, e scrivila su un foglio da tenere <b>lontano dalla chiavetta</b>.</li>
            <li>Inserisci la chiavetta USB e premi ${B("Crea la chiavetta di recupero")}: nella finestra che si apre scegli la chiavetta (per esempio «Disco rimovibile E:»).</li>
            <li>L'estensione scrive la chiave di recupero sulla chiavetta (con un file LEGGIMI), la rilegge e la controlla; poi l'account aggiunge la chiave di recupero tra i suoi dispositivi (circa mezzo minuto). Se la scrittura non riesce, l'account non cambia.</li>
          </ol>
          <p><b>Controllarla</b>: ogni 6 mesi l'estensione ti ricorda di controllare la chiavetta (una chiavetta può guastarsi o perdersi). In ${B("Controlla la chiavetta di recupero")} inserisci la chiavetta, scrivi la password di recupero, premi ${B("Controlla")} e scegli la chiavetta.</p>
          <p><b>Usarla</b>, quando non hai più un computer con l'account:</p>
          <ol>
            <li>Sul computer nuovo installa l'estensione e scegli ${B("Aggiungi questo computer a un account esistente")}: crea l'accesso e la copia di backup di questo computer (sezioni 3 e 7).</li>
            <li>Nella schermata con il codice del computer apri <b>Hai la chiavetta di recupero?</b>, inserisci la chiavetta, scrivi la password di recupero, premi ${B("Autorizza con la chiavetta di recupero")} e scegli la chiavetta.</li>
            <li>Il computer viene autorizzato come <b>amministratore</b> e l'account compare. Rimetti la chiavetta al suo posto e, in <b>I computer del tuo account</b>, revoca i computer persi.</li>
          </ol>
          <div class="warn">Chi ha la chiavetta <b>e</b> la password di recupero può entrare nel tuo account: tienile separate. Se perdi la chiavetta, revocala da un computer amministratore (in <b>I computer del tuo account</b> si chiama «Chiavetta di recupero») e creane una nuova.</div>` },
        { id: "solo-telefono", title: "16. Solo con il telefono: creare, recuperare ed eliminare l'account", html: `
          <p>Dalla versione 0.2.0 dell'app l'account si crea anche <b>senza computer</b>. Ti servono un telefono Android 11 o più recente con il blocco schermo attivo, l'app ChainIntegrate Account e il codice di invito.</p>
          <p><b>Creare l'account</b>:</p>
          <ol>
            <li>Apri l'app, premi ${B("Ho un invito: crea il mio account")} e conferma con l'impronta, il volto o il PIN.</li>
            <li>Scrivi il codice di invito, il nome del profilo e il nome del telefono; descrizione e immagine sono facoltative. Il profilo è pubblico, come nella sezione 4.</li>
            <li><b>Salva il file di recupero</b>, obbligatorio: scegli una password, scrivila su un foglio, premi ${B("Salva il file")} e scegli un posto <b>fuori dal telefono</b> (per esempio Google Drive o una chiavetta). L'app lo rilegge e lo controlla prima di andare avanti.</li>
            <li>Leggi e accetta i termini, premi ${B("Crea il mio account")} e conferma. Ci vuole circa un minuto.</li>
          </ol>
          <div class="warn"><b>Il file di recupero e la sua password li hai solo tu.</b> Non passano da ChainIntegrate. Se perdi il telefono e anche il file, o la sua password, nessuno può restituirti l'account. Tieni il file e la password in due posti separati e non mandarli a nessuno.</div>
          <p><b>Controllarlo</b>: nella pagina <b>Account</b>, in <b>File di recupero</b>, apri ${B("Controlla il file")}. L'app te lo ricorda dopo 6 mesi. </p>
          <p><b>Se perdi il file o la sua password</b> ma hai ancora il telefono: nella pagina <b>Account</b> premi ${B("Crea un nuovo file di recupero")}, scegli una password, salva il file e conferma con l'impronta. Il file vecchio smette di funzionare. Non serve un computer.</p>
          <p><b>Telefono perso, rotto o cambiato</b>:</p>
          <ol>
            <li>Installa l'app sul telefono nuovo, premi ${B("Ho già un account")} e poi ${B("Ho il file di recupero")}.</li>
            <li>Scrivi la password del file, premi ${B("Scegli il file")} e sceglilo.</li>
            <li>L'app mostra i dispositivi dell'account: spunta quello perso, così non potrà più usarlo, e premi ${B("Recupera l'account")}. Il file resta valido: rimettilo al sicuro.</li>
          </ol>
          <p>Funziona anche la chiavetta di recupero creata sul computer, se il telefono riesce a leggerla. La copia di backup di un computer, invece, si usa solo sul computer.</p>
          <p><b>Aggiungere un computer</b> a un account nato dal telefono, con il file di recupero:</p>
          <ol>
            <li>Sul computer installa l'estensione (sezione 2) e scegli ${B("Aggiungi questo computer a un account esistente")}: crea l'accesso e la copia di backup di questo computer. Ogni profilo di Chrome tiene un solo account: se in quel profilo ce n'è già un altro, usa un profilo diverso.</li>
            <li>Porta sul computer il file di recupero, per esempio scaricandolo da Google Drive.</li>
            <li>Nella schermata con il codice del computer apri <b>Hai la chiavetta di recupero?</b>, scrivi un nome per il computer (dalla versione 0.7.2) e la password del file. Apri <b>La chiavetta non compare? Scegli il file</b>, scegli il file e premi ${B("Autorizza con la chiavetta di recupero")}.</li>
            <li>Il computer diventa <b>amministratore</b> e l'account compare. Cancella il file di recupero dal computer (anche dal Cestino): quello al sicuro resta valido.</li>
          </ol>
          <p><b>Cambiare immagine, nome o descrizione del profilo, o il nome del telefono</b> (dalla versione 0.3.0 dell'app): nella pagina <b>Account</b> premi ${B("Modifica il profilo")}. Per il profilo l'app ti chiede l'impronta due volte. Da un computer amministratore si fa come nella sezione 5.</p>
          <p><b>Vedere e revocare i dispositivi</b> (dalla versione 0.3.0 dell'app): nella pagina <b>Account</b>, in <b>Dispositivi del tuo account</b>, trovi tutti i computer e i telefoni autorizzati. Se ne hai perso uno o non lo riconosci, premi ${B("Revoca")} e conferma: non potrà più usare il tuo account. Lo può fare solo un telefono amministratore.</p>
          <p><b>Eliminare l'account</b>: da un telefono amministratore, nella pagina <b>Account</b>, premi ${B("Elimina il mio account")}, scrivi il nome dell'account e conferma. Da un computer amministratore si fa in fondo alla pagina dell'estensione (dalla versione 0.7.2). <b>Non si può annullare</b>: se l'account contiene qualcosa, per esempio un'auto in CarTrace, passala prima a un altro account. L'account di un'azienda si elimina solo dopo averlo chiesto a ChainIntegrate. Tutti i dettagli sono nella pagina <a href="elimina-account/">Eliminare l'account</a>.</p>` },
      ],
    },
    en: {
      langToggleBtn: "Italiano",
      pageTitle: "Guide to the ChainIntegrate account",
      h1: "Guide to the ChainIntegrate account",
      subtitle: "Everything you need to use your account: from the installation to ChainIntegrate's services, step by step.",
      tocTitle: "In this guide",
      footerHtml: `<a href="https://www.chainintegrate.it" target="_blank" rel="noopener">ChainIntegrate</a> · <a href="./">Create your account</a> · <a href="termini.html">Terms</a> · <a href="privacy.html">Privacy</a> · Support: <a href="mailto:info@chainintegrate.it">info@chainintegrate.it</a> or <a href="https://t.me/Simone_1977_2" target="_blank" rel="noopener">Telegram</a>`,
      sections: [
        { id: "prima", title: "1. Before you start", html: `
          <p>You need:</p>
          <ul>
            <li>a <b>computer</b> with Chrome, Edge or Brave (the extension does not work on a phone: for the phone there is the Android app, section 14, to link once the account is made; if you have <b>only the phone</b>, go to section 16);</li>
            <li>the <b>invitation code</b> ChainIntegrate sent you (usually with a link: opening it, the code appears at the top of the page);</li>
            <li>a safe place <b>outside the computer</b> for the backup copy: a USB stick, the company's document archive.</li>
          </ul>
          <p>The account is yours: no one, not even ChainIntegrate, can use it or recover it in your place. This is why the backup copy is required.</p>
          <div class="tip"><b>Backup copy or second computer?</b> They are two different things:
            <ul>
              <li>the <b>backup copy</b> brings your access back on a computer that <b>replaces</b> the previous one: lost, broken, wiped or reinstalled (section 9); the <b>recovery stick</b> brings you back into the account from a new computer even without a backup copy (section 15)</li>
              <li>to use the account from <b>two places at the same time</b> (for example the office and home) <b>add a second computer</b>: each one has its own access, its own name and its own backup copy (section 7).</li>
            </ul></div>` },
        { id: "installa", title: "2. Installing the extension", html: `
          <ol>
            <li>On the page <a href="./">Create your ChainIntegrate account</a> press ${B("Install the extension")}: its page on the <b>Chrome Web Store</b> opens (<a href="https://chromewebstore.google.com/detail/djmmccacningahefoaepjgefdojohmbj" target="_blank" rel="noopener">direct link</a>).</li>
            <li>Press ${B("Add to Chrome")} and confirm with ${B("Add extension")}. The same in Brave and the other browsers built on Chrome.</li>
            <li>The extension's page opens. To open it again later, press its icon in the browser's bar (if you do not see it, it is in the puzzle-shaped menu: you can pin it).</li>
          </ol>
          <div class="tip"><b>With Microsoft Edge</b> use the same Chrome Web Store link:
            <ol>
              <li>press the extension's button (${B("Get")} or ${B("Install extension")}) and confirm with ${B("Add extension")};</li>
              <li>only if a bar at the top says “You can now add extensions from the Chrome Web Store”: first press ${B("Allow extensions from other stores")}, then ${B("Allow")};</li>
              <li>the icon is in the extensions menu (the puzzle piece): you can pin it to the bar.</li>
            </ol>
            Updates come from the Chrome Web Store in Edge too.</div>
          <p>The browser checks the extension's files and updates it by itself. If you still have the extension installed from a folder (the versions before the store), remove it first and move to the store's as section 11 explains.</p>` },
        { id: "accesso", title: "3. Creating the access", html: `
          <ol>
            <li>On the extension's page press ${B("Start: create your access")}.</li>
            <li><b>Protect the access on this computer</b>: with the <b>computer's lock</b> (fingerprint, face or PIN, as to unlock the computer) or with a <b>password</b>: a sentence of at least 20 characters, or at least 14 with upper and lower case, digits or symbols, with no repetitions or sequences such as 123456. As you type, under the field you see whether the password is fine; the eye icon shows the characters. It is asked each time you use the account.</li>
            <li>Press ${B("Continue")}: <b>Create your account</b> opens (section 4).</li>
          </ol>` },
        { id: "account", title: "4. Creating the account and the backup copy", html: `
          <ol>
            <li>In <b>Create your account</b> type the <b>Invitation code</b>.</li>
            <li><b>Profile name</b>: lowercase letters, digits and hyphens only, 3 to 32 characters (for example <b>rossi-srl</b>). The company's full name goes in the description.</li>
            <li><b>Name of this computer</b>: to recognize it, for example “Office laptop”.</li>
            <li>Optional: a <b>description</b> and a <b>picture or logo</b> (${B("Choose an image")}).</li>
            <li>Tick the terms, type this computer's password and press ${B("Create my account")}. The window <b>“Creating your account…”</b> appears: it takes about a minute, do not close the page.</li>
            <li><b>Create the backup copy</b>, required: choose a password for the copy (different from the computer's is fine) and press ${B("Download the backup copy")}. A file is downloaded, holding your access and your account's address.</li>
            <li><b>Check the backup copy</b>: load the file again, type its password and press ${B("Check")}. Only after the check can you use the account: so you know the copy opens.</li>
            <li>Move the file to a safe place outside the computer and note the password somewhere else.</li>
          </ol>
          <div class="warn"><b>The profile is public</b>: name, description and picture can be seen by anyone. Do not enter private data. You can change them, but earlier versions remain viewable.</div>` },
        { id: "pronto", title: "5. Your account's page", html: `
          <p>Opening the extension you find:</p>
          <ul>
            <li><b>Your account</b>: the name, the picture, ${B("Copy the account's address")} and ${B("See your public profile")}.</li>
            <li>${B("Change the profile or this computer's name")}: change name, description or picture and press ${B("Update the profile")}; for the computer's name ${B("Change the name in the account")}. Without a new picture the current one stays. Changes appear on the public profile after a few minutes.</li>
            <li><b>Your account's computers</b>, <b>Connected sites</b>, <b>This computer</b>, <b>Backup copy</b>: explained below.</li>
          </ul>
          <div class="tip">You confirm every change with the computer's lock or this computer's password.</div>` },
        { id: "siti", title: "6. Using the account on ChainIntegrate's sites", html: `
          <p>ChainIntegrate's services (for example the traceability and cylinder registries) are on <b>…chainintegrate.it</b> addresses. When a service asks you to sign in:</p>
          <ol>
            <li>among the ways to sign in the site offers, choose <b>ChainIntegrate Account</b>;</li>
            <li>the first time the extension's window “Connect your account to this site?” opens: check the site's address and press ${B("Connect")};</li>
            <li>each time the site asks for a confirmation or an operation, the <b>extension's window</b> opens: it says in plain words what happens, for which service and from which site. Read it and press ${B("Confirm")}, or ${B("Cancel")} if it does not look right.</li>
          </ol>
          <div class="warn">You confirm <b>always in the extension's window</b>, never inside the site's page. If a site asks for the computer's or the backup copy's password in one of its pages, do not type it.</div>
          <p>In <b>Connected sites</b> you see the sites your account is connected to; ${B("Disconnect")} removes the connection (the site no longer sees your account until you connect it again).</p>
          <p>The extension works only on ChainIntegrate's own sites: anywhere else it does nothing. From the phone, the same services open in the app (section 14).</p>` },
        { id: "computer", title: "7. Using the account from more computers", html: `
          <p>Advised: <b>at least two administrator computers</b>, each with its own backup copy. When the account has only one, the extension reminds you (it can be put off): with that computer and its copy lost, the account could no longer be changed.</p>
          <p>To use the account from <b>more than one place</b> (for example the office and home, or two colleagues) add each computer this way. Each one has <b>its own access</b>, <b>its own name</b> and <b>its own backup copy</b>, and you can revoke it alone without touching the others.</p>
          <div class="warn"><b>Do not use the backup copy for this.</b> Restored on a second computer, the copy brings it <b>the same access</b> as the first: the two computers count as one, with one name, and you cannot revoke one without blocking the other too.</div>
          <p><b>On the new computer</b>:</p>
          <ol>
            <li>install the extension (step 2) and press ${B("Add this computer to an existing account")};</li>
            <li>protect the access (step 3);</li>
            <li>the <b>code of this computer</b> appears, in groups of 4 characters: copy it with ${B("Copy the code")} and keep it at hand.</li>
          </ol>
          <p><b>On the computer that already uses the account</b>:</p>
          <ol>
            <li>in <b>Your account's computers</b> open ${B("Authorize another computer")};</li>
            <li>paste the code, give a name (for example “Office computer”) and choose the kind:
              <ul>
                <li><b>Access</b>: uses the account in ChainIntegrate's services and confirms on your behalf, signing in to the sites too; it cannot change the profile, authorize or revoke other computers, nor do anything outside ChainIntegrate's services. GasTrace's requests are confirmed only from an administrator computer. Authorize as access only your company's computers;</li>
                <li><b>Administrator</b>: can do everything, like the first computer.</li>
              </ul></li>
            <li>press ${B("Authorize this computer")}, check the summary and confirm.</li>
          </ol>
          <p>On the new computer the account appears by itself within a few seconds (or press ${B("Check now")}); the extension then asks for its backup copy, which holds the account, as in section 4. It is <b>this computer's</b> copy: keep it along with the first computer's, they are two different copies (section 8).</p>
          <p>If “to update for the new services” appears next to an access computer, an administrator presses ${B("Update")}: that computer can then use the operations added recently too.</p>
          <p>No need to do everything at once: you can create the access on the new computer, copy the code and authorize it even days later from the other computer. Opening the extension on the new computer again, the account appears by itself.</p>
          <div class="tip">If a computer breaks or you replace it, with the <b>backup copy</b> you get the access back on another computer, as on the first day. The computers you authorized stay authorized.</div>` },
        { id: "backup", title: "8. The backup copy", html: `
          <ul>
            <li>It is a file, protected by the password you chose, holding that computer's access. Whoever has <b>the file and the password</b> can use your account.</li>
            <li>It <b>brings the access back</b> if that computer is gone or was reinstalled (section 9). It is not the way to add a second computer: that is section 7.</li>
            <li>Keep it outside the computer; keep the password somewhere else. <b>Never send them to anyone</b>, not even to ChainIntegrate: we will never ask for them.</li>
            <li>In <b>Backup copy</b>: ${B("Check the backup copy")} checks the file still opens (do it now and then); ${B("Create a new backup copy")} makes a new one, for example if you lost the old one or want to change its password.</li>
          </ul>
          <p><b>If you use more computers, each one has its own copy</b>, and they are not the same:</p>
          <ul>
            <li>a computer's copy brings back <b>that computer's access</b>: its code, its name and its kind (administrator or access). Restored on a new computer, it is like having that computer again;</li>
            <li>there is no “main” copy: <b>each one is enough on its own</b> to get back into the account with that computer's permissions. If two computers are both administrators, their copies are worth the same; the copy of an access computer brings back an access, not an administrator;</li>
            <li>the copy of a computer you <b>revoked</b> is no longer of any use: that access is no longer in the account;</li>
            <li>on the same computer, the <b>latest</b> copy counts (the one that also holds the account): earlier copies of that computer open the same access, but keep the latest.</li>
          </ul>` },
        { id: "ripristino", title: "9. A computer lost, broken or reinstalled: restoring from the backup copy", html: `
          <p>When the previous computer <b>is gone</b> (lost, broken, wiped) or you reinstalled the system or the browser, you get the access back this way, on the computer that replaces it:</p>
          <ol>
            <li>install the extension (step 2) and press ${B("I already have an access: restore from the backup copy")};</li>
            <li>choose the copy's file, type its password and press ${B("Restore")};</li>
            <li>protect the access on this computer: the account, the profile and the computer's name come back by themselves.</li>
          </ol>
          <div class="warn">Restoring brings to the new computer <b>the same access</b> as the previous one. If the previous computer <b>still works</b> and you want to use both, do not restore: add the new one as a second computer (section 7).</div>` },
        { id: "perso", title: "10. If you lose a computer", html: `
          <ul>
            <li><b>You have another computer authorized as administrator</b>: from it, in <b>Your account's computers</b>, press ${B("Revoke")} next to the lost one. From then on it can no longer use the account.</li>
            <li><b>It was your only computer</b>: restore from the backup copy on a new computer (section 9).</li>
            <li><b>You have neither another computer nor the backup copy</b>: the account can no longer be used. No one can recover it in your place, not even ChainIntegrate. You can ask ChainIntegrate for a new account.</li>
          </ul>` },
        { id: "aggiorna", title: "11. Updating the extension", html: `
          <p>The extension installed from the <b>Chrome Web Store</b> updates itself: nothing to do.</p>
          <p><b>If you installed it from a folder</b> (with "Developer mode"), move to the store's, once. You need the <b>backup copy</b> and its password (or another administrator computer, or the recovery stick):</p>
          <ol>
            <li>Keep the backup copy's file and its password at hand. If you are not sure it opens, check it first from the extension's page.</li>
            <li>In <b>chrome://extensions</b> press ${B("Remove")} on ChainIntegrate Account (the one marked "Unpacked extension"). Your account does not change: it is in the public register, and the backup copy brings your access back.</li>
            <li>Install the extension from the <a href="https://chromewebstore.google.com/detail/djmmccacningahefoaepjgefdojohmbj" target="_blank" rel="noopener">Chrome Web Store</a> (section 2).</li>
            <li>On the extension's page press ${B("I already have an access: restore from the backup copy")}, choose the file and type its password (section 9). You find your account, the computer's name and the sites to connect again.</li>
            <li>You can delete the old chainintegrate-account folder and turn off the browser's "Developer mode".</li>
          </ol>
          <div class="tip">Without the backup copy but with another administrator computer: install from the store, choose ${B("Add this computer to an existing account")} and authorize it from the other computer (section 7); then revoke this computer's old access. With the recovery stick: section 15.</div>` },
        { id: "sicurezza", title: "12. Safety", html: `
          <ul>
            <li>Chrome checks the Chrome Web Store's extension: if its files were changed, Chrome turns it off. Install it only from the link on ChainIntegrate's page.</li>
            <li>An extension installed from a folder checks by itself, each time it opens, that its files are the ones ChainIntegrate published. If <b>“This extension has been modified”</b> appears, do not type any password: remove the extension, install it from the Chrome Web Store and restore from the backup copy. Tell ChainIntegrate.</li>
            <li>ChainIntegrate will never ask for your passwords, the backup copy's file, to install anything else or to <b>authorize a computer</b>. Authorize only computers you have in front of you, yours or your company's.</li>
            <li>If the extension's page shows <b>“Since last time, on your account”</b> with a computer you do not know, revoke it at once (section 10) and tell ChainIntegrate.</li>
            <li>Confirm in the extension's window only what you asked for, on a <b>…chainintegrate.it</b> site you know.</li>
          </ul>` },
        { id: "togli", title: "13. Removing the access from a computer", html: `
          <p>If you leave a computer (for example you return or sell it): in <b>Remove the access from this computer</b> tick that you have the backup copy, press ${B("Remove the access from this computer")} and then ${B("Yes, remove the access")}. The access is deleted from that computer; the account stays, and you use it from the other computers or from the backup copy.</p>
          <p>If the computer was authorized as a separate computer, also revoke it from an administrator computer (section 10).</p>
          <p><b>Support</b>: write to ChainIntegrate (info@chainintegrate.it or Telegram). To help you we may ask for the account's address or the computer's code: they are not secret. Never the passwords or the backup copy.</p>` },
        { id: "telefono", title: "14. The phone: the ChainIntegrate Account app", html: `
          <p>With the Android app you use the same account from the phone: ChainIntegrate's services open inside the app and confirmations are given with the phone's fingerprint, face or PIN. The phone has <b>a key of its own</b>, which stays in the phone: it is not copied and has no backup copy.</p>
          <p>You need a phone with <b>Android 11 or later</b>, with its screen lock on (PIN, pattern or fingerprint), and a computer with the account ready, authorized as <b>administrator</b>.</p>
          <ol>
            <li><b>Download the app.</b> In the extension, in <b>Add a phone</b>, there is the link to the latest version: open it on the phone (you can e-mail it to yourself). Open the file downloaded: the first time Android asks to allow installing from that app (Chrome or Files); if it warns that the app is unknown, choose <b>More details</b> and then <b>Install anyway</b>. <b>If ChainIntegrate invited you to the test on Google Play</b>, open the invitation's link instead with the phone's Google account, press <b>Become a tester</b> and install the app from the Play Store.</li>
            <li><b>Create the phone's key.</b> Open the app, press ${B("I already have an account")} and confirm with fingerprint or PIN.</li>
            <li><b>On the computer</b>, in <b>Add a phone</b>: write a name for the phone (better "Office phone" than a person's name), choose <b>Access</b> (advised) or <b>Administrator</b> and press ${B("Show the QR")}.</li>
            <li><b>On the phone</b> press ${B("Scan the QR")} and scan it. The phone asks for the fingerprint and shows a <b>4-digit code</b>.</li>
            <li><b>On the computer</b> the same code appears: if it is the same, tick "The phone shows the same code" and confirm with the computer's password. If it differs, cancel.</li>
            <li>The phone finds the account by itself and shows its home page.</li>
          </ol>
          <div class="tip">Scan the QR <b>from the app</b>, not with the camera: the camera only opens a page with the instructions. If the phone cannot scan it: in "Cannot scan it?" you find the phone's code; type it on the computer in <b>Authorize another computer</b>, as for a second computer (section 7), then press ${B("Check")} on the phone.</div>
          <p><b>The home page</b> shows an icon for each service ChainIntegrate turned on for your account, and <b>Account</b> (address, the phone's role, public profile and, from version 0.1.10, the <b>connected sites</b>, which you can disconnect at any time). Tap an icon: the service opens inside the app. As on the computer (section 6), the first time the app asks whether to connect the site; each confirmation or operation opens the app's <b>confirmation window</b>, which says what happens: press ${B("Confirm")} and then the fingerprint, or ${B("Cancel")}. Requests reserved to administrators are confirmed only from an administrator phone or computer.</p>
          <p><b>Updating the app</b>: installed from Google Play, the Play Store updates it by itself; from version 0.1.11 the notice appears here too, and ${B("Update")} opens its page in the Play Store. Installed from the file: when a new version is out, "Version … of the app is available" appears at the top: press ${B("Update")}, open the file downloaded and install it <b>over</b> the app. The key and the link stay; you can also move to Google Play, if you are among the testers: the Play Store shows ${B("Update")} and installs over the app, keeping the key. <b>Do not uninstall the app to update it</b>: the phone's key would be deleted.</p>
          <div class="warn"><b>A phone lost, stolen or to replace</b>: from the computer, in <b>Your account's computers</b>, press ${B("Revoke")} next to the phone; then link the new phone as above. Whoever finds the phone cannot confirm anything without your fingerprint or PIN. Uninstalling the app, clearing its data or removing the screen lock also deletes the phone's key: revoke it from the computer and link it again. If you have no computer but have the <b>recovery file</b>: section 16.</div>` },
        { id: "chiavetta", title: "15. The recovery stick", html: `
          <p>The recovery stick is a USB stick holding a <b>recovery key</b> of your account, protected by a recovery password. If you lose every computer (and the backup copy), on a new computer the stick brings you back into the account. The recovery key stays on no computer: only on the stick.</p>
          <p><b>Creating it</b> (from an <b>administrator</b> computer):</p>
          <ol>
            <li>In the extension's page, in <b>Recovery stick</b>, open ${B("Create the recovery stick")}.</li>
            <li>Choose a <b>recovery password</b>, different from the computer's, and write it on paper kept <b>away from the stick</b>.</li>
            <li>Insert the USB stick and press ${B("Create the recovery stick")}: in the window that opens choose the stick (for example "Removable disk E:").</li>
            <li>The extension writes the recovery key on the stick (with a LEGGIMI file), reads it back and checks it; then the account adds the recovery key among its devices (about half a minute). If writing fails, the account does not change.</li>
          </ol>
          <p><b>Checking it</b>: every 6 months the extension reminds you to check the stick (a stick can fail or get lost). In ${B("Check the recovery stick")} insert the stick, type the recovery password, press ${B("Check")} and choose the stick.</p>
          <p><b>Using it</b>, when you no longer have a computer with the account:</p>
          <ol>
            <li>On the new computer install the extension and choose ${B("Add this computer to an existing account")}: create this computer's access and backup copy (sections 3 and 7).</li>
            <li>On the screen with the computer's code open <b>Do you have the recovery stick?</b>, insert the stick, type the recovery password, press ${B("Authorize with the recovery stick")} and choose the stick.</li>
            <li>The computer is authorized as <b>administrator</b> and the account appears. Put the stick back in its place and, in <b>Your account's computers</b>, revoke the lost computers.</li>
          </ol>
          <div class="warn">Whoever has the stick <b>and</b> the recovery password can enter your account: keep them apart. If you lose the stick, revoke it from an administrator computer (in <b>Your account's computers</b> it is called "Recovery stick") and create a new one.</div>` },
        { id: "solo-telefono", title: "16. With the phone only: creating, recovering and deleting the account", html: `
          <p>From version 0.2.0 of the app the account can be created <b>without a computer</b> too. You need a phone with Android 11 or later and its screen lock on, the ChainIntegrate Account app and the invitation code.</p>
          <p><b>Creating the account</b>:</p>
          <ol>
            <li>Open the app, press ${B("I have an invitation: create my account")} and confirm with fingerprint, face or PIN.</li>
            <li>Type the invitation code, the profile's name and the phone's name; description and picture are optional. The profile is public, as in section 4.</li>
            <li><b>Save the recovery file</b>, required: choose a password, write it on paper, press ${B("Save the file")} and choose a place <b>outside the phone</b> (for example Google Drive or a USB stick). The app reads it back and checks it before going on.</li>
            <li>Read and accept the terms, press ${B("Create my account")} and confirm. It takes about a minute.</li>
          </ol>
          <div class="warn"><b>Only you have the recovery file and its password.</b> They do not go through ChainIntegrate. If you lose the phone and also the file, or its password, nobody can give you the account back. Keep the file and the password in two separate places and send them to nobody.</div>
          <p><b>Checking it</b>: on the <b>Account</b> page, in <b>Recovery file</b>, open ${B("Check the file")}. The app reminds you after 6 months. </p>
          <p><b>If you lose the file or its password</b> but still have the phone: on the <b>Account</b> page press ${B("Create a new recovery file")}, choose a password, save the file and confirm with your fingerprint. The old file stops working. No computer is needed.</p>
          <p><b>Phone lost, broken or replaced</b>:</p>
          <ol>
            <li>Install the app on the new phone, press ${B("I already have an account")} and then ${B("I have the recovery file")}.</li>
            <li>Type the file's password, press ${B("Choose the file")} and choose it.</li>
            <li>The app shows the account's devices: tick the lost one, so that it can no longer use it, and press ${B("Recover the account")}. The file stays valid: put it back in a safe place.</li>
          </ol>
          <p>The recovery stick made on a computer works too, if the phone can read it. A computer's backup copy, instead, is used only on a computer.</p>
          <p><b>Adding a computer</b> to an account born on the phone, with the recovery file:</p>
          <ol>
            <li>On the computer install the extension (section 2) and choose ${B("Add this computer to an existing account")}: create this computer's access and backup copy. Each Chrome profile holds one account: if that profile already has another, use a different profile.</li>
            <li>Bring the recovery file to the computer, for example by downloading it from Google Drive.</li>
            <li>On the screen with the computer's code open <b>Do you have the recovery stick?</b>, type a name for the computer (from version 0.7.2) and the file's password. Open <b>The stick does not show? Choose the file</b>, choose the file and press ${B("Authorize with the recovery stick")}.</li>
            <li>The computer becomes an <b>administrator</b> and the account appears. Delete the recovery file from the computer (from the bin too): the one in the safe place stays valid.</li>
          </ol>
          <p><b>Changing the profile's picture, name or description, or the phone's name</b> (from version 0.3.0 of the app): on the <b>Account</b> page press ${B("Edit the profile")}. For the profile the app asks for your fingerprint twice. From an administrator computer, as in section 5.</p>
          <p><b>Seeing and revoking the devices</b> (from version 0.3.0 of the app): on the <b>Account</b> page, <b>Your account's devices</b> lists every authorized computer and phone. If you lost one, or do not recognize it, press ${B("Revoke")} and confirm: it will no longer be able to use your account. Only an administrator phone can do it.</p>
          <p><b>Deleting the account</b>: from an administrator phone, on the <b>Account</b> page, press ${B("Delete my account")}, type the account's name and confirm. From an administrator computer it is at the bottom of the extension's page (from version 0.7.2). <b>It cannot be undone</b>: if the account holds something, for example a car in CarTrace, pass it to another account first. A company's account is deleted only after asking ChainIntegrate. All the details are on the page <a href="elimina-account/">Deleting the account</a>.</p>` },
      ],
    },
  };
  const t = (k) => I18N[LANG][k];
  // The screenshots of each section (web/guide/<lang>/, made by tools/guide-screenshots.js from the extension itself,
  // with example data): [file, Italian caption, English caption].
  const FIGS = {
    accesso: [["welcome", "La prima schermata dell'estensione.", "The extension's first screen."],
      ["protect", "Proteggere l'accesso: blocco del computer o password.", "Protecting the access: the computer's lock or a password."]],
    account: [["create", "Il modulo per creare l'account.", "The form to create the account."],
      ["backup", "Subito dopo la creazione, la copia di backup: una password scelta ora, poi il file da scaricare.", "Right after the creation, the backup copy: a password chosen now, then the file to download."],
      ["verify", "Il controllo della copia: il file ricaricato e la sua password.", "Checking the copy: the file loaded again and its password."]],
    pronto: [["account", "Il tuo account: nome, immagine, indirizzo.", "Your account: name, picture, address."]],
    siti: [["window-connect", "La finestra dell'estensione per collegare un sito.", "The extension's window to connect a site."],
      ["window-request", "Una richiesta di un servizio, descritta in parole semplici: Annulla è selezionato.", "A service's request, described in plain words: Cancel is selected."]],
    telefono: [["phone-qr", "Sul computer: «Aggiungi un telefono», con il link all'app e il QR da inquadrare.", "On the computer: “Add a phone”, with the link to the app and the QR to scan."],
      ["app-start", "Il primo avvio dell'app: crei l'account o usi quello che hai già.", "The app's first start: create the account, or use the one you have."],
      ["app-pair", "Collegare il telefono: inquadrare il QR.", "Linking the phone: scanning the QR."],
      ["app-code", "Il codice di 4 cifre da confrontare con quello del computer.", "The 4-digit code to compare with the computer's."],
      ["app-home", "La pagina iniziale: i servizi attivati per il tuo account.", "The home page: the services turned on for your account."],
      ["app-confirm", "La finestra di conferma: Conferma, poi l'impronta.", "The confirmation window: Confirm, then the fingerprint."]],
    chiavetta: [["recovery", "La chiavetta di recupero: crearla e controllarla.", "The recovery stick: creating and checking it."]],
    computer: [["join", "Sul computer nuovo: il suo codice, a gruppi di 4 caratteri.", "On the new computer: its code, in groups of 4 characters."],
      ["devices", "Sul computer che ha già l'account: i computer e «Autorizza un altro computer».", "On the computer that has the account: the computers and “Authorize another computer”."],
      ["devices-confirm", "Il riepilogo prima di autorizzare.", "The summary before authorizing."]],
  };
  function figures(id) {
    const box = document.createElement("div");
    for (const [file, it, en] of FIGS[id] || []) {
      const f = document.createElement("figure");
      const img = document.createElement("img"); img.src = `guide/${LANG}/${file}.png`; img.alt = LANG === "en" ? en : it; img.loading = "lazy";
      const c = document.createElement("figcaption"); c.textContent = LANG === "en" ? en : it;
      f.append(img, c); box.appendChild(f);
    }
    return box;
  }

  function render() {
    document.documentElement.lang = LANG;
    document.title = t("pageTitle");
    document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.getAttribute("data-i18n")); });
    document.querySelectorAll("[data-i18n-html]").forEach((el) => { el.innerHTML = t(el.getAttribute("data-i18n-html")); });
    $("langToggle").textContent = t("langToggleBtn");
    const toc = $("toc"), box = $("sections");
    toc.innerHTML = ""; box.innerHTML = "";
    for (const s of t("sections")) {
      const li = document.createElement("li"); const a = document.createElement("a"); a.href = "#" + s.id; a.textContent = s.title.replace(/^\d+\.\s*/, ""); li.appendChild(a); toc.appendChild(li);
      const p = document.createElement("div"); p.className = "panel";
      const h = document.createElement("h2"); h.id = s.id; h.textContent = s.title;
      const body = document.createElement("div"); body.innerHTML = s.html; // fixed text of this file only
      p.append(h, body, figures(s.id)); box.appendChild(p);
    }
    if (location.hash) { const el = document.getElementById(location.hash.slice(1)); if (el) el.scrollIntoView(); }
  }
  $("langToggle").addEventListener("click", () => { LANG = LANG === "it" ? "en" : "it"; SiteUI.saveLang(LANG); render(); });
  render();
})();
