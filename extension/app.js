// The extension's page: the client's access to their ChainIntegrate account on this computer.
//
// The access is a key (shared/keystore.js) created here, kept only encrypted in the extension's storage and
// protected by the computer's lock (a passkey, passkey.js) or by a password. Its address is the "device code"
// the client gives ChainIntegrate (web/index.html), which makes it a main device of the account.
//
// The backup is required: during setup the key is saved on this computer only after the client has downloaded
// the backup file (the same key, encrypted with a password of their choice) and loaded it back with its
// password, so a file that cannot be opened is found at once, not when the computer is lost. The backup can be
// restored on any computer ("I already have an access"), and checked or made again at any time.
//
// Wording: the client does not use crypto and need not learn it; test/extension.js checks that no crypto
// term appears on this page, in either language.
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const K = window.UPKeystore;
  const STORE = "account"; // chrome.storage.local: { record, name, created, backupCheckedAt }

  let LANG = SiteUI.initialLang();
  const I18N = {
    it: {
      h1: "Il tuo accesso ChainIntegrate",
      subtitle: "Su questo computer",
      langToggleBtn: "English",
      welcomeTitle: "Benvenuto",
      welcomeHtml: "Questa estensione è il tuo <b>accesso all'account ChainIntegrate</b> da questo computer. In pochi passi:<ol class=\"steps\"><li>scegli come proteggere l'accesso (il blocco del computer o una password);</li><li>scrivi il <b>codice di invito</b> ricevuto da ChainIntegrate e crei il tuo account (oppure aggiungi questo computer a un account che hai già);</li><li>crei la <b>copia di backup</b> del tuo account e la controlli: ti serve se cambi computer o se questo si rompe.</li></ol>",
      startNewBtn: "Inizia: crea il tuo accesso",
      startRestoreBtn: "Ho già un accesso: ripristina dalla copia di backup",
      startJoinBtn: "Aggiungi questo computer a un account esistente",
      joinTitle: "Aggiungi questo computer al tuo account",
      joinHtml: "Questo computer ha il suo accesso, protetto e con la sua copia di backup. Ora deve essere <b>autorizzato</b>: sul computer che usa già il tuo account apri questa estensione, in <b>«I computer del tuo account»</b> scegli <b>«Autorizza un altro computer»</b> e scrivi questo codice:",
      joinWait: "Appena è autorizzato, qui compare il tuo account da solo (controllo ogni 15 secondi). Il codice non è segreto.",
      joinCheckBtn: "Controlla adesso",
      joinNotYet: "Non ancora autorizzato. Riprova dopo l'autorizzazione dall'altro computer.",
      devicesTitle: "I computer del tuo account",
      devicesNote: "Ogni computer ha il suo accesso. Se ne perdi uno, revocalo da qui: gli altri continuano a funzionare.",
      devThis: "questo computer",
      devNoName: "Senza nome",
      devRole_admin: "amministratore",
      devRole_access: "accesso",
      devRole_device: "dispositivo",
      devRevoke: "Revoca",
      devRevokeYes: "Sì, revoca",
      devRevokeText: (v) => `Revocare l'accesso del computer <b>${v.name}</b> (${v.code})? Da quel computer non si potrà più usare il tuo account.`,
      devRevoked: (v) => `✅ Il computer ${v.name} non ha più accesso al tuo account.`,
      devAddTitle: "Autorizza un altro computer",
      devAddNote: "Sul computer nuovo installa l'estensione e scegli <b>«Aggiungi questo computer a un account esistente»</b>: ti mostra il suo codice. Scrivilo qui.",
      devCodeLabel: "Codice del computer da autorizzare",
      devNameLabel: "Nome del computer (es. «Computer ufficio»)",
      devRoleAccess: "<b>Accesso</b>: usa il tuo account nei servizi di ChainIntegrate e conferma per conto tuo, anche l'accesso ai siti. Non può cambiare il profilo, autorizzare o revocare altri computer, né fare operazioni fuori dai servizi di ChainIntegrate. Le richieste di GasTrace si confermano solo da un computer amministratore. Autorizza solo computer della tua azienda.",
      devToUpdate: "da aggiornare per i nuovi servizi",
      devNeverAsk: "<b>ChainIntegrate non ti chiederà mai di autorizzare un computer.</b> Autorizza solo un computer che hai davanti, tuo o della tua azienda. Se qualcuno te lo chiede, anche a nome di ChainIntegrate, non farlo.",
      devAdminAck: "Ho capito: un computer amministratore può fare tutto, anche revocare questo computer.",
      devChangesTitle: "Dall'ultima volta, nel tuo account:",
      devChangesAdded: (v) => `è stato autorizzato il computer «${v.name}» (${v.role});`,
      devChangesRemoved: (v) => `è stato revocato il computer «${v.name}»;`,
      devChangesHint: "Se non sei stato tu o un collega, revoca subito i computer che non conosci e scrivi a ChainIntegrate.",
      devChangesOk: "Ho visto",
      secondAdminText: "<b>Il tuo account ha un solo computer amministratore.</b> Se perdi questo computer insieme alla sua copia di backup, nessuno, nemmeno ChainIntegrate, potrà più modificare l'account. Ti consigliamo un secondo computer amministratore, tuo o della tua azienda: installa l'estensione sull'altro computer, scegli <b>«Aggiungi questo computer a un account esistente»</b> e autorizzalo qui come <b>amministratore</b>.",
      secondAdminGo: "Aggiungi un secondo amministratore",
      secondAdminLater: "Più tardi",
      devUpdate: "Aggiorna",
      devUpdated: (v) => `✅ Il computer ${v.name} è aggiornato: può usare tutti i servizi.`,
      devRoleAdmin: "<b>Amministratore</b>: può fare tutto, come questo computer, anche autorizzare e revocare altri computer.",
      devAddBtn: "Autorizza questo computer",
      recPick: "Inserisci la chiavetta USB e, nella finestra che si apre, scegli la chiavetta (per esempio «Disco rimovibile E:»).",
      recCheckNote: "Inserisci la chiavetta USB, scrivi la password di recupero e premi «Controlla»: nella finestra che si apre scegli la chiavetta.",
      recFileAlt: "La chiavetta non compare? Scegli il file",
      recPickCancelled: "Scelta della chiavetta annullata.",
      recPickFailed: "❌ Non riesco a usare la cartella scelta: scegli la chiavetta USB (non una cartella del computer).",
      recNoFile: "❌ Su questa chiavetta non c'è una chiave di recupero ChainIntegrate. È la chiavetta giusta?",
      recWriteFailed: "❌ Non sono riuscito a scrivere sulla chiavetta (piena, protetta da scrittura o tolta?): il tuo account non è cambiato.",
      recMadeStick: (v) => `✅ Chiavetta di recupero pronta: il file «${v.file}» è sulla chiavetta ed è stato riletto e verificato. Togli la chiavetta e conservala in un posto sicuro, lontano dalla password di recupero.`,
      recTitle: "Chiavetta di recupero",
      recHtml: "Una chiavetta USB con una <b>chiave di recupero</b> del tuo account, protetta da una password di recupero. Se perdi tutti i computer, su un computer nuovo la chiavetta autorizza il nuovo accesso. La chiave di recupero non resta su nessun computer: sta solo sulla chiavetta. Tieni la chiavetta in un posto sicuro e la password di recupero su un foglio, da un'altra parte.",
      recMakeTitle: "Crea la chiavetta di recupero",
      recMakeNote: "Inserisci una chiavetta USB. Premendo il pulsante si apre una finestra: scegli la chiavetta, e l'estensione ci scrive la chiave di recupero e la ricontrolla. La password di recupero deve essere diversa da quella del computer.",
      recPwLabel: "Password di recupero (scrivila su un foglio da tenere lontano dalla chiavetta)",
      recPw2Label: "Ripeti la password di recupero",
      recMakeBtn: "Crea la chiavetta di recupero",
      recCheckTitle: "Controlla la chiavetta di recupero",
      recFileLabel: "Il file sulla chiavetta",
      recPwShort: "Password di recupero",
      recCheckBtn: "Controlla",
      recName: "Chiavetta di recupero",
      recNone: "Da questo computer non hai ancora creato una chiavetta di recupero.",
      recState: (v) => `Chiavetta di recupero creata il ${v.created}; ultimo controllo: ${v.checked}.`,
      recNever: "mai",
      recOld: "⚠️ Sono passati più di 6 mesi dall'ultimo controllo: controlla che la chiavetta si legga ancora (una chiavetta può guastarsi o perdersi).",
      recRevoked: (v) => `La chiavetta di recupero creata il ${v.date} non è più tra i dispositivi dell'account (revocata): creane una nuova.`,
      recMade: "✅ Chiavetta di recupero creata: copia il file scaricato sulla chiavetta, poi cancellalo dal computer. Tra 6 mesi ti ricorderemo di controllarla.",
      recChecked: "✅ La chiavetta di recupero si apre ed è una chiave del tuo account.",
      recNotRecovery: "❌ Questo file non è quello di una chiavetta di recupero (forse è una copia di backup).",
      recNotOurs: "❌ Questa chiavetta non apre una chiave di questo account.",
      recUseJoin: "❌ Questo è il file di una chiavetta di recupero: non diventa l'accesso di un computer. Scegli «Aggiungi questo computer a un account esistente» e poi «Hai la chiavetta di recupero?».",
      joinRecTitle: "Hai la chiavetta di recupero?",
      joinRecNote: "Se non hai più un computer con l'account, la chiavetta di recupero autorizza questo computer come <b>amministratore</b>. La chiave della chiavetta si usa per un momento e non resta su questo computer.",
      joinRecBtn: "Autorizza con la chiavetta di recupero",
      recNoAccount: "❌ La chiavetta non risulta collegata a nessun account (forse è stata revocata).",
      recJoined: "✅ Computer autorizzato con la chiavetta di recupero: l'account sta per comparire. Rimetti la chiavetta al suo posto e, dalla pagina dell'account, revoca i computer persi.",
      phoneAddTitle: "Aggiungi un telefono",
      phoneGet: (v) => `L'app per Android si scarica da qui: <a href="${v.url}" target="_blank" rel="noopener">ChainIntegrate Account ${v.version}</a>. Aprila sul telefono e installala (la prima volta Android chiede di consentire l'installazione dal browser).`,
      phoneAddNote: "Sul telefono serve l'app <b>ChainIntegrate Account</b>. Qui compare un QR: aprila e inquadralo, niente codici da copiare. Il telefono avrà la sua chiave, che non lascia mai il telefono.",
      phoneNameLabel: "Nome del telefono",
      phoneRoleAccess: "<b>Accesso</b> (consigliato): usa i servizi di ChainIntegrate con il tuo account, ma non può cambiare il profilo né autorizzare o revocare altri dispositivi.",
      phoneRoleAdmin: "<b>Amministratore</b>: può fare tutto, come questo computer. Un telefono si perde più facilmente di un computer: sceglilo solo se ti serve.",
      phoneQrBtn: "Mostra il QR",
      phoneQrHint: "Apri l'app <b>ChainIntegrate Account</b> sul telefono e inquadra questo QR. Vale 5 minuti.",
      phoneNameMissing: "❌ Scrivi un nome per il telefono.",
      phoneExpired: "Il QR è scaduto: premi di nuovo «Mostra il QR».",
      phoneKnown: "❌ Questo telefono ha già accesso al tuo account.",
      devAddPhoneText: (v) => `Autorizzare il telefono <b>${v.name}</b> come <b>${v.role}</b>?<div class="code" style="font-size:2em; letter-spacing:.2em; margin:10px 0;">${v.pin}</div>Il telefono mostra questo stesso codice? Conferma solo se è uguale: se è diverso, annulla.`,
      devPairAck: "Il telefono mostra lo stesso codice.",
      phoneAdded: (v) => `✅ Il telefono ${v.name} è autorizzato: sul telefono il tuo account comparirà da solo.`,
      devAddYes: "Sì, autorizza",
      devAddText: (v) => `Autorizzare il computer <b>${v.name}</b> (${v.code}) come <b>${v.role}</b>?`,
      devAdded: (v) => `✅ Il computer ${v.name} è autorizzato: su quel computer il tuo account comparirà da solo.`,
      devCodeBad: "❌ Questo codice non è valido: copialo di nuovo dal computer nuovo.",
      devCodeKnown: "❌ Questo computer ha già accesso al tuo account.",
      devNameMissing: "❌ Scrivi un nome per il computer.",
      restoreTitle: "Ripristina dalla copia di backup",
      restoreHtml: "Scegli il file della copia di backup e scrivi la sua password. Ritroverai lo stesso accesso, con lo stesso codice: serve a un computer che <b>sostituisce</b> quello di prima. Se quel computer funziona ancora e vuoi usarli entrambi, torna indietro e scegli <b>«Aggiungi questo computer a un account esistente»</b>.",
      backupFileLabel: "File della copia di backup",
      backupPwLabel: "Password della copia di backup",
      restoreBtn: "Ripristina",
      backBtn: "Indietro",
      protectTitle: "Proteggi l'accesso su questo computer",
      protectHtml: "Ogni volta che userai il tuo account, questo computer ti chiederà di sbloccare l'accesso.",
      howPasskey: "Con il blocco del computer",
      howPasskeyNote: "Impronta, volto o PIN del computer (Windows Hello, Touch ID), oppure il telefono. È il modo più comodo, se il computer lo permette.",
      howPassword: "Con una password",
      howPasswordNote: "Una password da scrivere ogni volta: una frase di almeno 20 caratteri, oppure almeno 14 con maiuscole, minuscole, numeri o simboli. Va bene su qualsiasi computer.",
      devPwLabel: "Password (una frase di almeno 20 caratteri, o 14 misti)",
      pwAgainLabel: "Ripeti la password",
      continueBtn: "Continua",
      backupTitle: "Crea la copia di backup",
      backupHtml: "La copia di backup è un <b>file protetto da una password</b> che scegli ora. Con il file e la password puoi rientrare nel tuo account da un altro computer.<ul class=\"steps\"><li>Salva il file <b>fuori da questo computer</b>: una chiavetta USB, l'archivio documenti dell'azienda.</li><li>Annota la password in un posto sicuro, <b>separato dal file</b>.</li><li>Chi ha sia il file sia la password può usare il tuo account: non mandarli a nessuno, nemmeno a ChainIntegrate.</li></ul>",
      bkPwLabel: "Password della copia di backup (una frase di almeno 20 caratteri, o 14 misti)",
      backupBtn: "Scarica la copia di backup",
      verifyTitle: "Controlla la copia di backup",
      verifyHtml: "Per essere sicuri che la copia funzioni, <b>caricala qui</b> dal posto in cui l'hai salvata e scrivi la sua password.",
      verifyBtn: "Controlla",
      downloadAgainBtn: "Scaricala di nuovo",
      integrityTitle: "Questa estensione è stata modificata",
      integrityHtml: "Alcuni file di questa estensione sul computer <b>non sono quelli pubblicati da ChainIntegrate</b>. Per sicurezza l'estensione non sblocca il tuo accesso. <b>Non scrivere qui nessuna password.</b> Togli l'estensione da chrome://extensions, scarica di nuovo la versione ufficiale da account.chainintegrate.it e, se serve, ripristina l'accesso dalla copia di backup. Avvisa ChainIntegrate.",
      integrityBlocked: "❌ L'estensione sul computer è stata modificata: per sicurezza non sblocca l'accesso. Leggi l'avviso in alto.",
      updateTitle: "È disponibile una nuova versione",
      updateText: (v) => `Hai la versione ${v.mine}, la più recente è la ${v.latest}. Per aggiornare: scarica il file, scompattalo nella stessa cartella di adesso sostituendo i file, poi in chrome://extensions premi "Ricarica" su ChainIntegrate Account. Il tuo accesso resta com'è.`,
      updateLink: "Scarica la nuova versione",
      createTitle: "Crea il tuo account",
      createHtml: "Il tuo accesso è pronto. Ora crea l'account con il <b>codice di invito</b> che ti ha dato ChainIntegrate: ci vuole circa un minuto.",
      inviteLabel: "Codice di invito",
      nameLabel: "Nome del profilo",
      namePh: "es. cantina-rossi",
      nameHint: "Solo lettere minuscole, numeri e trattini, da 3 a 32 caratteri: è il nome con cui ti trovano (@cantina-rossi). Il nome completo dell'azienda scrivilo nella descrizione.",
      nameOk: "✅ Il nome va bene.",
      nameBad: "❌ Solo lettere minuscole (a-z), numeri e trattini, da 3 a 32 caratteri, senza trattino all'inizio o alla fine.",
      noImage: "Nessuna immagine: il profilo sarà senza immagine.",
      descLabel: "Descrizione (facoltativa)",
      descPh: "Chi sei, cosa fai",
      avatarLabel: "Immagine o logo (facoltativo)",
      imgRemove: "Togli",
      imgBad: "❌ Questa immagine non si riesce a leggere: prova con un file JPG o PNG.",
      publicNote: "<b>Il profilo è pubblico</b>: chiunque può vederlo. Non inserire dati che vuoi tenere riservati. Potrai modificarlo in seguito, ma le versioni precedenti restano consultabili.",
      createBtn: "Crea il mio account",
      noInvite: "❌ Scrivi il codice di invito.",
      noName: "❌ Scrivi il nome.",
      creating: "Sto creando il tuo account: ci vuole circa un minuto. Non chiudere questa pagina.",
      err_invite_invalid: "❌ Il codice di invito non è valido. Controllalo, o chiedine uno a ChainIntegrate.",
      err_invite_used: "❌ Questo codice di invito è già stato usato.",
      err_invite_expired: "❌ Il codice di invito è scaduto: chiedine uno nuovo a ChainIntegrate.",
      err_rate_limited: "❌ Troppe richieste in poco tempo: riprova tra un minuto.",
      err_daily_limit: "❌ Oggi sono stati creati molti account: riprova domani, o scrivi a ChainIntegrate.",
      err_unavailable: "❌ Il servizio non è disponibile in questo momento: riprova tra qualche minuto.",
      err_bad_request: "❌ Alcuni dati non vanno bene: controlla il nome, la descrizione e l'immagine.",
      err_failed: (v) => `❌ Qualcosa non è andato a buon fine. Scrivi a ChainIntegrate indicando questo riferimento: ${v.ref || "—"}`,
      err_network: "❌ Non riesco a raggiungere ChainIntegrate: controlla la connessione a internet e riprova.",
      created: "✅ Il tuo account è pronto.",
      accountTitle: "Il tuo account",
      accountReadyHtml: "Puoi usarlo con i servizi di ChainIntegrate. Se perdi questo computer rientri con la <b>copia di backup</b>, da un altro computer amministratore del tuo account o con la <b>chiavetta di recupero</b>: tienili pronti.",
      profileLink: "Vedi il tuo profilo pubblico",
      deviceTitle: "Questo computer",
      codeHtml: "Il <b>codice</b> di questo computer. Non è segreto: ti serve solo se ChainIntegrate te lo chiede.",
      copyBtn: "Copia il codice",
      copied: "✅ Codice copiato.",
      backupAccountHtml: "<b>Il tuo account è pronto.</b> Ultimo passo, obbligatorio: la <b>copia di backup</b>. Contiene il tuo accesso e l'<b>indirizzo del tuo account</b>, così lo ritrovi su un altro computer anche senza ChainIntegrate.",
      needTitle: "Ultimo passo: la copia di backup del tuo account",
      needHtml: "Il tuo account è collegato a questo computer, ma manca ancora la sua copia di backup. Creala ora: è obbligatoria, contiene il tuo accesso e l'indirizzo dell'account, e ti fa rientrare da un altro computer anche senza ChainIntegrate.",
      needBtn: "Crea la copia di backup",
      oldBackup: "❌ Questa è una copia di backup senza il tuo account (forse quella di prima): carica quella appena scaricata.",
      accountAddrLabel: "Indirizzo del tuo account",
      copyAccountBtn: "Copia l'indirizzo dell'account",
      accountCopied: "✅ Indirizzo dell'account copiato.",
      editTitle: "Modifica il profilo o il nome di questo computer",
      editNote: "Le modifiche vengono scritte nel tuo account: le conferma questo computer, il costo lo copre ChainIntegrate. <b>Il profilo è pubblico</b>, e le versioni precedenti restano consultabili. Universal Everything mostra le modifiche dopo qualche minuto.",
      eProfileBtn: "Aggiorna il profilo",
      rNameBtn: "Cambia il nome nell'account",
      keepPicture: "Nessuna nuova immagine: resta quella di adesso.",
      profileUpdated: "✅ Profilo aggiornato. Universal Everything lo mostra dopo qualche minuto.",
      nameUpdated: (v) => `✅ Nel tuo account questo computer ora si chiama ${v.name}.`,
      updating: "Sto scrivendo la modifica nel tuo account: ci vuole circa mezzo minuto. Non chiudere questa pagina.",
      writingTitle: "Sto registrando la modifica nel tuo account…",
      creatingTitle: "Sto creando il tuo account…",
      creatingText: "Ci vuole circa un minuto. Non chiudere questa pagina: alla fine ti chiedo la copia di backup.",
      writingText: "Ci vuole circa mezzo minuto. Non chiudere questa finestra.",
      err_refused: "❌ Il tuo account non ha accettato la modifica. Scrivi a ChainIntegrate.",
      err_unknown_account: "❌ Questo account non è stato creato con ChainIntegrate: le modifiche da qui non sono possibili.",
      err_not_allowed: "❌ Questa modifica non è permessa.",
      cNameLabel: "Nome di questo computer",
      cNameHint: "Viene scritto nel tuo account accanto a questo dispositivo, così lo riconosci (es. PC ufficio, Portatile di Anna).",
      cNameDefault: "Computer",
      noDevName: "❌ Scrivi un nome per questo computer.",
      devNameLine: (v) => `Nel tuo account questo computer si chiama <b>${v.name}</b>.`,
      bkTitle: "Copia di backup",
      bkChecked: (v) => `✅ Copia di backup controllata il ${v.date}.`,
      checkBackupBtn: "Controlla la copia di backup",
      newBackupBtn: "Crea una nuova copia di backup",
      unlockPwLabel: "Password di questo computer",
      closeTitle: "Elimina il mio account",
      closeHtml: "<b>Non si può annullare</b>: nessuno potrà riaprire l'account, nemmeno ChainIntegrate.<ul><li>Se nel tuo account hai qualcosa, per esempio un'auto in CarTrace, passala prima a un altro account: dopo nessuno potrà più farlo.</li><li>Tutti i computer e i telefoni, la copia di backup e la chiavetta di recupero smettono di funzionare. I dati sui nostri server e il profilo vengono cancellati.</li><li>Quello che hai registrato nei servizi resta nei loro registri pubblici, dove non si può cancellare.</li></ul>Tutti i dettagli: <a href=\"https://account.chainintegrate.it/elimina-account/\" target=\"_blank\" rel=\"noopener\">Eliminare l'account</a>.",
      closeLabel: (v) => `Per confermare scrivi il nome del tuo account: ${v.name}`,
      closeBtn: "Elimina il mio account",
      closeConfirm: (v) => `Stai per eliminare <b>per sempre</b> l'account <b>${v.name}</b> da tutti i dispositivi, non solo da questo computer.`,
      closeYes: "Sì, elimina per sempre",
      closeCompany: "Questo è l'account di un'azienda: per eliminarlo scrivi a <a href=\"mailto:info@chainintegrate.it\">info@chainintegrate.it</a>. ChainIntegrate lo sblocca dopo aver verificato la richiesta con l'azienda.",
      closeCompanyMsg: "❌ È l'account di un'azienda: per eliminarlo scrivi a info@chainintegrate.it.",
      closeFailed: "❌ L'account non è stato eliminato. Riprova tra qualche minuto.",
      closed: "✅ Account eliminato.",
      closingTitle: "Sto eliminando il tuo account…",
      goneTitle: "Questo computer non può più usare l'account",
      goneDeleted: (v) => `L'account <b>${v.name}</b> è stato eliminato da un altro dispositivo. L'accesso rimasto su questo computer non serve più: puoi toglierlo e ricominciare.`,
      goneRevoked: (v) => `Un amministratore ha revocato questo computer dall'account <b>${v.name}</b>. Se non te lo aspettavi, chiedi a chi amministra l'account. Per usarlo di nuovo va autorizzato come un computer nuovo.`,
      goneBtn: "Togli l'accesso da questo computer",
      removeTitle: "Togli l'accesso da questo computer",
      removeNote: "Usalo se lasci questo computer. L'accesso resta nella copia di backup: potrai ripristinarlo su un altro computer.",
      removeAck: "Ho la copia di backup e la sua password.",
      removeBtn: "Togli l'accesso da questo computer",
      removeConfirm: (v) => `Stai per togliere da questo computer l'accesso${v.name ? ` all'account <b>${v.name}</b>` : ""} (codice ${v.code}). <b>Non si può annullare.</b> Potrai rientrare solo con il file della copia di backup e la sua password: se non li hai, l'account è perso per sempre, e nessuno, nemmeno ChainIntegrate, può recuperarlo.`,
      removeCancel: "Annulla",
      removeYes: "Sì, togli l'accesso",
      removed: "Accesso tolto da questo computer.",
      // messages
      working: "Un momento…",
      pwShort: "❌ Password troppo corta: una frase di almeno 20 caratteri, oppure almeno 14 con maiuscole, minuscole, numeri o simboli.",
      pwWeak: "❌ Password troppo facile da indovinare: evita ripetizioni e sequenze (aaaa, 123456, abcdef) e usa caratteri diversi.",
      pwDiffer: "❌ Le due password non sono uguali.",
      pwOk: "✅ La password va bene.",
      pwWrong: "❌ Password sbagliata.",
      noFile: "❌ Scegli il file della copia di backup.",
      badFile: "❌ Questo file non è una copia di backup ChainIntegrate.",
      otherBackup: "❌ Questa copia di backup è di un altro accesso, non di questo.",
      noPasskey: "Il blocco del computer non è disponibile qui. Usa una password.",
      passkeyCancelled: "Operazione annullata. Riprova, oppure usa una password.",
      failed: (v) => `❌ Non riuscito: ${v.err}`,
      backupSaved: "✅ Copia di backup scaricata. Ora controlliamo che funzioni.",
      verifyOk: "✅ La copia di backup funziona. Ora spostala fuori da questo computer (una chiavetta USB, l'archivio dei documenti dell'azienda) e cancella quella rimasta in Download. Non tenerla in una cartella sincronizzata (OneDrive, iCloud, Google Drive) né insieme alla sua password.",
      bkOld: (v) => `⚠️ La copia di backup è stata controllata l'ultima volta il ${v.date}: controlla che ci sia ancora e che si apra («Controlla la copia di backup»).`,
      leaveWarning: "La configurazione non è finita: se chiudi ora, dovrai ricominciare.",
      backupFileName: "chainintegrate-copia-di-backup",
      backupLabel: (v) => `Copia di backup ChainIntegrate, ${v.date}`,
      termsAck: `Ho letto e accetto i <a href="https://account.chainintegrate.it/termini.html?lang=it" target="_blank" rel="noopener">termini di servizio</a> e l'<a href="https://account.chainintegrate.it/privacy.html?lang=it" target="_blank" rel="noopener">informativa sulla privacy</a>. In breve: l'account è tuo e ChainIntegrate non può recuperarlo, le copie di backup le custodisci tu, il profilo e i nomi dei computer sono pubblici.`,
      termsMissing: "❌ Per creare l'account leggi e accetta i termini di servizio.",
      termsChanged: (v) => `I <a href="https://account.chainintegrate.it/termini.html?lang=it" target="_blank" rel="noopener">termini di servizio</a> e l'<a href="https://account.chainintegrate.it/privacy.html?lang=it" target="_blank" rel="noopener">informativa sulla privacy</a> sono stati aggiornati il ${v.date}.`,
      termsSeen: "Ho letto",
      extVersion: (v) => `Estensione ChainIntegrate Account, versione ${v.v}`,
      footerHtml: `ChainIntegrate · Assistenza: <a href="mailto:info@chainintegrate.it">info@chainintegrate.it</a> o <a href="https://t.me/Simone_1977_2" target="_blank" rel="noopener">Telegram</a> · <a href="https://account.chainintegrate.it/guida.html?lang=it" target="_blank" rel="noopener">Guida</a> · <a href="https://account.chainintegrate.it/termini.html?lang=it" target="_blank" rel="noopener">Termini</a> · <a href="https://account.chainintegrate.it/privacy.html?lang=it" target="_blank" rel="noopener">Privacy</a>`,
      sitesTitle: "Siti collegati",
      sitesNote: "I siti dei progetti ChainIntegrate a cui hai collegato il tuo account: vedono il suo indirizzo e possono chiederti conferme. Ogni operazione la confermi tu, ogni volta, in una finestra di questa estensione.",
      sitesNone: "Nessun sito collegato.",
      siteRemove: "Scollega",
    },
    en: {
      h1: "Your ChainIntegrate access",
      subtitle: "On this computer",
      langToggleBtn: "Italiano",
      welcomeTitle: "Welcome",
      welcomeHtml: "This extension is your <b>access to your ChainIntegrate account</b> from this computer. In a few steps:<ol class=\"steps\"><li>choose how to protect the access (the computer's lock or a password);</li><li>type the <b>invitation code</b> you received from ChainIntegrate and create your account (or add this computer to an account you already have);</li><li>create your account's <b>backup copy</b> and check it: you need it if you change computer or this one breaks.</li></ol>",
      startNewBtn: "Start: create your access",
      startRestoreBtn: "I already have an access: restore from the backup copy",
      startJoinBtn: "Add this computer to an existing account",
      joinTitle: "Add this computer to your account",
      joinHtml: "This computer has its own access, protected and with its own backup copy. Now it must be <b>authorized</b>: on the computer that already uses your account open this extension, in <b>“Your account's computers”</b> choose <b>“Authorize another computer”</b> and type this code:",
      joinWait: "As soon as it is authorized, your account appears here by itself (checked every 15 seconds). The code is not secret.",
      joinCheckBtn: "Check now",
      joinNotYet: "Not authorized yet. Try again after authorizing it from the other computer.",
      devicesTitle: "Your account's computers",
      devicesNote: "Each computer has its own access. If you lose one, revoke it here: the others keep working.",
      devThis: "this computer",
      devNoName: "No name",
      devRole_admin: "administrator",
      devRole_access: "access",
      devRole_device: "device",
      devRevoke: "Revoke",
      devRevokeYes: "Yes, revoke",
      devRevokeText: (v) => `Revoke the access of the computer <b>${v.name}</b> (${v.code})? Your account can no longer be used from that computer.`,
      devRevoked: (v) => `✅ The computer ${v.name} no longer has access to your account.`,
      devAddTitle: "Authorize another computer",
      devAddNote: "On the new computer install the extension and choose <b>“Add this computer to an existing account”</b>: it shows its code. Type it here.",
      devCodeLabel: "Code of the computer to authorize",
      devNameLabel: "Name of the computer (e.g. “Office computer”)",
      devRoleAccess: "<b>Access</b>: uses your account in ChainIntegrate's services and confirms on your behalf, signing in to the sites too. It cannot change the profile, authorize or revoke other computers, nor do anything outside ChainIntegrate's services. GasTrace's requests are confirmed only from an administrator computer. Authorize only your company's computers.",
      devToUpdate: "to update for the new services",
      devNeverAsk: "<b>ChainIntegrate will never ask you to authorize a computer.</b> Authorize only a computer you have in front of you, yours or your company's. If someone asks you to, even on ChainIntegrate's behalf, do not.",
      devAdminAck: "I understand: an administrator computer can do everything, revoking this computer too.",
      devChangesTitle: "Since last time, on your account:",
      devChangesAdded: (v) => `the computer “${v.name}” was authorized (${v.role});`,
      devChangesRemoved: (v) => `the computer “${v.name}” was revoked;`,
      devChangesHint: "If it was not you or a colleague, revoke at once the computers you do not know and write to ChainIntegrate.",
      devChangesOk: "Seen",
      secondAdminText: "<b>Your account has only one administrator computer.</b> If you lose this computer together with its backup copy, nobody, ChainIntegrate included, can ever change the account again. We advise a second administrator computer, yours or your company's: install the extension on the other computer, choose <b>“Add this computer to an existing account”</b> and authorize it here as <b>administrator</b>.",
      secondAdminGo: "Add a second administrator",
      secondAdminLater: "Later",
      devUpdate: "Update",
      devUpdated: (v) => `✅ The computer ${v.name} is up to date: it can use every service.`,
      devRoleAdmin: "<b>Administrator</b>: can do everything, like this computer, including authorizing and revoking other computers.",
      devAddBtn: "Authorize this computer",
      recPick: "Insert the USB stick and, in the window that opens, choose the stick (for example \"Removable disk E:\").",
      recCheckNote: "Insert the USB stick, type the recovery password and press \"Check\": in the window that opens choose the stick.",
      recFileAlt: "The stick does not show? Choose the file",
      recPickCancelled: "Choosing the stick cancelled.",
      recPickFailed: "❌ The folder chosen cannot be used: choose the USB stick (not a folder of the computer).",
      recNoFile: "❌ There is no ChainIntegrate recovery key on this stick. Is it the right stick?",
      recWriteFailed: "❌ The stick could not be written (full, write-protected or removed?): your account did not change.",
      recMadeStick: (v) => `✅ Recovery stick ready: the file "${v.file}" is on the stick and was read back and checked. Remove the stick and keep it in a safe place, away from the recovery password.`,
      recTitle: "Recovery stick",
      recHtml: "A USB stick with a <b>recovery key</b> of your account, protected by a recovery password. If you lose every computer, on a new computer the stick authorizes the new access. The recovery key stays on no computer: only on the stick. Keep the stick in a safe place, and the recovery password on paper, somewhere else.",
      recMakeTitle: "Create the recovery stick",
      recMakeNote: "Insert a USB stick. Pressing the button opens a window: choose the stick, and the extension writes the recovery key on it and checks it again. The recovery password must differ from the computer's.",
      recPwLabel: "Recovery password (write it on paper kept away from the stick)",
      recPw2Label: "Repeat the recovery password",
      recMakeBtn: "Create the recovery stick",
      recCheckTitle: "Check the recovery stick",
      recFileLabel: "The file on the stick",
      recPwShort: "Recovery password",
      recCheckBtn: "Check",
      recName: "Recovery stick",
      recNone: "No recovery stick created from this computer yet.",
      recState: (v) => `Recovery stick created on ${v.created}; last check: ${v.checked}.`,
      recNever: "never",
      recOld: "⚠️ More than 6 months since the last check: check that the stick still reads (a stick can fail or get lost).",
      recRevoked: (v) => `The recovery stick created on ${v.date} is no longer among the account's devices (revoked): create a new one.`,
      recMade: "✅ Recovery stick created: copy the file downloaded onto the stick, then delete it from the computer. In 6 months we will remind you to check it.",
      recChecked: "✅ The recovery stick opens and is a key of your account.",
      recNotRecovery: "❌ This file is not a recovery stick's (perhaps it is a backup copy).",
      recNotOurs: "❌ This stick does not open a key of this account.",
      recUseJoin: "❌ This is a recovery stick's file: it does not become a computer's access. Choose \"Add this computer to an existing account\", then \"Do you have the recovery stick?\".",
      joinRecTitle: "Do you have the recovery stick?",
      joinRecNote: "If you no longer have a computer with the account, the recovery stick authorizes this computer as <b>administrator</b>. The stick's key is used for a moment and does not stay on this computer.",
      joinRecBtn: "Authorize with the recovery stick",
      recNoAccount: "❌ The stick is not linked to any account (perhaps it was revoked).",
      recJoined: "✅ Computer authorized with the recovery stick: the account is about to appear. Put the stick back in its place and, from the account's page, revoke the lost computers.",
      phoneAddTitle: "Add a phone",
      phoneGet: (v) => `The Android app is downloaded from here: <a href="${v.url}" target="_blank" rel="noopener">ChainIntegrate Account ${v.version}</a>. Open it on the phone and install it (the first time Android asks to allow installing from the browser).`,
      phoneAddNote: "The phone needs the <b>ChainIntegrate Account</b> app. A QR appears here: open the app and scan it, no codes to copy. The phone gets its own key, which never leaves the phone.",
      phoneNameLabel: "Phone's name",
      phoneRoleAccess: "<b>Access</b> (advised): uses ChainIntegrate's services with your account, but cannot change the profile or authorize or revoke other devices.",
      phoneRoleAdmin: "<b>Administrator</b>: can do everything, as this computer. A phone is lost more easily than a computer: choose it only if you need it.",
      phoneQrBtn: "Show the QR",
      phoneQrHint: "Open the <b>ChainIntegrate Account</b> app on the phone and scan this QR. Valid 5 minutes.",
      phoneNameMissing: "❌ Write a name for the phone.",
      phoneExpired: "The QR has expired: press «Show the QR» again.",
      phoneKnown: "❌ This phone already has access to your account.",
      devAddPhoneText: (v) => `Authorize the phone <b>${v.name}</b> as <b>${v.role}</b>?<div class="code" style="font-size:2em; letter-spacing:.2em; margin:10px 0;">${v.pin}</div>Does the phone show this same code? Confirm only if it is the same: if it differs, cancel.`,
      devPairAck: "The phone shows the same code.",
      phoneAdded: (v) => `✅ The phone ${v.name} is authorized: your account will appear on the phone by itself.`,
      devAddYes: "Yes, authorize",
      devAddText: (v) => `Authorize the computer <b>${v.name}</b> (${v.code}) as <b>${v.role}</b>?`,
      devAdded: (v) => `✅ The computer ${v.name} is authorized: on that computer your account will appear by itself.`,
      devCodeBad: "❌ This code is not valid: copy it again from the new computer.",
      devCodeKnown: "❌ This computer already has access to your account.",
      devNameMissing: "❌ Type a name for the computer.",
      restoreTitle: "Restore from the backup copy",
      restoreHtml: "Choose the backup file and type its password. You will get the same access back, with the same code: it is for a computer that <b>replaces</b> the previous one. If that computer still works and you want to use both, go back and choose <b>“Add this computer to an existing account”</b>.",
      backupFileLabel: "Backup file",
      backupPwLabel: "Backup password",
      restoreBtn: "Restore",
      backBtn: "Back",
      protectTitle: "Protect the access on this computer",
      protectHtml: "Each time you use your account, this computer will ask you to unlock the access.",
      howPasskey: "With the computer's lock",
      howPasskeyNote: "The computer's fingerprint, face or PIN (Windows Hello, Touch ID), or your phone. The easiest way, if the computer allows it.",
      howPassword: "With a password",
      howPasswordNote: "A password typed each time: a sentence of at least 20 characters, or at least 14 with upper and lower case, digits or symbols. Works on any computer.",
      devPwLabel: "Password (a sentence of at least 20 characters, or 14 mixed)",
      pwAgainLabel: "Repeat the password",
      continueBtn: "Continue",
      backupTitle: "Create the backup copy",
      backupHtml: "The backup copy is a <b>file protected by a password</b> you choose now. With the file and the password you can get back into your account from another computer.<ul class=\"steps\"><li>Save the file <b>outside this computer</b>: a USB stick, the company's document archive.</li><li>Write the password down somewhere safe, <b>apart from the file</b>.</li><li>Whoever has both the file and the password can use your account: do not send them to anyone, not even to ChainIntegrate.</li></ul>",
      bkPwLabel: "Backup password (a sentence of at least 20 characters, or 14 mixed)",
      backupBtn: "Download the backup copy",
      verifyTitle: "Check the backup copy",
      verifyHtml: "To be sure the copy works, <b>load it here</b> from where you saved it and type its password.",
      verifyBtn: "Check",
      downloadAgainBtn: "Download it again",
      integrityTitle: "This extension has been modified",
      integrityHtml: "Some files of this extension on the computer <b>are not the ones ChainIntegrate published</b>. For safety the extension does not unlock your access. <b>Do not type any password here.</b> Remove the extension in chrome://extensions, download the official version again from account.chainintegrate.it and, if needed, restore the access from the backup copy. Tell ChainIntegrate.",
      integrityBlocked: "❌ The extension on the computer has been modified: for safety it does not unlock the access. Read the warning at the top.",
      updateTitle: "A new version is available",
      updateText: (v) => `You have version ${v.mine}, the latest is ${v.latest}. To update: download the file, unzip it into the same folder as now, replacing the files, then in chrome://extensions press "Reload" on ChainIntegrate Account. Your access stays as it is.`,
      updateLink: "Download the new version",
      createTitle: "Create your account",
      createHtml: "Your access is ready. Now create the account with the <b>invitation code</b> ChainIntegrate gave you: it takes about a minute.",
      inviteLabel: "Invitation code",
      nameLabel: "Profile name",
      namePh: "e.g. cantina-rossi",
      nameHint: "Lowercase letters, digits and hyphens only, 3 to 32 characters: the name you are found by (@cantina-rossi). Write the company's full name in the description.",
      nameOk: "✅ The name is fine.",
      nameBad: "❌ Lowercase letters (a-z), digits and hyphens only, 3 to 32 characters, no hyphen at the start or the end.",
      noImage: "No picture: the profile will have none.",
      descLabel: "Description (optional)",
      descPh: "Who you are, what you do",
      avatarLabel: "Picture or logo (optional)",
      imgRemove: "Remove",
      imgBad: "❌ This picture cannot be read: try a JPG or PNG file.",
      publicNote: "<b>The profile is public</b>: anyone can see it. Do not enter anything you want to keep private. You can change it later, but earlier versions remain viewable.",
      createBtn: "Create my account",
      noInvite: "❌ Type the invitation code.",
      noName: "❌ Type the name.",
      creating: "Creating your account: it takes about a minute. Do not close this page.",
      err_invite_invalid: "❌ The invitation code is not valid. Check it, or ask ChainIntegrate for one.",
      err_invite_used: "❌ This invitation code has already been used.",
      err_invite_expired: "❌ The invitation code has expired: ask ChainIntegrate for a new one.",
      err_rate_limited: "❌ Too many requests in a short time: try again in a minute.",
      err_daily_limit: "❌ Many accounts were created today: try again tomorrow, or write to ChainIntegrate.",
      err_unavailable: "❌ The service is not available right now: try again in a few minutes.",
      err_bad_request: "❌ Some details are not right: check the name, the description and the picture.",
      err_failed: (v) => `❌ Something went wrong. Write to ChainIntegrate with this reference: ${v.ref || "—"}`,
      err_network: "❌ ChainIntegrate cannot be reached: check the internet connection and try again.",
      created: "✅ Your account is ready.",
      accountTitle: "Your account",
      accountReadyHtml: "You can use it with ChainIntegrate's services. If you lose this computer you get back in with the <b>backup copy</b>, from another administrator computer of your account or with the <b>recovery stick</b>: keep them ready.",
      profileLink: "See your public profile",
      deviceTitle: "This computer",
      codeHtml: "This computer's <b>code</b>. It is not secret: you need it only if ChainIntegrate asks for it.",
      copyBtn: "Copy the code",
      copied: "✅ Code copied.",
      backupAccountHtml: "<b>Your account is ready.</b> Last step, required: the <b>backup copy</b>. It holds your access and your <b>account's address</b>, so you find it again on another computer even without ChainIntegrate.",
      needTitle: "Last step: your account's backup copy",
      needHtml: "Your account is linked to this computer, but its backup copy is still missing. Create it now: it is required, it holds your access and the account's address, and it lets you back in from another computer even without ChainIntegrate.",
      needBtn: "Create the backup copy",
      oldBackup: "❌ This backup copy does not hold your account (perhaps the earlier one): load the one you just downloaded.",
      accountAddrLabel: "Your account's address",
      copyAccountBtn: "Copy the account's address",
      accountCopied: "✅ Account address copied.",
      editTitle: "Change the profile or this computer's name",
      editNote: "Changes are written into your account: this computer confirms them, ChainIntegrate covers the cost. <b>The profile is public</b>, and earlier versions remain viewable. Universal Everything shows the changes after a few minutes.",
      eProfileBtn: "Update the profile",
      rNameBtn: "Change the name in the account",
      keepPicture: "No new picture: the current one stays.",
      profileUpdated: "✅ Profile updated. Universal Everything shows it after a few minutes.",
      nameUpdated: (v) => `✅ In your account this computer is now called ${v.name}.`,
      updating: "Writing the change into your account: it takes about half a minute. Do not close this page.",
      writingTitle: "Recording the change into your account…",
      creatingTitle: "Creating your account…",
      creatingText: "It takes about a minute. Do not close this page: at the end you make the backup copy.",
      writingText: "It takes about half a minute. Do not close this window.",
      err_refused: "❌ Your account did not accept the change. Write to ChainIntegrate.",
      err_unknown_account: "❌ This account was not created with ChainIntegrate: changes from here are not possible.",
      err_not_allowed: "❌ This change is not allowed.",
      cNameLabel: "Name of this computer",
      cNameHint: "It is written in your account next to this device, so you recognise it (e.g. Office PC, Anna's laptop).",
      cNameDefault: "Computer",
      noDevName: "❌ Type a name for this computer.",
      devNameLine: (v) => `In your account this computer is called <b>${v.name}</b>.`,
      bkTitle: "Backup copy",
      bkChecked: (v) => `✅ Backup copy checked on ${v.date}.`,
      checkBackupBtn: "Check the backup copy",
      newBackupBtn: "Create a new backup copy",
      unlockPwLabel: "This computer's password",
      closeTitle: "Delete my account",
      closeHtml: "<b>This cannot be undone</b>: nobody can open the account again, ChainIntegrate included.<ul><li>If your account holds something, for example a car in CarTrace, pass it to another account first: afterwards nobody can.</li><li>Every computer and phone, the backup copy and the recovery stick stop working. The data on our servers and the profile are deleted.</li><li>What you recorded in the services stays in their public registries, where it cannot be deleted.</li></ul>All the details: <a href=\"https://account.chainintegrate.it/elimina-account/?lang=en\" target=\"_blank\" rel=\"noopener\">Deleting the account</a>.",
      closeLabel: (v) => `To confirm, type your account's name: ${v.name}`,
      closeBtn: "Delete my account",
      closeConfirm: (v) => `You are about to delete the account <b>${v.name}</b> <b>for ever</b>, from every device and not only from this computer.`,
      closeYes: "Yes, delete it for ever",
      closeCompany: "This is a company's account: to delete it write to <a href=\"mailto:info@chainintegrate.it\">info@chainintegrate.it</a>. ChainIntegrate allows it after checking the request with the company.",
      closeCompanyMsg: "❌ This is a company's account: to delete it write to info@chainintegrate.it.",
      closeFailed: "❌ The account was not deleted. Try again in a few minutes.",
      closed: "✅ Account deleted.",
      closingTitle: "Deleting your account…",
      goneTitle: "This computer can no longer use the account",
      goneDeleted: (v) => `The account <b>${v.name}</b> was deleted from another device. The access left on this computer is of no use: you can remove it and start again.`,
      goneRevoked: (v) => `An administrator revoked this computer from the account <b>${v.name}</b>. If you did not expect it, ask whoever administers the account. To use it again it has to be authorized as a new computer.`,
      goneBtn: "Remove the access from this computer",
      removeTitle: "Remove the access from this computer",
      removeNote: "Use it when you leave this computer. The access stays in the backup copy: you can restore it on another computer.",
      removeAck: "I have the backup copy and its password.",
      removeBtn: "Remove the access from this computer",
      removeConfirm: (v) => `You are about to remove from this computer the access${v.name ? ` to the account <b>${v.name}</b>` : ""} (code ${v.code}). <b>It cannot be undone.</b> You can get back in only with the backup file and its password: without them the account is lost for good, and no one, not even ChainIntegrate, can recover it.`,
      removeCancel: "Cancel",
      removeYes: "Yes, remove the access",
      removed: "Access removed from this computer.",
      working: "One moment…",
      pwShort: "❌ Password too short: a sentence of at least 20 characters, or at least 14 with upper and lower case, digits or symbols.",
      pwWeak: "❌ Password too easy to guess: avoid repetitions and sequences (aaaa, 123456, abcdef) and use different characters.",
      pwDiffer: "❌ The two passwords are not the same.",
      pwOk: "✅ The password is fine.",
      pwWrong: "❌ Wrong password.",
      noFile: "❌ Choose the backup file.",
      badFile: "❌ This file is not a ChainIntegrate backup copy.",
      otherBackup: "❌ This backup copy belongs to another access, not this one.",
      noPasskey: "The computer's lock is not available here. Use a password.",
      passkeyCancelled: "Cancelled. Try again, or use a password.",
      failed: (v) => `❌ Failed: ${v.err}`,
      backupSaved: "✅ Backup copy downloaded. Now let us check it works.",
      verifyOk: "✅ The backup copy works. Now move it off this computer (a USB stick, the company's document archive) and delete the one left in Downloads. Do not keep it in a synced folder (OneDrive, iCloud, Google Drive) nor together with its password.",
      bkOld: (v) => `⚠️ The backup copy was last checked on ${v.date}: check that it is still there and opens (“Check the backup copy”).`,
      leaveWarning: "Setup is not finished: if you close now, you will have to start again.",
      backupFileName: "chainintegrate-backup-copy",
      backupLabel: (v) => `ChainIntegrate backup copy, ${v.date}`,
      termsAck: `I have read and accept the <a href="https://account.chainintegrate.it/termini.html?lang=en" target="_blank" rel="noopener">terms of service</a> and the <a href="https://account.chainintegrate.it/privacy.html?lang=en" target="_blank" rel="noopener">privacy policy</a>. In short: the account is yours and ChainIntegrate cannot recover it, you keep the backup copies, the profile and the computers' names are public.`,
      termsMissing: "❌ To create the account, read and accept the terms of service.",
      termsChanged: (v) => `The <a href="https://account.chainintegrate.it/termini.html?lang=en" target="_blank" rel="noopener">terms of service</a> and the <a href="https://account.chainintegrate.it/privacy.html?lang=en" target="_blank" rel="noopener">privacy policy</a> were updated on ${v.date}.`,
      termsSeen: "Read",
      extVersion: (v) => `ChainIntegrate Account extension, version ${v.v}`,
      footerHtml: `ChainIntegrate · Support: <a href="mailto:info@chainintegrate.it">info@chainintegrate.it</a> or <a href="https://t.me/Simone_1977_2" target="_blank" rel="noopener">Telegram</a> · <a href="https://account.chainintegrate.it/guida.html?lang=en" target="_blank" rel="noopener">Guide</a> · <a href="https://account.chainintegrate.it/termini.html?lang=en" target="_blank" rel="noopener">Terms</a> · <a href="https://account.chainintegrate.it/privacy.html?lang=en" target="_blank" rel="noopener">Privacy</a>`,
      sitesTitle: "Connected sites",
      sitesNote: "The sites of ChainIntegrate's projects you connected your account to: they see its address and may ask you for confirmations. You confirm every operation yourself, each time, in a window of this extension.",
      sitesNone: "No site connected.",
      siteRemove: "Disconnect",
    },
  };
  const t = (k, v) => { const x = I18N[LANG][k] ?? I18N.it[k]; return typeof x === "function" ? x(v || {}) : x; };

  // ---- state
  let account = null; // what is stored
  // The setup or the backup in progress, in memory only: { mode: "new" | "restore" | "renew", privateKey,
  // address, deviceRecord, backupJson }. The private key is wiped as soon as it is no longer needed.
  let pending = null;
  let verifyMode = null; // "setup" | "check"

  const store = {
    get: async () => (await chrome.storage.local.get(STORE))[STORE] || null,
    set: (v) => chrome.storage.local.set({ [STORE]: v }),
    del: () => chrome.storage.local.remove(STORE),
  };
  const today = () => new Date().toLocaleDateString(LANG === "en" ? "en-GB" : "it-IT", { day: "numeric", month: "long", year: "numeric" });
  const fmt = (iso) => new Date(iso).toLocaleDateString(LANG === "en" ? "en-GB" : "it-IT", { day: "numeric", month: "long", year: "numeric" });

  function show(id) {
    SiteUI.hidePasswords();
    document.querySelectorAll(".screen").forEach((s) => { s.hidden = s.id !== id; });
    document.querySelectorAll(".msg").forEach((m) => { m.textContent = ""; m.className = "msg"; });
    pwHintUpdates.forEach((u) => u()); SiteUI.refreshFiles();
    window.scrollTo(0, 0);
  }
  function say(id, text, cls) { const m = $(id); m.textContent = text; m.className = "msg " + (cls || ""); }
  function busy(on, id) {
    document.querySelectorAll("button").forEach((b) => { if (b.id !== "removeBtn") b.disabled = on; });
    if (!on) { $("removeBtn").disabled = !$("removeAck").checked; syncName(); syncEditName(); syncClose(); }
    if (on && id) say(id, t("working"), "line-dim");
  }
  function endPending() { if (pending && pending.privateKey) K.wipe(pending.privateKey); pending = null; }
  window.addEventListener("beforeunload", (e) => { if (pending && pending.mode !== "renew") { e.preventDefault(); e.returnValue = t("leaveWarning"); } });
  window.addEventListener("pagehide", endPending);

  async function readJsonFile(input) {
    const f = input.files && input.files[0];
    if (!f) throw Object.assign(new Error(t("noFile")), { shown: true });
    if (f.size > 64 * 1024) throw Object.assign(new Error(t("badFile")), { shown: true });
    try { return JSON.parse(await f.text()); } catch (e) { throw Object.assign(new Error(t("badFile")), { shown: true }); }
  }
  // The message for an error of the key store or of a file.
  function explain(e) {
    if (e && e.shown) return e.message;
    if (e && e.code === "WRONG_SECRET") return t("pwWrong");
    if (e && (e.code === "BAD_BACKUP" || e.code === "BAD_RECORD")) return t("badFile");
    if (e && e.code === "WEAK_PASSWORD") return /easy/.test(e.message) ? t("pwWeak") : t("pwShort");
    if (e && e.code === "CANCELLED") return t("passkeyCancelled");
    if (e && e.code === "NO_PRF") return t("noPasskey");
    return t("failed", { err: (e && e.message) || String(e) });
  }
  // A new password's rule checked while it is typed (as the profile's name): ✅ or what is missing, under the field.
  const pwHintUpdates = [];
  function pwHints() {
    for (const id of ["devPw", "bkPw", "recPw"]) {
      const el = $(id), hint = document.createElement("div");
      hint.className = "note pw-hint"; hint.id = id + "Hint"; hint.style.marginTop = "6px";
      (el.closest(".ui-pw") || el).insertAdjacentElement("afterend", hint);
      const update = () => {
        const v = el.value, p = v ? K.passwordProblem(v) : null;
        hint.textContent = !v ? "" : p ? t(p === "short" ? "pwShort" : "pwWeak") : t("pwOk");
        hint.className = "note pw-hint " + (!v ? "" : p ? "line-err" : "line-ok");
      };
      el.addEventListener("input", update); pwHintUpdates.push(update);
    }
  }
  function newPassword(a, b) {
    const p = K.passwordProblem($(a).value);
    if (p) return t(p === "short" ? "pwShort" : "pwWeak");
    if ($(a).value !== $(b).value) return t("pwDiffer");
    return null;
  }

  // The backup copy's state; checked more than six months ago: a reminder to check it again (audit U-11).
  function showBackupState() {
    const at = account && account.backupCheckedAt;
    const old = at && Date.now() - Date.parse(at) > 182 * 86400000;
    $("bkState").textContent = at ? t(old ? "bkOld" : "bkChecked", { date: fmt(at) }) : "";
    $("bkState").className = "lead" + (old ? " line-warn" : "");
  }
  function download(json, name) {
    const blob = new Blob([json], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // ---- first start
  $("startNew").addEventListener("click", async () => { if (!(await guard())) return; endPending(); pending = { mode: "new" }; show("sProtect"); });
  $("startJoin").addEventListener("click", async () => { if (!(await guard())) return; endPending(); pending = { mode: "new", join: true }; show("sProtect"); });
  $("startRestore").addEventListener("click", async () => { if (!(await guard())) return; endPending(); show("sRestore"); });
  document.querySelectorAll(".back").forEach((b) => b.addEventListener("click", () => { endPending(); show("sWelcome"); }));

  $("restoreBtn").addEventListener("click", async () => {
    if (!(await guard("restoreMsg"))) return;
    busy(true, "restoreMsg");
    try {
      const info = K.readBackupInfo(await readJsonFile($("restoreFile")));
      if (info.purpose === "recovery") throw Object.assign(new Error(t("recUseJoin")), { shown: true });
      const rec = info.record;
      const privateKey = await K.open(rec, { password: $("restorePw").value });
      endPending();
      pending = { mode: "restore", privateKey, address: rec.address, accountFromFile: info.account };
      $("restorePw").value = ""; $("restoreFile").value = ""; SiteUI.refreshFiles();
      show("sProtect");
    } catch (e) { say("restoreMsg", explain(e), "line-err"); } finally { busy(false); }
  });

  // ---- protect on this computer
  document.querySelectorAll("input[name=how]").forEach((r) => r.addEventListener("change", () => { $("pwBox").hidden = how() !== "password"; }));
  const how = () => document.querySelector("input[name=how]:checked").value;
  function usePassword() { document.querySelector("input[name=how][value=password]").checked = true; $("pwBox").hidden = false; }

  $("protectBtn").addEventListener("click", async () => {
    if (!(await guard("protectMsg"))) return;
    if (!pending) { show("sWelcome"); return; }
    if (how() === "password") { const bad = newPassword("devPw", "devPw2"); if (bad) { say("protectMsg", bad, "line-err"); return; } }
    busy(true, "protectMsg");
    let secret = null;
    try {
      if (pending.mode === "new" && !pending.privateKey) { const k = K.generate(); pending.privateKey = k.privateKey; pending.address = k.address; }
      let record;
      if (how() === "passkey") {
        const p = await Passkey.create();
        secret = p.secret;
        record = await K.sealWithSecret(pending.privateKey, secret, p.meta);
      } else {
        record = await K.sealWithPassword(pending.privateKey, $("devPw").value);
      }
      $("devPw").value = ""; $("devPw2").value = "";
      pending.deviceRecord = record;
      if (pending.mode === "restore") {
        // The backup has just been opened: it works. The account it names, if any, is taken from it (and confirmed
        // with the service when it answers, see confirmAccount).
        const fromFile = pending.accountFromFile;
        await save({ record, name: "", created: new Date().toISOString(), backupCheckedAt: new Date().toISOString(),
          ...(fromFile ? { up: fromFile.address, network: fromFile.network, backupHasAccount: true, accountFromFile: true } : {}) });
        endPending();
        await showMain();
      } else {
        // A new key (a new account, or this computer joining one): no backup copy yet. The required one comes once
        // the key has an account (right after the creation, or once this computer is authorized), and names the
        // account: a key alone opens nothing, so a copy made before would only be a step more (0.7.1).
        await save({ record, name: "", created: new Date().toISOString(), ...(pending.join ? { join: true } : {}) });
        endPending();
        await showMain();
      }
    } catch (e) {
      say("protectMsg", explain(e), e.code === "NO_PRF" || e.code === "CANCELLED" ? "line-warn" : "line-err");
      if (e.code === "NO_PRF") usePassword();
    } finally { if (secret) K.wipe(secret); busy(false); }
  });

  async function save(v) { await store.set(v); account = v; }

  // ---- the backup copy
  $("backupBtn").addEventListener("click", async () => {
    if (!(await guard("backupMsg"))) return;
    if (!pending || !pending.privateKey) { show(account ? "sMain" : "sWelcome"); return; }
    const bad = newPassword("bkPw", "bkPw2");
    if (bad) { say("backupMsg", bad, "line-err"); return; }
    busy(true, "backupMsg");
    try {
      const rec = await K.sealWithPassword(pending.privateKey, $("bkPw").value);
      $("bkPw").value = ""; $("bkPw2").value = "";
      const acct = pending.withAccount && account && account.up ? { address: account.up, network: account.network || "lukso" } : null;
      pending.backupJson = JSON.stringify(K.backupFile(rec, { name: t("backupLabel", { date: today() }), account: acct }), null, 2);
      download(pending.backupJson, `${t("backupFileName")}-${new Date().toISOString().slice(0, 10)}.json`);
      // The key is no longer needed: the backup is checked from the file, against the address.
      K.wipe(pending.privateKey); pending.privateKey = null;
      verifyMode = "setup";
      show("sVerify");
      $("verifyAgain").hidden = false;
      say("verifyMsg", t("backupSaved"), "line-ok");
    } catch (e) { say("backupMsg", explain(e), "line-err"); } finally { busy(false); }
  });
  $("verifyAgain").addEventListener("click", () => {
    if (pending && pending.backupJson) download(pending.backupJson, `${t("backupFileName")}-${new Date().toISOString().slice(0, 10)}.json`);
  });

  $("verifyBtn").addEventListener("click", async () => {
    if (!(await guard("verifyMsg"))) return;
    busy(true, "verifyMsg");
    try {
      const info = K.readBackupInfo(await readJsonFile($("verifyFile")));
      const rec = info.record;
      const want = verifyMode === "check" || (pending && pending.mode === "renew") ? account.record.address : pending.address;
      if (rec.address !== want) throw Object.assign(new Error(t("otherBackup")), { shown: true });
      const namesAccount = !!(account && account.up && info.account && info.account.address === ethers.getAddress(account.up));
      if (pending && pending.withAccount && !namesAccount) throw Object.assign(new Error(t("oldBackup")), { shown: true });
      K.wipe(await K.open(rec, { password: $("verifyPw").value }));
      $("verifyPw").value = ""; $("verifyFile").value = ""; SiteUI.refreshFiles();
      const now = new Date().toISOString();
      if (verifyMode === "setup" && pending && pending.mode === "new") {
        await save({ record: pending.deviceRecord, name: "", created: now, backupCheckedAt: now, ...(pending.join ? { join: true } : {}) });
      } else {
        await save({ ...account, backupCheckedAt: now, ...(namesAccount ? { backupHasAccount: true } : {}) });
      }
      endPending();
      await showMain();
      say("mainMsg", t("verifyOk"), "line-ok");
    } catch (e) { say("verifyMsg", explain(e), "line-err"); } finally { busy(false); }
  });

  // ---- ready
  // ---- a computer added to an existing account: its own key, authorized from a computer that has the account
  // (an administrator), then found by the service on the network (/api/lookup), as after a restore.
  const grouped = (a) => "0x" + ethers.getAddress(a).slice(2).match(/.{4}/g).join(" ");
  const parseCode = (v) => { const x = String(v || "").replace(/\s+/g, ""); const h = /^0x/i.test(x) ? x : "0x" + x; return ethers.isAddress(h.toLowerCase()) ? ethers.getAddress(h.toLowerCase()) : null; };
  let joinTimer = null;
  async function joinLookup(manual) {
    try {
      const res = await fetch(CONFIG.lookup, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ address: account.record.address }) });
      if (res.ok) {
        const b = await res.json();
        if (b.up && ethers.isAddress(b.up) && account && !account.up) {
          stopJoinPoll();
          const { join, ...rest } = account; void join;
          await save({ ...rest, up: ethers.getAddress(b.up), network: b.network || "lukso", backupHasAccount: false });
          await showMain();
          return;
        }
      }
      if (manual) say("joinMsg", t("joinNotYet"), "line-dim");
    } catch (e) { if (manual) say("joinMsg", t("err_network"), "line-err"); }
  }
  function startJoinPoll() { if (!joinTimer) joinTimer = setInterval(() => joinLookup(false), 15000); }
  function stopJoinPoll() { if (joinTimer) { clearInterval(joinTimer); joinTimer = null; } }
  $("joinCheck").addEventListener("click", () => joinLookup(true));
  // ---- the recovery stick: a recovery key of its own, an administrator of the account, kept only on a USB stick
  // (shared/keystore.js backupFile, purpose "recovery"), sealed with a recovery password. Made from an administrator's
  // computer (addDevice over the relay); on a new computer it authorizes this computer's own key as administrator,
  // then is wiped: it never becomes a computer's access. Checked every 6 months (a reminder), as the backup copy.
  function showRecovery() {
    const r = account && account.recovery;
    if (!r) { $("recState").textContent = t("recNone"); $("recState").className = "lead"; return; }
    const known = Array.isArray(devState.keys);
    if (known && !devState.keys.includes(r.address)) { $("recState").textContent = t("recRevoked", { date: fmt(r.created) }); $("recState").className = "lead line-warn"; return; }
    const last = r.checkedAt || r.created, old = Date.now() - Date.parse(last) > 182 * 86400000;
    $("recState").textContent = t("recState", { created: fmt(r.created), checked: r.checkedAt ? fmt(r.checkedAt) : t("recNever") }) + (old ? " " + t("recOld") : "");
    $("recState").className = "lead" + (old ? " line-warn" : "");
  }
  // The USB stick, chosen by the client in the system's window (the File System Access API: the browser sees no device
  // by itself). The key goes there as ChainIntegrate-recupero-<profile>-<date>.json, with a LEGGIMI.txt; read back
  // and checked before the account changes. Where the window is not available: the file is downloaded (and chosen).
  const STICK_FILE = /^ChainIntegrate-recupero[\w.-]*\.json$/i;
  const shown = (key, v) => Object.assign(new Error(t(key, v)), { shown: true });
  async function pickStick(write) {
    if (typeof window.showDirectoryPicker !== "function") return null;
    try { return await window.showDirectoryPicker({ id: "ci-recovery", mode: write ? "readwrite" : "read" }); }
    catch (e) { throw shown(e && e.name === "AbortError" ? "recPickCancelled" : "recPickFailed"); }
  }
  // The recovery file: the file chosen by hand when there is one, else the newest on the stick chosen.
  async function stickFile(input) {
    if (input.files && input.files[0]) return readJsonFile(input);
    const dir = await pickStick(false);
    if (!dir) throw shown("recNoFile");
    const names = [];
    for await (const [name, h] of dir.entries()) if (h.kind === "file" && STICK_FILE.test(name)) names.push(name);
    if (!names.length) throw shown("recNoFile");
    names.sort();
    try { return JSON.parse(await (await (await dir.getFileHandle(names[names.length - 1])).getFile()).text()); } catch (e) { throw shown("recNoFile"); }
  }
  const readme = (name) => `ChainIntegrate Account\r\n\r\nIT - Questa chiavetta contiene la chiave di recupero dell'account ChainIntegrate "${name}". Serve a rientrare nell'account da un computer nuovo, insieme alla password di recupero, che NON e' su questa chiavetta. Non cancellare e non modificare il file ChainIntegrate-recupero-....json. Conserva la chiavetta in un posto sicuro. Guida: https://account.chainintegrate.it/guida.html#chiavetta\r\n\r\nEN - This stick holds the recovery key of the ChainIntegrate account "${name}". It brings you back into the account from a new computer, with the recovery password, which is NOT on this stick. Do not delete or change the file ChainIntegrate-recupero-....json. Keep the stick in a safe place. Guide: https://account.chainintegrate.it/guida.html?lang=en#chiavetta\r\n`;
  $("recMakeBtn").addEventListener("click", async () => {
    const bad = newPassword("recPw", "recPw2");
    if (bad) { say("recMsg", bad, "line-err"); return; }
    let dir = null;
    say("recMsg", t("recPick"), "line-dim");
    try { dir = await pickStick(true); } catch (e) { say("recMsg", explain(e), "line-err"); return; }
    if (!(await guard("recMsg"))) return;
    busy(true, "recMsg");
    let secret = null, written = null; const gen = K.generate();
    try {
      const record = await K.sealWithPassword(gen.privateKey, $("recPw").value);
      const profile = (account.profileName || "account").replace(/[^a-z0-9-]/gi, "");
      const name = `ChainIntegrate-recupero-${profile}-${new Date().toISOString().slice(0, 10)}.json`;
      const json = JSON.stringify(K.backupFile(record, { name: t("recName"), account: { address: account.up, network: account.network || "lukso" }, purpose: "recovery" }), null, 1);
      if (dir) {
        // Written, then read back and opened: only a stick that holds a working key changes the account.
        try {
          for (const [n, text] of [[name, json], ["LEGGIMI.txt", readme(account.profileName || "")]]) {
            const w = await (await dir.getFileHandle(n, { create: true })).createWritable(); await w.write(text); await w.close();
          }
          written = name;
          const back = await (await (await dir.getFileHandle(name)).getFile()).text();
          if (back !== json) throw new Error("read back");
          K.wipe(await K.open(K.readBackupInfo(JSON.parse(back)).record, { password: $("recPw").value }));
        } catch (e) { if (e && e.shown) throw e; throw shown("recWriteFailed"); }
      }
      const unlock = account.record.method === "secret" ? { secret: (secret = await Passkey.secret(account.record.meta)) } : { password: $("recKeyPw").value };
      await K.withKey(account.record, unlock, async (sk) => {
        say("recMsg", t("updating"), "line-dim"); writing(true);
        try { const now = await readDevices(); await relaySend(sk, (chainId) => UPRelay.addDevice({ length: now.keys.length, address: gen.address, role: "admin", name: t("recName"), chainId })); }
        finally { writing(false); }
      });
      written = null;
      if (!dir) download(json, name);
      await save({ ...account, recovery: { address: gen.address, created: new Date().toISOString(), checkedAt: dir ? new Date().toISOString() : null } });
      ["recPw", "recPw2", "recKeyPw"].forEach((id) => { $(id).value = ""; });
      $("recMakeBox").open = false;
      await refreshDevices(); await rememberDevices(); $("devChanges").hidden = true;
      say("recMsg", dir ? t("recMadeStick", { file: name }) : t("recMade"), "line-ok");
    } catch (e) {
      // The account did not change: a file left on the stick would open no key of it.
      if (dir && written) { try { await dir.removeEntry(written); } catch (x) { /* the stick was removed */ } }
      say("recMsg", explain(e), "line-err");
    }
    finally { K.wipe(gen.privateKey); if (secret) K.wipe(secret); busy(false); showRecovery(); }
  });
  $("recCheckBtn").addEventListener("click", async () => {
    busy(true, "recMsg");
    try {
      const info = K.readBackupInfo(await stickFile($("recCheckFile")));
      if (info.purpose !== "recovery") throw shown("recNotRecovery");
      K.wipe(await K.open(info.record, { password: $("recCheckPw").value }));
      const address = ethers.getAddress(info.record.address);
      const now = await readDevices();
      if (!now.keys.includes(address)) throw shown("recNotOurs");
      // A stick made from another computer of the account: remembered here from now (its date: the file's).
      const r = account.recovery && account.recovery.address === address ? account.recovery : { address, created: info.created || new Date().toISOString() };
      await save({ ...account, recovery: { ...r, checkedAt: new Date().toISOString() } });
      $("recCheckPw").value = ""; $("recCheckFile").value = ""; $("recCheckBox").open = false;
      say("recMsg", t("recChecked"), "line-ok");
    } catch (e) { say("recMsg", explain(e), "line-err"); }
    finally { busy(false); showRecovery(); }
  });
  // On a new computer waiting to be authorized: the stick's key authorizes this computer's own key as administrator.
  $("joinRecBtn").addEventListener("click", async () => {
    const devName = oneLine($("joinName").value);
    if (!devName) { say("joinRecMsg", t("noDevName"), "line-err"); return; }
    busy(true, "joinRecMsg");
    let raw = null;
    try {
      const info = K.readBackupInfo(await stickFile($("joinRecFile")));
      if (info.purpose !== "recovery") throw shown("recNotRecovery");
      raw = await K.open(info.record, { password: $("joinRecPw").value });
      const sk = new ethers.SigningKey(ethers.hexlify(raw)), signer = ethers.getAddress(info.record.address);
      const res = await fetch(CONFIG.lookup, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ address: signer }) }).catch(() => null);
      if (!res) throw Object.assign(new Error(t("err_network")), { shown: true });
      const lk = res.ok ? await res.json() : null;
      if (!lk || !ethers.isAddress(lk.up || "")) throw Object.assign(new Error(t("recNoAccount")), { shown: true });
      const up = ethers.getAddress(lk.up);
      const pr = await postJson(CONFIG.profileRead, { account: up, signer });
      const me = ethers.getAddress(account.record.address);
      if (!pr.keys.includes(me)) {
        say("joinRecMsg", t("updating"), "line-dim"); writing(true);
        try {
          const n = await postJson(CONFIG.relayNonce, { account: up, signer });
          const payload = UPRelay.addDevice({ length: pr.keys.length, address: me, role: "admin", name: devName, chainId: Number(n.chainId) });
          const base = Number.isInteger(n.time) && n.time > 0 ? n.time : Math.floor(Date.now() / 1000);
          const validity = UPRelay.validity(0, base + 600);
          const digest = UPRelay.digest({ chainId: n.chainId, keyManager: n.keyManager, nonce: BigInt(n.nonce), validity, payload });
          await postJson(CONFIG.relay, { account: up, nonce: n.nonce, validity: validity.toString(), payload, signature: sk.sign(digest).serialized });
        } finally { writing(false); }
      }
      $("joinRecPw").value = ""; $("joinRecFile").value = ""; SiteUI.refreshFiles();
      say("joinRecMsg", t("recJoined"), "line-ok");
      await joinLookup(true);
    } catch (e) { say("joinRecMsg", explain(e), "line-err"); }
    finally { if (raw) K.wipe(raw); busy(false); }
  });
  $("copyJoin").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(account.record.address); say("joinMsg", t("copied"), "line-ok"); } catch (e) { /* select by hand */ }
  });

  // ---- the account's computers: listed from the network; authorized and revoked by an administrator, over the
  // relay (shared/relay.js addDevice, removeDevice), the service paying as for the profile.
  let devState = { keys: null, devices: [], role: null };
  const readDevices = async () => {
    const res = await fetch(CONFIG.profileRead, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ account: account.up, signer: account.record.address }) });
    if (!res.ok) {
      const no = await res.json().catch(() => ({}));
      throw Object.assign(new Error(t("err_unavailable")), { shown: true, unknown: res.status === 403 && no.error === "unknown_account" });
    }
    const b = await res.json();
    if (!b || b.account !== account.up || !Array.isArray(b.keys)) throw Object.assign(new Error(t("err_unavailable")), { shown: true });
    return b;
  };
  async function refreshDevices() {
    try { const b = await readDevices(); devState = { keys: b.keys, devices: b.devices || [], role: b.role, company: b.company === true }; }
    catch (e) { if (e.unknown) showGone("goneDeleted"); return; }
    // Its keys read, and this computer's is no longer among them: revoked from another device.
    if (devState.keys.length && account && account.record && !devState.keys.includes(ethers.getAddress(account.record.address))) { showGone("goneRevoked"); return; }
    renderDevices();
    await showChanges();
    // This computer's name as written in the account (it may have been changed from another computer, or a restored
    // copy may carry an older one).
    const me = account && account.record ? devState.devices.find((d) => d.address === ethers.getAddress(account.record.address)) : null;
    if (me && me.name && me.name !== account.nameInAccount) {
      await save({ ...account, name: me.name, nameInAccount: me.name });
      $("devNameLine").hidden = false; $("devNameLine").innerHTML = t("devNameLine", { name: esc2(me.name) });
    }
  }
  // The account deleted, or this computer revoked, from another device: said on the page. Nothing is removed by itself:
  // the access is taken off this computer when the client says so.
  function showGone(key) {
    if (!account || !account.up) return;
    for (const id of ["pDevices", "pRecovery", "pClose", "sitesBox", "termsBox", "pBackupPanel", "editBox"]) $(id).hidden = true;
    $("goneText").innerHTML = t(key, { name: esc2(closeWord()) }); $("pGone").dataset.why = key; $("pGone").hidden = false;
  }
  $("goneBtn").addEventListener("click", () => forgetAccess());
  // The account's computers as this computer last saw them: what changed since is shown until "Seen" (audit U-10).
  // The changes made from here are saved at once (rememberDevices), so only the others' show.
  const deviceList = () => devState.devices.map((d) => ({ address: d.address, name: d.name || "", role: d.role }));
  async function rememberDevices() { if (account && account.up) await save({ ...account, knownDevices: deviceList() }); }
  async function showChanges() {
    if (!account || !account.up) return;
    if (!Array.isArray(account.knownDevices)) { await rememberDevices(); return; } // the first time: nothing to compare
    const before = new Map(account.knownDevices.map((d) => [d.address, d])), now = new Map(deviceList().map((d) => [d.address, d]));
    const added = [...now.values()].filter((d) => !before.has(d.address)), removed = [...before.values()].filter((d) => !now.has(d.address));
    const box = $("devChanges");
    if (!added.length && !removed.length) { box.hidden = true; return; }
    const ul = document.createElement("ul");
    const li = (text) => ul.appendChild(Object.assign(document.createElement("li"), { textContent: text }));
    for (const d of added) li(t("devChangesAdded", { name: d.name || t("devNoName"), role: t("devRole_" + d.role) }));
    for (const d of removed) li(t("devChangesRemoved", { name: d.name || t("devNoName") }));
    const text = $("devChangesText"); text.innerHTML = "";
    text.append(Object.assign(document.createElement("b"), { textContent: t("devChangesTitle") }), ul, Object.assign(document.createElement("div"), { textContent: t("devChangesHint") }));
    box.hidden = false;
  }
  $("secondAdminLater").addEventListener("click", async () => { await save({ ...account, secondAdminLater: new Date(Date.now() + 30 * 86400000).toISOString() }); $("secondAdmin").hidden = true; });
  $("secondAdminGo").addEventListener("click", () => {
    $("devAddBox").open = true; $("devAddBox").hidden = false;
    $("devAddBox").querySelector("input[name=devRole][value=admin]").checked = true;
    $("devCode").focus(); $("devAddBox").scrollIntoView({ block: "start" });
  });
  $("devChangesOk").addEventListener("click", async () => { await rememberDevices(); $("devChanges").hidden = true; });
  function renderDevices() {
    const box = $("devList"); box.innerHTML = "";
    const me = account && account.record ? ethers.getAddress(account.record.address) : null;
    const admin = devState.role === "admin";
    for (const d of devState.devices) {
      const row = document.createElement("div"); row.style.cssText = "display:flex; gap:10px; align-items:center; margin-top:8px;";
      const text = document.createElement("div"); text.style.flex = "1"; text.className = "lead";
      const b = document.createElement("b"); b.textContent = d.name || t("devNoName");
      const small = document.createElement("div"); small.className = "note"; small.style.margin = "0";
      small.textContent = `${t("devRole_" + d.role)} · ${grouped(d.address).slice(0, 14)}…${d.address === me ? " · " + t("devThis") : ""}${d.update ? " · " + t("devToUpdate") : ""}`;
      text.append(b, small); row.appendChild(text);
      // An access whose allowed operations are not the services' of today (a new operation, or an access of 0.5.x).
      if (admin && d.update) {
        const u = Object.assign(document.createElement("button"), { type: "button", textContent: t("devUpdate") }); u.style.width = "auto";
        u.addEventListener("click", () => updateDevice(d));
        row.appendChild(u);
      }
      if (admin && d.address !== me) {
        const r = Object.assign(document.createElement("button"), { type: "button", className: "secondary", textContent: t("devRevoke") }); r.style.width = "auto";
        r.addEventListener("click", () => askRevoke(d));
        row.appendChild(r);
      }
      box.appendChild(row);
    }
    $("devAddBox").hidden = !admin; $("phoneAddBox").hidden = !admin;
    $("pClose").hidden = !admin; $("closeBox").hidden = !!devState.company; $("closeCompany").hidden = !devState.company;
    $("closePwBox").hidden = account.record.method !== "password"; $("closeLabel").textContent = t("closeLabel", { name: closeWord() });
    $("pRecovery").hidden = !admin; $("recKeyBox").hidden = account.record.method !== "password"; showRecovery();
    // One administrator only: a second one advised, never required; "Later" waits 30 days (audit U-09).
    const admins = devState.devices.filter((d) => d.role === "admin").length;
    $("secondAdmin").hidden = !admin || admins !== 1 || (account.secondAdminLater && Date.now() < Date.parse(account.secondAdminLater));
    $("devKeyBox").hidden = !admin || account.record.method !== "password";
    // An access key cannot change the profile (the account refuses it): only its own name.
    $("eProfileBox").hidden = devState.role === "access"; $("eProfileBtn").hidden = devState.role === "access";
  }
  const esc2 = (v) => String(v || "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  let revoking = null, adding = null;
  // The password field goes inside the confirmation being shown (authorize or revoke), and back below otherwise.
  const keyHome = { parent: $("devKeyBox").parentNode, next: $("devKeyBox").nextSibling };
  function placeKeyBox(confirmBox) {
    const box = $("devKeyBox");
    if (confirmBox) confirmBox.insertBefore(box, confirmBox.querySelector("button"));
    else keyHome.parent.insertBefore(box, keyHome.next);
  }
  function askRevoke(d) {
    revoking = d; adding = null; $("devAddConfirm").hidden = true;
    placeKeyBox($("devRevokeConfirm"));
    $("devRevokeText").innerHTML = t("devRevokeText", { name: esc2(d.name || t("devNoName")), code: esc2(grouped(d.address)) });
    $("devRevokeConfirm").hidden = false; $("devRevokeCancel").focus();
  }
  $("devRevokeCancel").addEventListener("click", () => { revoking = null; $("devRevokeConfirm").hidden = true; placeKeyBox(null); });
  // The key unlocked once for one change of the list, then wiped; the list read again just before, so the change
  // is made on the account as it is now.
  async function withDeviceKey(fn) {
    if (!(await guard("devMsg"))) return false;
    busy(true, "devMsg");
    let secret = null;
    try {
      const unlock = account.record.method === "secret" ? { secret: (secret = await Passkey.secret(account.record.meta)) } : { password: $("devKeyPw").value };
      await K.withKey(account.record, unlock, async (sk) => { say("devMsg", t("updating"), "line-dim"); writing(true); try { await fn(sk); } finally { writing(false); } });
      $("devKeyPw").value = "";
      return true;
    } catch (e) { say("devMsg", explain(e), "line-err"); return false; } finally { if (secret) K.wipe(secret); busy(false); }
  }
  $("devRevokeYes").addEventListener("click", async () => {
    const d = revoking; if (!d) return;
    $("devRevokeConfirm").hidden = true; revoking = null; placeKeyBox(null);
    const ok = await withDeviceKey(async (sk) => {
      const now = await readDevices();
      await relaySend(sk, UPRelay.removeDevice({ list: now.keys, address: d.address }));
    });
    if (ok) { await refreshDevices(); await rememberDevices(); $("devChanges").hidden = true; say("devMsg", t("devRevoked", { name: d.name || t("devNoName") }), "line-ok"); }
  });
  async function updateDevice(d) {
    revoking = null; adding = null; $("devRevokeConfirm").hidden = true; $("devAddConfirm").hidden = true; placeKeyBox(null);
    const ok = await withDeviceKey(async (sk) => { await relaySend(sk, (chainId) => UPRelay.updateDevice({ address: d.address, chainId })); });
    if (ok) { await refreshDevices(); say("devMsg", t("devUpdated", { name: d.name || t("devNoName") }), "line-ok"); }
  }
  $("devAddBtn").addEventListener("click", () => {
    const address = parseCode($("devCode").value), name = oneLine($("devName").value);
    const role = document.querySelector("input[name=devRole]:checked").value;
    if (!address) { say("devMsg", t("devCodeBad"), "line-err"); return; }
    if ((devState.keys || []).includes(address)) { say("devMsg", t("devCodeKnown"), "line-err"); return; }
    if (!name) { say("devMsg", t("devNameMissing"), "line-err"); return; }
    stopPair(); askAdd({ address, name, role });
  });
  // The confirmation of a new device: a computer (its code typed) or a phone (its address from the pairing, with the
  // 4-digit code to compare). An administrator can do everything: one more explicit confirmation.
  const addHome = { parent: $("devAddConfirm").parentNode, next: $("devAddConfirm").nextSibling };
  const ackOk = () => (!adding || adding.role !== "admin" || $("devAdminAck").checked) && (!adding || !adding.pin || $("devPairAck").checked);
  function askAdd(a) {
    adding = a; revoking = null; $("devRevokeConfirm").hidden = true;
    const role = esc2(t("devRole_" + a.role));
    $("devAddText").innerHTML = a.pin ? t("devAddPhoneText", { name: esc2(a.name), pin: esc2(a.pin), role }) : t("devAddText", { name: esc2(a.name), code: esc2(grouped(a.address)), role });
    const box = $("devAddConfirm");
    if (a.pin) $("phoneAddBox").appendChild(box); else addHome.parent.insertBefore(box, addHome.next);
    $("devAdminAckRow").hidden = a.role !== "admin"; $("devAdminAck").checked = false;
    $("devPairAckRow").hidden = !a.pin; $("devPairAck").checked = false;
    $("devAddYes").disabled = !ackOk();
    placeKeyBox(box);
    box.hidden = false; $("devAddCancel").focus();
  }
  $("devAddCancel").addEventListener("click", () => { adding = null; $("devAddConfirm").hidden = true; placeKeyBox(null); });
  $("devAdminAck").addEventListener("change", () => { $("devAddYes").disabled = !ackOk(); });
  $("devPairAck").addEventListener("change", () => { $("devAddYes").disabled = !ackOk(); });

  // ---- adding a phone: a pairing in the service (shared/pair.js), its link shown as a QR; the phone's app scans it
  // and leaves its key's address; once it is there, the same confirmation as for a computer, with the 4-digit code.
  let pairing = null;
  function stopPair() { if (pairing) { clearTimeout(pairing.timer); pairing = null; } $("phonePair").hidden = true; $("phoneQrBtn").disabled = false; }
  const pairCall = async (body) => {
    const res = await fetch(CONFIG.pair, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const b = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(b.error || String(res.status)), { status: res.status, code: b.error });
    return b;
  };
  $("phoneQrBtn").addEventListener("click", async () => {
    const name = oneLine($("phoneName").value), role = document.querySelector("input[name=phoneRole]:checked").value;
    if (!name) { say("devMsg", t("phoneNameMissing"), "line-err"); return; }
    stopPair(); adding = null; $("devAddConfirm").hidden = true; placeKeyBox(null);
    $("phoneQrBtn").disabled = true; say("devMsg", "", "");
    let p;
    try { p = await pairCall({ op: "open", account: account.up }); }
    catch (e) { $("phoneQrBtn").disabled = false; say("devMsg", t("err_unavailable"), "line-err"); return; }
    const qr = qrcode(0, "M"); qr.addData(UPPair.link({ base: new URL(CONFIG.pair).origin, id: p.id, account: account.up })); qr.make();
    $("phoneQr").src = qr.createDataURL(4, 2);
    $("phonePair").hidden = false;
    const me = pairing = { id: p.id, token: p.token, name, role, until: Date.parse(p.expires) || Date.now() + UPPair.TTL_MS, timer: null };
    const poll = async () => {
      if (pairing !== me) return;
      if (Date.now() > me.until) { stopPair(); say("devMsg", t("phoneExpired"), "line-dim"); return; }
      let w = null;
      try { w = await pairCall({ op: "wait", id: me.id, token: me.token }); }
      catch (e) { if (e.status === 404) { stopPair(); say("devMsg", t("phoneExpired"), "line-dim"); return; } }
      if (pairing !== me) return;
      if (w && w.state === "answered" && ethers.isAddress(w.address)) {
        const address = ethers.getAddress(w.address);
        stopPair();
        if ((devState.keys || []).includes(address)) { say("devMsg", t("phoneKnown"), "line-err"); return; }
        askAdd({ address, name: me.name, role: me.role, pin: UPPair.code(me.id, address), phone: true });
        return;
      }
      me.timer = setTimeout(poll, 2000);
    };
    me.timer = setTimeout(poll, 1500);
  });
  $("phoneQrCancel").addEventListener("click", () => stopPair());
  $("devAddYes").addEventListener("click", async () => {
    const a = adding; if (!a) return;
    if (!ackOk()) return;
    $("devAddConfirm").hidden = true; adding = null; placeKeyBox(null);
    const ok = await withDeviceKey(async (sk) => {
      const now = await readDevices();
      if (now.keys.includes(a.address)) throw Object.assign(new Error(t("devCodeKnown")), { shown: true });
      await relaySend(sk, (chainId) => UPRelay.addDevice({ length: now.keys.length, address: a.address, role: a.role, name: a.name, chainId }));
    });
    if (ok) {
      if (a.phone) $("phoneName").value = ""; else { $("devCode").value = ""; $("devName").value = ""; }
      await refreshDevices(); await rememberDevices(); $("devChanges").hidden = true; say("devMsg", t(a.phone ? "phoneAdded" : "devAdded", { name: a.name }), "line-ok");
    }
  });

  // ---- after a restore the extension knows only the key and the account: the profile (name, description, picture)
  // and this computer's name are read back from the account, through the service. Nothing is written.
  async function fillFromNetwork() {
    let b;
    try {
      const res = await fetch(CONFIG.profileRead, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ account: account.up, signer: account.record.address }) });
      if (!res.ok) return;
      b = await res.json();
    } catch (e) { return; }
    if (!b || !account || b.account !== account.up || !b.name) return;
    // The picture: the account's card (refreshCard), checked by the service, not a link to another site.
    await save({ ...account, profileName: b.name, profileDesc: b.description || "", picture: account.picture || null,
      ...(b.deviceName ? { nameInAccount: b.deviceName, name: b.deviceName } : {}) });
    if (!$("sMain").hidden) await showMain();
  }

  // ---- the projects' sites connected to the account (background.js, confirm.js)
  async function renderSites() {
    const sites = (await chrome.storage.local.get("sites")).sites || {};
    const list = $("sitesList"); list.innerHTML = "";
    const mine = Object.entries(sites).filter(([, v]) => account && account.up && v.account === account.up);
    if (!mine.length) { list.appendChild(Object.assign(document.createElement("div"), { className: "lead", textContent: t("sitesNone") })); return; }
    for (const [origin] of mine) {
      const row = document.createElement("div"); row.className = "ctrl-row"; row.style.cssText = "display:flex; gap:10px; align-items:center; margin-top:8px;";
      const name = Object.assign(document.createElement("span"), { className: "lead", textContent: new URL(origin).host }); name.style.flex = "1";
      const b = Object.assign(document.createElement("button"), { type: "button", className: "secondary", textContent: t("siteRemove") }); b.style.width = "auto";
      b.addEventListener("click", async () => {
        const all = (await chrome.storage.local.get("sites")).sites || {};
        delete all[origin]; await chrome.storage.local.set({ sites: all }); renderSites();
      });
      row.append(name, b); list.appendChild(row);
    }
  }

  async function showMain() {
    if (account.up && !account.backupHasAccount) {
      show("sNeedBackup");
      $("needPwBox").hidden = account.record.method !== "password";
      return;
    }
    show("sMain");
    $("code").textContent = account.record.address;
    // The computer's name as written in the account at its creation (BACKLOG item 7); unknown after a restore.
    const esc = (v) => String(v || "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
    $("devNameLine").hidden = !(account.up && account.nameInAccount);
    if (account.up && account.nameInAccount) $("devNameLine").innerHTML = t("devNameLine", { name: esc(account.nameInAccount) });
    showBackupState();
    const has = !!account.up;
    $("pBackupPanel").hidden = !has;
    const join = !has && !!account.join;
    $("pCreate").hidden = has || join; $("pAccount").hidden = !has; $("pJoin").hidden = !join;
    if (join && !$("joinName").value.trim()) $("joinName").value = account.name || t("cNameDefault");
    if (join) { $("joinCode").textContent = grouped(account.record.address); startJoinPoll(); } else stopJoinPoll();
    $("pGone").hidden = true; $("pClose").hidden = true; $("closeConfirm").hidden = true; $("editBox").hidden = false;
    $("closeName").value = ""; $("closePw").value = ""; syncClose();
    $("pDevices").hidden = !has; if (has) refreshDevices();
    $("createPwBox").hidden = has || account.record.method !== "password";
    if (has) { renderAccount(); refreshCard(); prefillEdit(); if (account.accountFromFile) confirmAccount(); } else if (!join) findAccount();
    $("sitesBox").hidden = !has; if (has) renderSites();
    // Terms or privacy policy changed since this computer last accepted or read them (also an account made before).
    $("termsBox").hidden = !has || account.termsAccepted === UPRequest.TERMS;
    if (!$("termsBox").hidden) $("termsText").innerHTML = t("termsChanged", { date: new Date(UPRequest.TERMS + "T12:00:00Z").toLocaleDateString(LANG === "it" ? "it-IT" : "en-GB", { day: "numeric", month: "long", year: "numeric" }) });
    if (has && !account.profileName) fillFromNetwork();
    $("unlockBox").hidden = true;
    $("removeAck").checked = false; $("removeBtn").disabled = true; $("removeConfirm").hidden = true;
    if (!has) resetCreateForm();
  }
  $("termsOk").addEventListener("click", async () => { await save({ ...account, termsAccepted: UPRequest.TERMS }); $("termsBox").hidden = true; });
  $("copyCode").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(account.record.address); say("mainMsg", t("copied"), "line-ok"); } catch (e) { /* select by hand */ }
  });
  const oneLine = (v) => String(v || "").replace(/\s+/g, " ").trim().slice(0, 64);

  // ---- the account: created by ChainIntegrate's service with an invitation code (tools/creator)
  let avatar = null; // { dataUrl, w, h }, at most 512 px
  function loadImage(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("image")); i.src = src; }); }
  // The service shows pictures up to 200 KB (its CARD_MAX): a larger one is made smaller until it fits.
  const MAX_PICTURE = 200 * 1024;
  async function resize(src, max) {
    const img = await loadImage(src);
    for (let side = max; ; side = Math.floor(side * 0.85)) {
      const p = draw(img, side);
      if ((p.dataUrl.length - p.dataUrl.indexOf(",") - 1) * 0.75 <= MAX_PICTURE || side < 64) return p;
    }
  }
  function draw(img, max) {
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    c.getContext("2d").drawImage(img, 0, 0, w, h);
    const ctx = c.getContext("2d");
    // PNG when the picture has transparent pixels (a logo), JPEG otherwise (a photo); never WebP, which Universal
    // Everything does not show (BACKLOG item 4).
    const alpha = ctx.getImageData(0, 0, w, h).data;
    let transparent = false;
    for (let i = 3; i < alpha.length; i += 4) if (alpha[i] < 255) { transparent = true; break; }
    const dataUrl = transparent ? c.toDataURL("image/png") : c.toDataURL("image/jpeg", 0.88);
    return { dataUrl, w, h };
  }
  function showAvatar() {
    SiteUI.refreshFiles(); // the chosen file's name follows the field (emptied with "Remove")
    const box = $("avatarPrev"); box.innerHTML = "";
    if (!avatar) { const n = document.createElement("span"); n.textContent = t("noImage"); box.appendChild(n); return; }
    const img = document.createElement("img"); img.src = avatar.dataUrl; img.alt = "";
    const rm = document.createElement("button"); rm.type = "button"; rm.className = "secondary"; rm.style.cssText = "width:auto; margin:0; padding:6px 10px; font-size:12px;"; rm.textContent = t("imgRemove");
    rm.addEventListener("click", () => { avatar = null; $("pAvatar").value = ""; showAvatar(); });
    box.append(img, rm);
  }
  // The form as new: also the file field, so the same picture chosen again is seen (BACKLOG item 3).
  function resetCreateForm() {
    avatar = null; $("pAvatar").value = ""; showAvatar(); syncName();
    if (!$("cName").value.trim()) $("cName").value = (account && account.name) || t("cNameDefault");
  }
  // The name: lowercase as it is typed; the rule of shared/request.js shown under the field and on the button.
  function syncName() {
    const v = $("pName").value;
    const ok = UPRequest.NAME_RE.test(v);
    $("nameHint").textContent = !v ? t("nameHint") : ok ? t("nameOk") : t("nameBad");
    $("nameHint").className = "note " + (!v ? "" : ok ? "line-ok" : "line-err");
    $("createBtn").disabled = !ok;
  }
  $("pName").addEventListener("input", () => {
    const el = $("pName"), pos = el.selectionStart, low = el.value.toLowerCase();
    if (low !== el.value) { el.value = low; el.setSelectionRange(pos, pos); }
    syncName();
  });
  $("pAvatar").addEventListener("change", async (ev) => {
    const f = ev.target.files && ev.target.files[0];
    if (!f) return;
    try {
      const src = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
      avatar = await resize(src, 512);
    } catch (e) { avatar = null; ev.target.value = ""; say("createMsg", t("imgBad"), "line-err"); }
    showAvatar();
  });

  // After a restore (or if the creation answer was lost), the account this key belongs to is asked to the service.
  let lookedUp = false;
  async function findAccount() {
    if (lookedUp || !CONFIG.lookup) return;
    lookedUp = true;
    try {
      const res = await fetch(CONFIG.lookup, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ address: account.record.address }) });
      if (!res.ok) return;
      const b = await res.json();
      if (!b.up || !ethers.isAddress(b.up) || account.up) return;
      await save({ ...account, up: ethers.getAddress(b.up), network: b.network || "lukso" });
      await showMain();
    } catch (e) { /* offline: the client can still create or try later */ }
  }

  // An account taken from a backup file is confirmed with the service when it answers: a file changed by hand cannot
  // tie the key to another account (the service knows which account each key was created with).
  async function confirmAccount() {
    try {
      const res = await fetch(CONFIG.lookup, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ address: account.record.address }) });
      if (!res.ok) return; // offline or unknown to the service: the file's account stays
      const b = await res.json();
      if (!b.up || !ethers.isAddress(b.up)) return;
      if (ethers.getAddress(b.up) === ethers.getAddress(account.up)) { await save({ ...account, accountFromFile: false }); return; }
      // The file named another account: the service's wins, and a new backup copy naming it is required.
      await save({ ...account, up: ethers.getAddress(b.up), network: b.network || "lukso", accountFromFile: false, backupHasAccount: false });
      await showMain();
    } catch (e) { /* offline: try again at the next opening */ }
  }

  // The account's card (shared/card.js): name and picture read from the account through the service, the picture
  // checked with its hash and kept here; read again each time the page opens. The picture made on this computer
  // (a data: URL, at the creation or a change) until then; never one from another site.
  let keptCard = null;
  const cardPost = async (path, body) => {
    if (path !== "/api/profile/read") throw new Error("path");
    const res = await fetch(CONFIG.profileRead, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(String(res.status));
    return res.json();
  };
  async function refreshCard() {
    const up = account && account.up;
    if (!up) return;
    if (!keptCard) keptCard = (await chrome.storage.local.get("card")).card || null;
    if (keptCard && keptCard.address === up) renderAccount();
    const c = await UPCard.refresh(cardPost, up, keptCard);
    if (!c || !account || account.up !== up) return;
    keptCard = c;
    try { await chrome.storage.local.set({ card: c }); } catch (e) { /* shown anyway */ }
    if (!$("pAccount").hidden) renderAccount();
  }
  async function forgetCard() { keptCard = null; try { await chrome.storage.local.remove("card"); } catch (e) { /* none */ } }

  function renderAccount() {
    $("accountAddr").textContent = account.up;
    const card = $("accountCard"); card.innerHTML = "";
    const mine = keptCard && keptCard.address === account.up ? keptCard : null;
    const picture = mine ? mine.data : typeof account.picture === "string" && UPCard.isPicture(account.picture) ? account.picture : null;
    if (picture) { const img = document.createElement("img"); img.src = picture; img.alt = ""; card.appendChild(img); }
    const b = document.createElement("b"); b.textContent = account.profileName || ""; card.appendChild(b);
    const tg = document.createElement("span"); tg.className = "tag"; tg.textContent = UPCard.tag(mine ? mine.name : account.profileName, account.up); card.appendChild(tg);
    $("profileLink").href = CONFIG.profileBase + account.up + (account.network === "lukso-testnet" ? "?network=testnet" : "");
  }

  $("createBtn").addEventListener("click", async () => {
    if (!(await guard("createMsg"))) return;
    if (!$("invite").value.trim()) { say("createMsg", t("noInvite"), "line-err"); return; }
    if (!$("pName").value.trim()) { say("createMsg", t("noName"), "line-err"); return; }
    if (!UPRequest.NAME_RE.test($("pName").value)) { say("createMsg", t("nameBad"), "line-err"); return; }
    const devName = oneLine($("cName").value);
    if (!devName) { say("createMsg", t("noDevName"), "line-err"); return; }
    if (!$("termsAck").checked) { say("createMsg", t("termsMissing"), "line-err"); return; }
    busy(true, "createMsg");
    let network;
    try { network = (await (await fetch(CONFIG.health)).json()).network; } catch (e) { network = null; }
    if (!UPRequest.NETWORKS.includes(network)) { say("createMsg", t("err_network"), "line-err"); busy(false); return; }
    const { request, errors } = UPRequest.create({
      network,
      profile: { name: $("pName").value, description: $("pDesc").value, tags: [], links: [] },
      images: { avatar, cover: null },
      controllers: [{ address: account.record.address, name: devName, role: "admin" }],
      terms: UPRequest.TERMS,
    });
    if (errors.length) { say("createMsg", errors.includes("profile.nameRule") ? t("nameBad") : t("err_bad_request"), "line-err"); busy(false); return; }
    let secret = null;
    try {
      // The request is signed with this computer's key, unlocked as usual: the service creates the account only
      // for a key its owner holds.
      const unlock = account.record.method === "secret" ? { secret: (secret = await Passkey.secret(account.record.meta)) } : { password: $("createPw").value };
      // The key stays open until the required backup copy that names the account is made (right after).
      const privateKey = await K.open(account.record, unlock);
      endPending();
      pending = { mode: "renew", privateKey, address: account.record.address, withAccount: true };
      const signature = new ethers.SigningKey(ethers.hexlify(privateKey)).sign(ethers.hashMessage(UPRequest.signingMessage(request))).serialized;
      $("createPw").value = "";
      say("createMsg", t("creating"), "line-dim");
      let res, body;
      writing(true, "create");
      try {
        const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 300000);
        res = await fetch(CONFIG.service, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ invite: $("invite").value.trim(), request, signature }), signal: ctl.signal });
        clearTimeout(timer);
        body = await res.json().catch(() => ({}));
      } catch (e) { throw Object.assign(new Error(t("err_network")), { shown: true }); }
      finally { writing(false); }
      if (!res.ok) {
        if (body.error === "bad_request" && Array.isArray(body.problems) && body.problems.includes("profile.nameRule")) throw Object.assign(new Error(t("nameBad")), { shown: true });
        const key = "err_" + (body.error || "unavailable");
        const msg = body.error === "failed" ? t("err_failed", { ref: (body.tx || "").slice(0, 18) }) : I18N[LANG][key] ? t(key) : t("err_unavailable");
        throw Object.assign(new Error(msg), { shown: true });
      }
      await save({ ...account, up: body.up, network: body.network || network, profileName: request.profile.name, profileDesc: request.profile.description, name: devName, nameInAccount: devName, picture: avatar ? (await resize(avatar.dataUrl, 128)).dataUrl : null, createdAt: new Date().toISOString(), termsAccepted: UPRequest.TERMS });
      $("invite").value = ""; $("pName").value = ""; $("pDesc").value = ""; resetCreateForm();
      verifyMode = "setup";
      show("sBackup");
      $("backupAccountNote").hidden = false;
    } catch (e) { endPending(); say("createMsg", explain(e), "line-err"); } finally { if (secret) K.wipe(secret); busy(false); }
  });

  $("checkBackup").addEventListener("click", () => { endPending(); verifyMode = "check"; show("sVerify"); $("verifyAgain").hidden = true; });

  // A new backup copy needs the key: unlocked with the computer's lock or this computer's password.
  async function startRenew(password, msgId = "mainMsg") {
    if (!(await guard(msgId))) return;
    busy(true, msgId);
    let secret = null;
    try {
      const unlock = account.record.method === "secret" ? { secret: (secret = await Passkey.secret(account.record.meta)) } : { password };
      const privateKey = await K.open(account.record, unlock);
      endPending();
      pending = { mode: "renew", privateKey, address: account.record.address, withAccount: !!account.up };
      $("unlockPw").value = ""; $("needPw").value = "";
      $("backupAccountNote").hidden = true;
      verifyMode = "setup";
      show("sBackup");
      $("backupAccountNote").hidden = msgId !== "needMsg";
    } catch (e) { say(msgId, explain(e), "line-err"); } finally { if (secret) K.wipe(secret); busy(false); }
  }
  $("needBtn").addEventListener("click", () => startRenew($("needPw").value, "needMsg"));
  $("copyAccount").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(account.up); say("mainMsg", t("accountCopied"), "line-ok"); } catch (e) { /* select by hand */ }
  });
  $("newBackup").addEventListener("click", () => {
    if (account.record.method === "secret") startRenew();
    else { $("unlockBox").hidden = false; $("unlockPw").focus(); }
  });
  $("unlockBtn").addEventListener("click", () => startRenew($("unlockPw").value));

  $("removeAck").addEventListener("change", () => { $("removeBtn").disabled = !$("removeAck").checked; });
  // Removal in two steps (BACKLOG item 1): the checkbox, then a confirmation that names the account; "Cancel"
  // has the focus.
  $("removeBtn").addEventListener("click", () => {
    if (!$("removeAck").checked) return;
    const esc = (v) => String(v || "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
    $("removeConfirmText").innerHTML = t("removeConfirm", { name: esc(account.profileName), code: esc(account.record.address) });
    $("removeConfirm").hidden = false;
    $("removeCancel").focus();
  });
  $("removeCancel").addEventListener("click", () => { $("removeConfirm").hidden = true; $("removeAck").checked = false; $("removeBtn").disabled = true; });
  $("removeYes").addEventListener("click", async () => {
    if (!$("removeAck").checked || $("removeConfirm").hidden) return;
    await forgetAccess();
  });
  async function forgetAccess() {
    await store.del(); await chrome.storage.local.remove("sites"); await forgetCard(); account = null; endPending();
    devState = { keys: null, devices: [], role: null };
    $("removeConfirm").hidden = true;
    show("sWelcome");
  }

  // ---- the account deleted, from an administrator's computer, as in the app: its name typed, then a confirmation with
  // "Cancel" focused. The relay's closeAccount built from the account's keys as they are now; the service has it written,
  // then deletes what it keeps. A company's account: only after asking ChainIntegrate (the service refuses it too).
  const closeWord = () => account.profileName || account.up.slice(0, 6);
  function syncClose() { $("closeBtn").disabled = !account || !account.up || $("closeName").value.trim().toLowerCase() !== closeWord().toLowerCase(); }
  $("closeName").addEventListener("input", () => { $("closeConfirm").hidden = true; syncClose(); });
  $("closeBtn").addEventListener("click", () => {
    syncClose(); if ($("closeBtn").disabled) return;
    $("closeConfirmText").innerHTML = t("closeConfirm", { name: esc2(closeWord()) });
    $("closeConfirm").hidden = false; $("closeCancel").focus();
  });
  $("closeCancel").addEventListener("click", () => { $("closeConfirm").hidden = true; $("closeName").value = ""; $("closePw").value = ""; syncClose(); });
  $("closeYes").addEventListener("click", async () => {
    if ($("closeConfirm").hidden) return;
    $("closeConfirm").hidden = true;
    if (!(await guard("closeMsg"))) return;
    busy(true, "closeMsg");
    let secret = null, sent = false;
    try {
      const unlock = account.record.method === "secret" ? { secret: (secret = await Passkey.secret(account.record.meta)) } : { password: $("closePw").value };
      await K.withKey(account.record, unlock, async (sk) => {
        writing(true, "close");
        try {
          const now = await readDevices();
          if (now.company === true) throw shown("closeCompanyMsg");
          const payload = UPRelay.closeAccount({ list: now.keys });
          sent = true;
          await relaySend(sk, payload);
        } finally { writing(false); }
      });
      await forgetAccess(); say("welcomeMsg", t("closed"), "line-ok");
    } catch (e) {
      // No clear answer after sending it: the service says whether it still knows the account.
      let gone = false;
      if (sent && e.reason !== "company_account") { try { await readDevices(); } catch (x) { gone = x.unknown === true; } }
      if (gone) { await forgetAccess(); say("welcomeMsg", t("closed"), "line-ok"); return; }
      say("closeMsg", e.reason === "company_account" ? t("closeCompanyMsg") : sent ? t("closeFailed") : explain(e), "line-err");
    } finally { if (secret) K.wipe(secret); $("closePw").value = ""; busy(false); }
  });

  // ---- language
  function applyI18n() {
    document.documentElement.lang = LANG;
    document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.getAttribute("data-i18n")); });
    document.querySelectorAll("[data-i18n-html]").forEach((el) => { el.innerHTML = t(el.getAttribute("data-i18n-html")); });
    document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => { el.placeholder = t(el.getAttribute("data-i18n-placeholder")); });
    $("langToggle").textContent = t("langToggleBtn");
    pwHintUpdates.forEach((u) => u());
    $("extVersion").textContent = t("extVersion", { v: chrome.runtime.getManifest().version });
    if (latest) showUpdate();
    showAndroid();
    if (account && !account.up) { syncName(); showAvatar(); }
    if (account && account.up) { syncEditName(); showEditAvatar(); if ($("pGone").hidden) renderDevices(); else showGone($("pGone").dataset.why); }
    if (account && !$("sMain").hidden) showBackupState();
  }
  $("langToggle").addEventListener("click", () => { LANG = LANG === "it" ? "en" : "it"; SiteUI.saveLang(LANG); applyI18n(); });

  // ---- integrity (lib/integrity.js): the key is not unlocked when a file of the extension differs from the published one.
  const integrity = { state: "pending", bad: [] };
  async function checkIntegrity() {
    Object.assign(integrity, await Integrity.check());
    if (integrity.state === "bad") { $("integrityBox").hidden = false; $("integrityFiles").textContent = integrity.bad.join(", "); }
  }
  const integrityReady = checkIntegrity();
  // true when the key may be used; otherwise says why, in the message box of the screen.
  async function guard(msgId) {
    await integrityReady;
    if (integrity.state !== "bad") return true;
    if (msgId) say(msgId, t("integrityBlocked"), "line-err");
    window.scrollTo(0, 0);
    return false;
  }

  // ---- changes to the account (profile, this computer's name), gas paid by the service (LSP25, shared/relay.js)
  let editAvatar = null;
  function prefillEdit() {
    $("eName").value = account.profileName || ""; $("eDesc").value = account.profileDesc || "";
    editAvatar = null; $("eAvatar").value = ""; showEditAvatar(); syncEditName();
    $("rName").value = account.nameInAccount || account.name || "";
    $("editPwBox").hidden = account.record.method !== "password";
  }
  function showEditAvatar() {
    SiteUI.refreshFiles(); // the chosen file's name follows the field (emptied with "Remove")
    const box = $("ePrev"); box.innerHTML = "";
    if (!editAvatar) { const n = document.createElement("span"); n.textContent = t("keepPicture"); box.appendChild(n); return; }
    const img = document.createElement("img"); img.src = editAvatar.dataUrl; img.alt = "";
    const rm = document.createElement("button"); rm.type = "button"; rm.className = "secondary"; rm.style.cssText = "width:auto; margin:0; padding:6px 10px; font-size:12px;"; rm.textContent = t("imgRemove");
    rm.addEventListener("click", () => { editAvatar = null; $("eAvatar").value = ""; showEditAvatar(); });
    box.append(img, rm);
  }
  function syncEditName() {
    const v = $("eName").value, ok = UPRequest.NAME_RE.test(v);
    $("eNameHint").textContent = !v ? t("nameHint") : ok ? t("nameOk") : t("nameBad");
    $("eNameHint").className = "note " + (!v ? "" : ok ? "line-ok" : "line-err");
    $("eProfileBtn").disabled = !ok;
  }
  $("eName").addEventListener("input", () => {
    const el = $("eName"), pos = el.selectionStart, low = el.value.toLowerCase();
    if (low !== el.value) { el.value = low; el.setSelectionRange(pos, pos); }
    syncEditName();
  });
  $("eAvatar").addEventListener("change", async (ev) => {
    const f = ev.target.files && ev.target.files[0];
    if (!f) return;
    try {
      const src = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
      editAvatar = await resize(src, 512);
    } catch (e) { editAvatar = null; ev.target.value = ""; say("editMsg", t("imgBad"), "line-err"); }
    showEditAvatar();
  });

  const postJson = async (url, body) => {
    let res, b;
    try { res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); b = await res.json().catch(() => ({})); }
    catch (e) { throw Object.assign(new Error(t("err_network")), { shown: true }); }
    if (!res.ok) {
      const key = "err_" + (b.error || "unavailable");
      const msg = b.error === "failed" ? t("err_failed", { ref: (b.tx || "").slice(0, 18) })
        : b.error === "bad_request" && Array.isArray(b.problems) && b.problems.includes("profile.nameRule") ? t("nameBad")
        : I18N[LANG][key] ? t(key) : t("err_unavailable");
      throw Object.assign(new Error(msg), { shown: true, reason: b.reason });
    }
    return b;
  };
  // One operation on the account: the nonce from the service, the LSP25 hash signed by this computer's key, sent.
  // `payload`: the call, or a function of the network's chain id that builds it (an access's allowed operations).
  async function relaySend(sk, call) {
    const signer = account.record.address;
    const n = await postJson(CONFIG.relayNonce, { account: account.up, signer });
    const payload = typeof call === "function" ? call(Number(n.chainId)) : call;
    // Valid from the start (0) until ten minutes after the network's time as the service reads it: the computer's
    // clock does not count (the Key Manager compares with the block's time).
    const base = Number.isInteger(n.time) && n.time > 0 ? n.time : Math.floor(Date.now() / 1000);
    const validity = UPRelay.validity(0, base + 600);
    const digest = UPRelay.digest({ chainId: n.chainId, keyManager: n.keyManager, nonce: BigInt(n.nonce), validity, payload });
    return postJson(CONFIG.relay, { account: account.up, nonce: n.nonce, validity: validity.toString(), payload, signature: sk.sign(digest).serialized });
  }
  // While a change is written into the account: a window over the page (it cannot be used meanwhile), and leaving
  // the page asks first.
  let writingNow = false;
  // kind "create": the account's creation, its own words.
  function writing(on, kind) {
    writingNow = on;
    $("writingTitle").textContent = t(kind === "create" ? "creatingTitle" : kind === "close" ? "closingTitle" : "writingTitle"); $("writingText").textContent = t(kind === "create" ? "creatingText" : "writingText");
    $("writing").hidden = !on;
  }
  window.addEventListener("beforeunload", (e) => { if (writingNow) { e.preventDefault(); e.returnValue = t("writingText"); } });
  // The key unlocked once (computer's lock or password) for the whole change, then wiped.
  async function withUnlocked(fn) {
    if (!(await guard("editMsg"))) return;
    busy(true, "editMsg");
    let secret = null;
    try {
      const unlock = account.record.method === "secret" ? { secret: (secret = await Passkey.secret(account.record.meta)) } : { password: $("editPw").value };
      await K.withKey(account.record, unlock, async (sk) => { say("editMsg", t("updating"), "line-dim"); writing(true); try { await fn(sk); } finally { writing(false); } });
      $("editPw").value = "";
    } catch (e) { say("editMsg", explain(e), "line-err"); } finally { if (secret) K.wipe(secret); busy(false); }
  }

  $("rNameBtn").addEventListener("click", async () => {
    const name = oneLine($("rName").value);
    if (!name) { say("editMsg", t("noDevName"), "line-err"); return; }
    await withUnlocked(async (sk) => {
      await relaySend(sk, UPRelay.setName(account.record.address, name));
      await save({ ...account, name, nameInAccount: name });
      await showMain(); $("editBox").open = true;
      say("editMsg", t("nameUpdated", { name }), "line-ok");
    });
  });

  $("eProfileBtn").addEventListener("click", async () => {
    if (!UPRequest.NAME_RE.test($("eName").value)) { say("editMsg", t("nameBad"), "line-err"); return; }
    const { update, errors } = UPRequest.profileUpdate({ account: account.up, profile: { name: $("eName").value, description: $("eDesc").value, tags: [], links: [] },
      images: { avatar: editAvatar, cover: null }, keepPicture: !editAvatar, at: Math.floor(Date.now() / 1000) });
    if (errors.length) { say("editMsg", errors.includes("profile.nameRule") ? t("nameBad") : t("err_bad_request"), "line-err"); return; }
    const picture = editAvatar ? (await resize(editAvatar.dataUrl, 128)).dataUrl : account.picture;
    await withUnlocked(async (sk) => {
      // The service stores the new profile on IPFS (asked by this key), then the key writes its value.
      const signature = sk.sign(ethers.hashMessage(UPRequest.updateMessage(update))).serialized;
      const stored = await postJson(CONFIG.profile, { update, signature });
      await relaySend(sk, UPRelay.setProfile(stored.value));
      await forgetCard(); // the new name and picture are read again
      await save({ ...account, profileName: update.profile.name, profileDesc: update.profile.description, picture });
      await showMain(); $("editBox").open = true;
      say("editMsg", t("profileUpdated"), "line-ok");
    });
  });

  // ---- updates: the service announces the latest version (the one in its clone of the repository)
  const newer = (a, b) => { const x = String(a).split(".").map(Number), y = String(b).split(".").map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
  let latest = null, fromStore = false;
  function showUpdate() {
    const mine = chrome.runtime.getManifest().version;
    // From the Chrome Web Store the extension is updated by Chrome: no notice.
    const show = !!latest && !fromStore && newer(latest.version, mine) && /^https:\/\/github\.com\/ChainIntegrate\//.test(latest.download);
    $("updateBox").hidden = !show;
    if (show) { $("updateText").textContent = t("updateText", { mine, latest: latest.version }); $("updateLink").href = latest.download; }
  }
  // The Android app's latest APK, as the service announces it (only a file of this repository's releases), for "Add a
  // phone".
  let androidApp = null;
  function showAndroid() {
    $("phoneGet").hidden = !androidApp;
    if (androidApp) $("phoneGet").innerHTML = t("phoneGet", { url: androidApp.download, version: androidApp.version });
  }
  async function checkUpdate() {
    fromStore = await Integrity.fromStore();
    let b = null;
    try { b = await (await fetch(CONFIG.health)).json(); latest = b.extension && /^\d+\.\d+\.\d+$/.test(b.extension.version) ? b.extension : null; } catch (e) { latest = null; }
    const a = b && b.android;
    androidApp = a && /^\d+\.\d+\.\d+$/.test(a.version) && /^https:\/\/github\.com\/ChainIntegrate\/up-onboarding\/releases\/download\/android-v\d+\.\d+\.\d+\/chainintegrate-account-\d+\.\d+\.\d+\.apk$/.test(a.download) ? a : null;
    showUpdate(); showAndroid();
  }

  (async () => {
    // The password fields' "show" eye, the file fields' buttons in the page's language (0.7.1).
    SiteUI.passwordToggles(); SiteUI.fileButtons();
    pwHints();
    applyI18n();
    checkUpdate();
    account = await store.get();
    if (account && account.record) await showMain(); else show("sWelcome");
  })();
})();
