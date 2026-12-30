// ChainIntegrate Account on the phone (android/README.md). This first version: the phone's key, made and kept by
// the app's native code (PhoneKey.kt: the page only gets its address and the signatures it builds); joining an
// account by scanning the QR an administrator's extension shows (shared/pair.js, the service's /api/pair),
// comparing the 4-digit code; the account, found by the service from the phone's key (/api/lookup). An account can also
// be made here with an invitation (docs/mobile-onboarding.md): the phone's key and a recovery key, both administrators;
// the recovery key exists only in this page's memory and, encrypted with the owner's password (shared/keystore.js, as
// the extension's recovery stick), in the file the owner saves: ChainIntegrate gets its address, never the file nor
// the password. The same file brings the account back on a new phone. The account is deleted from its page here.
"use strict";
(function () {
  const $ = (id) => document.getElementById(id);
  const SERVICE = "https://account.chainintegrate.it"; // the same as BuildConfig.SERVICE
  const I18N = {
    it: {
      loading: "Un momento…",
      startTitle: "Benvenuto",
      startText: "Con questa app usi il tuo <b>account ChainIntegrate</b> dal telefono. Come vuoi iniziare?",
      startKey: "Prima ti chiediamo l'impronta, il volto o il PIN, per creare la chiave di questo telefono: resta nel telefono e non si può copiare altrove.",
      newBtn: "Ho un invito: crea il mio account", haveBtn: "Ho già un account",
      step1: "Passo 1 di 3", step2: "Passo 2 di 3", step3: "Passo 3 di 3", next: "Avanti", cancel: "Annulla",
      newTitle: "Crea il tuo account",
      inviteLabel: "Codice di invito", nameLabel: "Nome del profilo",
      nameHint: "Solo lettere minuscole, numeri e trattini, da 3 a 32 caratteri. Per esempio: maria-verdi.",
      nameBad: "❌ Solo lettere minuscole (a-z), numeri e trattini, da 3 a 32 caratteri, senza trattino all'inizio o alla fine.", nameOk: "✅ Il nome va bene.",
      descLabel: "Descrizione (facoltativa)", picLabel: "Immagine (facoltativa)", picBtn: "Scegli un'immagine", picRemove: "Togli",
      phoneLabel: "Nome di questo telefono", phoneDefault: (m) => (m ? "Telefono " + m : "Il mio telefono"),
      publicNote: "<b>Il profilo è pubblico</b>, anche il nome del telefono: chiunque può vederlo. Potrai modificarlo, ma le versioni precedenti restano consultabili.",
      noInvite: "❌ Scrivi il codice di invito: sono 12 caratteri.", noPhone: "❌ Scrivi un nome per questo telefono.",
      fileTitle: "File di recupero",
      fileText: "Se perdi il telefono, con questo file rientri nel tuo account da un telefono nuovo. Scegli una password e poi dove salvarlo: <b>fuori da questo telefono</b>, per esempio su Google Drive o su una chiavetta.",
      fileWarn: "Il file e la password li hai <b>solo tu</b>: ChainIntegrate non li riceve. Se perdi il telefono e anche il file, o la sua password, <b>nessuno può restituirti l'account</b>.",
      filePw: "Password del file (scrivila su un foglio)", filePw2: "Ripeti la password", fileSave: "Salva il file",
      pwShow: "Mostra la password", pwHide: "Nascondi la password",
      recNone: "Questo telefono non ha un file di recupero collegato al tuo account.",
      recLost: "Hai perso il file o la password? Finché hai questo telefono puoi crearne uno nuovo.",
      renewBtn: "Crea un nuovo file di recupero", renewFirst: "Crea il file di recupero", renewTitle: "Nuovo file di recupero",
      renewText: "Scegli una password e salva il nuovo file <b>fuori da questo telefono</b>, poi conferma con l'impronta. Se avevi già un file creato da questo telefono, <b>smette di funzionare</b>.",
      renewingTitle: "Sto collegando il nuovo file…", renewingText: "Ci vuole circa un minuto. Non chiudere l'app.",
      renewed: "✅ Nuovo file di recupero pronto. Quello vecchio non funziona più: puoi cancellarlo.", renewedFirst: "✅ File di recupero pronto.",
      renewCancelled: "❌ Conferma annullata: il file appena salvato non è valido, cancellalo. Se ne avevi uno, vale ancora.",
      renewFailed: "❌ Il file appena salvato non è stato collegato all'account. Se ne avevi uno, vale ancora. Riprova tra qualche minuto.",
      recOldValid: "⚠️ Il nuovo file funziona, ma quello vecchio è ancora valido. Per disattivarlo crea di nuovo il file più tardi.",
      pwShort: "Una frase di almeno 20 caratteri, oppure almeno 14 con maiuscole, minuscole, numeri o simboli.",
      pwWeak: "❌ Troppo facile da indovinare: evita ripetizioni e sequenze (aaaa, 123456) e usa caratteri diversi.", pwOk: "✅ La password va bene.",
      pwDifferent: "❌ Le due password non sono uguali.",
      sealing: "Preparo il file…", fileBad: "❌ Il file salvato non si rilegge bene. Riprova, scegliendo un altro posto.",
      fileDone: "✅ File di recupero salvato e controllato.", fileKept: (d) => `✅ File di recupero salvato e controllato il ${d}.`,
      termsTitle: "Ultimo passo", sumName: (n) => `Stai per creare l'account ${n}.`,
      termsLink: "Termini di servizio", termsAck: "Ho letto e accetto i termini di servizio e l'informativa privacy, e sono maggiorenne.",
      termsMissing: "❌ Per creare l'account accetta i termini e l'informativa.", makeBtn: "Crea il mio account",
      makingTitle: "Sto creando il tuo account…", makingText: "Ci vuole circa un minuto. Non chiudere l'app.",
      made: "✅ Il tuo account è pronto.",
      makingUnknown: "Non ho ancora la conferma che l'account sia stato creato. Aspetta un minuto e premi di nuovo \"Crea il mio account\": se è già pronto lo apro.",
      err_invite_invalid: "❌ Il codice di invito non è valido. Controllalo, o chiedine uno a ChainIntegrate.",
      err_invite_used: "❌ Questo codice di invito è già stato usato.",
      err_invite_expired: "❌ Il codice di invito è scaduto: chiedine uno nuovo a ChainIntegrate.",
      err_rate_limited: "❌ Troppe richieste in poco tempo: riprova tra un minuto.",
      err_daily_limit: "❌ Per oggi il limite è stato raggiunto: riprova domani, o scrivi a ChainIntegrate.",
      err_unavailable: "❌ Il servizio non è disponibile in questo momento: riprova tra qualche minuto.",
      err_bad_request: "❌ Alcuni dati non vanno bene: controlla il nome, la descrizione e l'immagine.",
      failedRef: (r) => `❌ Qualcosa non è andato a buon fine. Scrivi a ChainIntegrate indicando questo riferimento: ${r || "—"}`,
      err_file: "❌ Il file non si può leggere o salvare. Riprova, o scegli un altro posto.",
      haveFileTitle: "Non hai più il vecchio telefono?", haveFileText: "Con il file di recupero rientri nel tuo account da qui, senza computer.", haveFileBtn: "Ho il file di recupero",
      recTitle: "Recupera il tuo account", recText: "Scrivi la password del file di recupero, poi scegli il file. Il file e la password restano su questo telefono: non li inviamo a nessuno.",
      recPw: "Password del file di recupero", recOpen: "Scegli il file", opening: "Apro il file…",
      recWrongPw: "❌ La password non apre questo file.", recNotFile: "❌ Questo non è un file di recupero ChainIntegrate.",
      recNoAccount: "❌ Questo file non è collegato a nessun account: forse è stato revocato, o l'account è stato eliminato.",
      lostTitle: (n) => (n ? `Account trovato: ${n}` : "Account trovato"),
      lostText: "Questo telefono sta per essere aggiunto. Se hai perso uno di questi dispositivi, spuntalo: non potrà più usare il tuo account.",
      noName: "Senza nome", roleShortAdmin: "amministratore", roleShortAccess: "accesso", lostNone: "Nessun altro dispositivo.",
      recGo: "Recupera l'account", recoveringTitle: "Sto recuperando il tuo account…", recoveringText: "Ci vuole circa mezzo minuto per ogni dispositivo. Non chiudere l'app.",
      recovered: "✅ Account recuperato. Rimetti al sicuro il file di recupero: vale ancora.",
      recoveredPart: "✅ Account recuperato, ma non tutti i dispositivi scelti sono stati tolti. Puoi ripetere il recupero o toglierli dall'estensione sul computer.",
      recState: (d) => `Controllato il ${d}.`, recOld: (d) => `⚠️ Controllato l'ultima volta il ${d}: controlla che il file ci sia ancora e che ricordi la password.`,
      recCheckTitle: "Controlla il file", recChecked: "✅ Il file si apre ed è una chiave del tuo account.", recNotOurs: "❌ Questo file non è di questo account.",
      noticeOne: "Il tuo account è solo su questo telefono. Tieni al sicuro il file di recupero e la sua password: sono l'unico modo per rientrare se lo perdi.",
      noticeOld: "Sono passati 6 mesi: controlla che il file di recupero ci sia ancora e che ricordi la password.",
      noticeGo: "Controlla il file", noticeLater: "Più tardi",
      closeBtn: "Elimina il mio account", closeTitle: "Elimina il tuo account",
      closeText: "Non si può annullare. Prima di continuare:",
      close1: "Se nel tuo account hai qualcosa, per esempio un'auto in CarTrace, passala prima a un altro account: dopo nessuno potrà più farlo.",
      close2: "Tutti i dispositivi e il file di recupero smettono di funzionare. I dati sui nostri server e il profilo vengono cancellati.",
      close3: "Quello che hai registrato nei servizi resta nei loro registri pubblici, dove non si può cancellare.",
      closeLabel: (n) => `Per confermare scrivi il nome del tuo account: ${n}`, closeGo: "Continua",
      goneElsewhere: "L'account che era su questo telefono è stato eliminato.",
      closed: "✅ Account eliminato.", closeFailed: "❌ L'account non è stato eliminato. Riprova tra qualche minuto.",
      pairTitle: "Collega il telefono al tuo account",
      pairStep1: "Sul computer, apri l'estensione <b>ChainIntegrate Account</b>.",
      pairStep2: "In <b>«Aggiungi un telefono»</b> scrivi un nome per il telefono e premi <b>«Mostra il QR»</b>.",
      pairStep3: "Qui premi <b>«Inquadra il QR»</b> e inquadralo.",
      scanBtn: "Inquadra il QR",
      byCodeTitle: "Non riesci a inquadrarlo?",
      byCodeText: "Sul computer, in «Autorizza un altro computer», scrivi questo codice; poi premi «Controlla».",
      checkBtn: "Controlla",
      codeTitle: "Confronta il codice",
      codeText: "Sul computer compare un codice di 4 cifre. Se è uguale a questo, conferma sul computer.",
      waiting: "In attesa della conferma sul computer…",
      codeBack: "Indietro",
      profileBtn: "Vedi il profilo pubblico",
      roleAdmin: "Questo telefono è un amministratore dell'account.",
      roleAccess: "Questo telefono ha l'accesso all'account.",
      accountTile: "Account", copy: "Copia", copied: "Copiato",
      editBtn: "Modifica il profilo", editPhoneBtn: "Cambia il nome di questo telefono", editTitle: "Modifica il profilo",
      ePicLabel: "Immagine", ePicBtn: "Scegli un'altra immagine", ePicKeep: "Tieni quella di adesso",
      editNote: "<b>Il profilo è pubblico</b>: chiunque può vederlo, e le versioni precedenti restano consultabili. Alla conferma ti chiediamo l'impronta due volte.",
      eSave: "Salva il profilo", ePhoneText: "È il nome che vedi nell'elenco dei dispositivi. È pubblico.", ePhoneSave: "Cambia il nome",
      profileUpdated: "✅ Profilo aggiornato.", nameUpdated: (n) => `✅ Questo telefono ora si chiama ${n}.`, nothingNew: "Non hai cambiato nulla.",
      changeCancelled: "Conferma annullata: non è cambiato nulla.", changeFailed: "❌ La modifica non è confermata. Aspetta un minuto e controlla prima di riprovare.",
      profileUnread: "❌ Il profilo non si può leggere adesso: riprova tra qualche minuto.",
      devTitle: "Dispositivi del tuo account", devAdmin: "Se ne hai perso uno o non lo riconosci, revocalo.", devAccess: "Solo un dispositivo amministratore può revocarli.",
      devThis: "questo telefono", devFile: "si gestisce qui sotto", devRevoke: "Revoca", devRevoked: (n) => `✅ ${n} non può più usare il tuo account.`,
      closeCompany: "Questo è l'account di un'azienda: per eliminarlo scrivi a info@chainintegrate.it. ChainIntegrate lo sblocca dopo aver verificato la richiesta con l'azienda.",
      cieTitle: "Identità",
      cieText: "Collega questo account alla tua carta d'identità elettronica. Ti servono la carta, il suo PIN e l'app CieSign. Vale per l'account di una persona, non di un'azienda.",
      cie_reading: "Un momento…",
      cie_none: "Identità non ancora verificata.",
      cie_valid: (d) => `✅ Identità verificata con la carta d'identità elettronica. Vale fino al ${d}.`,
      cie_ended: "La verifica dell'identità non è più valida.",
      cie_unknown: "Lo stato della verifica non si può leggere adesso.",
      cieStart: "Verifica la tua identità", cieAgain: "Verifica di nuovo la tua identità", cieManage: "Gestisci la verifica",
      sitesTitle: "Siti collegati",
      sitesText: "Vedono l'indirizzo del tuo account e possono chiederti conferme. Ogni richiesta la confermi tu, ogni volta.",
      sitesNone: "Nessun sito collegato.", siteRemove: "Scollega",
      siteRemoved: (h) => `Scollegato: ${h}. Se lo riapri, ti chiederà di nuovo di collegarlo.`,
      back: "← Indietro",
      created: "✅ Chiave creata.",
      notYet: "Il telefono non è ancora autorizzato: conferma sul computer, poi riprova.",
      badQr: "❌ Questo QR non è quello dell'estensione ChainIntegrate Account.",
      pairGone: "❌ Il QR è scaduto o è già stato usato: sul computer premi di nuovo «Mostra il QR».",
      joined: "✅ Il telefono è collegato al tuo account.",
      revoked: "Questo telefono non è più autorizzato sul tuo account (è stato revocato). Per usarlo di nuovo, collegalo con il QR.",
      err_cancelled: "Operazione annullata.",
      err_no_lock: "❌ Il telefono non ha un blocco schermo: impostane uno (PIN, sequenza o impronta) nelle impostazioni di Android, poi riprova.",
      err_no_key: "❌ La chiave di questo telefono non c'è più: reinstalla l'app.",
      err_keystore: "❌ Il telefono non ha potuto aprire la chiave. Riprova.",
      err_network: "❌ Nessuna connessione con ChainIntegrate: controlla internet e riprova.",
      err_other: "❌ Qualcosa non ha funzionato. Riprova.",
      err_invalidated: "❌ Android ha disattivato la chiave di questo telefono (per esempio è stato tolto il blocco schermo). Revocala dall'estensione sul computer, poi reinstalla l'app.",
      err_scanner_missing: "Il lettore di QR del telefono si sta scaricando: riprova tra qualche secondo. Intanto puoi usare il codice qui sotto.",
      err_scanner: "❌ Il lettore di QR non è disponibile su questo telefono: usa il codice qui sotto.",
      err_busy: "Un'altra conferma è già aperta.",
      appVersion: (v) => `App ChainIntegrate Account, versione ${v}`,
      privacyLink: "Privacy",
      noticesLink: "Licenze",
      updateText: (v) => `È disponibile la versione ${v} dell'app.`,
      updateBtn: "Aggiorna",
      updateReady: "Il browser scarica l'aggiornamento: aprilo dalla notifica o dai Download e installalo sopra questa app. La chiave del telefono resta. Non disinstallare l'app per aggiornarla.",
    },
    en: {
      loading: "One moment…",
      startTitle: "Welcome",
      startText: "With this app you use your <b>ChainIntegrate account</b> from the phone. How do you want to start?",
      startKey: "First we ask for your fingerprint, face or PIN, to create this phone's key: it stays in the phone and cannot be copied elsewhere.",
      newBtn: "I have an invitation: create my account", haveBtn: "I already have an account",
      step1: "Step 1 of 3", step2: "Step 2 of 3", step3: "Step 3 of 3", next: "Next", cancel: "Cancel",
      newTitle: "Create your account",
      inviteLabel: "Invitation code", nameLabel: "Profile name",
      nameHint: "Lowercase letters, digits and hyphens only, 3 to 32 characters. For example: maria-verdi.",
      nameBad: "❌ Lowercase letters (a-z), digits and hyphens only, 3 to 32 characters, no hyphen at the start or the end.", nameOk: "✅ The name is fine.",
      descLabel: "Description (optional)", picLabel: "Picture (optional)", picBtn: "Choose a picture", picRemove: "Remove",
      phoneLabel: "This phone's name", phoneDefault: (m) => (m ? "Phone " + m : "My phone"),
      publicNote: "<b>The profile is public</b>, the phone's name too: anyone can see it. You can change it, but earlier versions remain viewable.",
      noInvite: "❌ Type the invitation code: it has 12 characters.", noPhone: "❌ Type a name for this phone.",
      fileTitle: "Recovery file",
      fileText: "If you lose the phone, this file brings you back into your account from a new phone. Choose a password, then where to save it: <b>outside this phone</b>, for example on Google Drive or a USB stick.",
      fileWarn: "<b>Only you</b> have the file and the password: ChainIntegrate does not receive them. If you lose the phone and also the file, or its password, <b>nobody can give you the account back</b>.",
      filePw: "The file's password (write it on paper)", filePw2: "Repeat the password", fileSave: "Save the file",
      pwShow: "Show the password", pwHide: "Hide the password",
      recNone: "This phone has no recovery file linked to your account.",
      recLost: "Lost the file or its password? As long as you have this phone you can make a new one.",
      renewBtn: "Create a new recovery file", renewFirst: "Create the recovery file", renewTitle: "New recovery file",
      renewText: "Choose a password and save the new file <b>outside this phone</b>, then confirm with your fingerprint. If you already had a file made on this phone, it <b>stops working</b>.",
      renewingTitle: "Linking the new file…", renewingText: "It takes about a minute. Do not close the app.",
      renewed: "✅ New recovery file ready. The old one no longer works: you can delete it.", renewedFirst: "✅ Recovery file ready.",
      renewCancelled: "❌ Confirmation cancelled: the file just saved is not valid, delete it. If you had one, it is still valid.",
      renewFailed: "❌ The file just saved was not linked to the account. If you had one, it is still valid. Try again in a few minutes.",
      recOldValid: "⚠️ The new file works, but the old one is still valid. To disable it, create the file again later.",
      pwShort: "A sentence of at least 20 characters, or at least 14 with upper and lower case, digits or symbols.",
      pwWeak: "❌ Too easy to guess: avoid repetitions and sequences (aaaa, 123456) and use different characters.", pwOk: "✅ The password is fine.",
      pwDifferent: "❌ The two passwords are not the same.",
      sealing: "Preparing the file…", fileBad: "❌ The saved file does not read back well. Try again, choosing another place.",
      fileDone: "✅ Recovery file saved and checked.", fileKept: (d) => `✅ Recovery file saved and checked on ${d}.`,
      termsTitle: "Last step", sumName: (n) => `You are about to create the account ${n}.`,
      termsLink: "Terms of service", termsAck: "I have read and accept the terms of service and the privacy notice, and I am an adult.",
      termsMissing: "❌ To create the account accept the terms and the privacy notice.", makeBtn: "Create my account",
      makingTitle: "Creating your account…", makingText: "It takes about a minute. Do not close the app.",
      made: "✅ Your account is ready.",
      makingUnknown: "There is no confirmation yet that the account was created. Wait a minute and press \"Create my account\" again: if it is ready, it opens.",
      err_invite_invalid: "❌ The invitation code is not valid. Check it, or ask ChainIntegrate for one.",
      err_invite_used: "❌ This invitation code has already been used.",
      err_invite_expired: "❌ The invitation code has expired: ask ChainIntegrate for a new one.",
      err_rate_limited: "❌ Too many requests in a short time: try again in a minute.",
      err_daily_limit: "❌ Today's limit was reached: try again tomorrow, or write to ChainIntegrate.",
      err_unavailable: "❌ The service is not available right now: try again in a few minutes.",
      err_bad_request: "❌ Some details are not right: check the name, the description and the picture.",
      failedRef: (r) => `❌ Something went wrong. Write to ChainIntegrate with this reference: ${r || "—"}`,
      err_file: "❌ The file cannot be read or saved. Try again, or choose another place.",
      haveFileTitle: "No longer have the old phone?", haveFileText: "With the recovery file you get back into your account from here, without a computer.", haveFileBtn: "I have the recovery file",
      recTitle: "Recover your account", recText: "Type the recovery file's password, then choose the file. The file and the password stay on this phone: we send them to nobody.",
      recPw: "The recovery file's password", recOpen: "Choose the file", opening: "Opening the file…",
      recWrongPw: "❌ The password does not open this file.", recNotFile: "❌ This is not a ChainIntegrate recovery file.",
      recNoAccount: "❌ This file is not linked to any account: perhaps it was revoked, or the account was deleted.",
      lostTitle: (n) => (n ? `Account found: ${n}` : "Account found"),
      lostText: "This phone is about to be added. If you lost one of these devices, tick it: it will no longer be able to use your account.",
      noName: "No name", roleShortAdmin: "administrator", roleShortAccess: "access", lostNone: "No other device.",
      recGo: "Recover the account", recoveringTitle: "Recovering your account…", recoveringText: "It takes about half a minute for each device. Do not close the app.",
      recovered: "✅ Account recovered. Put the recovery file back in a safe place: it is still valid.",
      recoveredPart: "✅ Account recovered, but not every chosen device was removed. You can repeat the recovery, or remove them from the extension on a computer.",
      recState: (d) => `Checked on ${d}.`, recOld: (d) => `⚠️ Last checked on ${d}: make sure the file is still there and you remember the password.`,
      recCheckTitle: "Check the file", recChecked: "✅ The file opens and is a key of your account.", recNotOurs: "❌ This file is not this account's.",
      noticeOne: "Your account is only on this phone. Keep the recovery file and its password safe: they are the only way back in if you lose it.",
      noticeOld: "6 months have passed: make sure the recovery file is still there and you remember the password.",
      noticeGo: "Check the file", noticeLater: "Later",
      closeBtn: "Delete my account", closeTitle: "Delete your account",
      closeText: "This cannot be undone. Before you continue:",
      close1: "If your account holds something, for example a car in CarTrace, pass it to another account first: afterwards nobody can.",
      close2: "Every device and the recovery file stop working. The data on our servers and the profile are deleted.",
      close3: "What you recorded in the services stays in their public registries, where it cannot be deleted.",
      closeLabel: (n) => `To confirm, type your account's name: ${n}`, closeGo: "Continue",
      goneElsewhere: "The account that was on this phone has been deleted.",
      closed: "✅ Account deleted.", closeFailed: "❌ The account was not deleted. Try again in a few minutes.",
      pairTitle: "Link the phone to your account",
      pairStep1: "On the computer, open the <b>ChainIntegrate Account</b> extension.",
      pairStep2: "In <b>«Add a phone»</b> write a name for the phone and press <b>«Show the QR»</b>.",
      pairStep3: "Here press <b>«Scan the QR»</b> and scan it.",
      scanBtn: "Scan the QR",
      byCodeTitle: "Cannot scan it?",
      byCodeText: "On the computer, in «Authorize another computer», type this code; then press «Check».",
      checkBtn: "Check",
      codeTitle: "Compare the code",
      codeText: "A 4-digit code appears on the computer. If it is the same as this one, confirm on the computer.",
      waiting: "Waiting for the confirmation on the computer…",
      codeBack: "Back",
      profileBtn: "See the public profile",
      roleAdmin: "This phone is an administrator of the account.",
      roleAccess: "This phone has access to the account.",
      accountTile: "Account", copy: "Copy", copied: "Copied",
      editBtn: "Edit the profile", editPhoneBtn: "Change this phone's name", editTitle: "Edit the profile",
      ePicLabel: "Picture", ePicBtn: "Choose another picture", ePicKeep: "Keep the current one",
      editNote: "<b>The profile is public</b>: anyone can see it, and earlier versions remain viewable. When you confirm we ask for your fingerprint twice.",
      eSave: "Save the profile", ePhoneText: "It is the name you see in the list of devices. It is public.", ePhoneSave: "Change the name",
      profileUpdated: "✅ Profile updated.", nameUpdated: (n) => `✅ This phone is now called ${n}.`, nothingNew: "You changed nothing.",
      changeCancelled: "Confirmation cancelled: nothing changed.", changeFailed: "❌ The change is not confirmed. Wait a minute and check before trying again.",
      profileUnread: "❌ The profile cannot be read now: try again in a few minutes.",
      devTitle: "Your account's devices", devAdmin: "If you lost one, or do not recognize it, revoke it.", devAccess: "Only an administrator device can revoke them.",
      devThis: "this phone", devFile: "managed below", devRevoke: "Revoke", devRevoked: (n) => `✅ ${n} can no longer use your account.`,
      closeCompany: "This is a company's account: to delete it write to info@chainintegrate.it. ChainIntegrate allows it after checking the request with the company.",
      cieTitle: "Identity",
      cieText: "Link this account to your Italian electronic identity card. You need the card, its PIN and the CieSign app. It is for a person's account, not a company's.",
      cie_reading: "One moment…",
      cie_none: "Identity not verified yet.",
      cie_valid: (d) => `✅ Identity verified with the electronic identity card. Valid until ${d}.`,
      cie_ended: "The identity verification is no longer valid.",
      cie_unknown: "The verification's state cannot be read now.",
      cieStart: "Verify your identity", cieAgain: "Verify your identity again", cieManage: "Manage the verification",
      sitesTitle: "Connected sites",
      sitesText: "They see your account's address and may ask you for confirmations. You confirm every request yourself, each time.",
      sitesNone: "No site connected.", siteRemove: "Disconnect",
      siteRemoved: (h) => `Disconnected: ${h}. If you open it again, it will ask to connect again.`,
      back: "← Back",
      created: "✅ Key created.",
      notYet: "The phone is not authorized yet: confirm on the computer, then try again.",
      badQr: "❌ This QR is not the ChainIntegrate Account extension's.",
      pairGone: "❌ The QR has expired or was already used: on the computer press «Show the QR» again.",
      joined: "✅ The phone is linked to your account.",
      revoked: "This phone is no longer authorized on your account (it was revoked). To use it again, link it with the QR.",
      err_cancelled: "Cancelled.",
      err_no_lock: "❌ The phone has no screen lock: set one (PIN, pattern or fingerprint) in Android's settings, then try again.",
      err_no_key: "❌ This phone's key is gone: reinstall the app.",
      err_keystore: "❌ The phone could not open the key. Try again.",
      err_network: "❌ No connection with ChainIntegrate: check the internet and try again.",
      err_other: "❌ Something did not work. Try again.",
      err_invalidated: "❌ Android disabled this phone's key (for example the screen lock was removed). Revoke it from the extension on the computer, then reinstall the app.",
      err_scanner_missing: "The phone's QR reader is being downloaded: try again in a few seconds. Meanwhile you can use the code below.",
      err_scanner: "❌ The QR reader is not available on this phone: use the code below.",
      err_busy: "Another confirmation is already open.",
      appVersion: (v) => `ChainIntegrate Account app, version ${v}`,
      privacyLink: "Privacy",
      noticesLink: "Licenses",
      updateText: (v) => `Version ${v} of the app is available.`,
      updateBtn: "Update",
      updateReady: "The browser downloads the update: open it from the notification or Downloads and install it over this app. The phone's key stays. Do not uninstall the app to update it.",
    },
  };
  let LANG = /^it\b/i.test(navigator.language || "") ? "it" : "en";
  const t = (k, v) => { const x = I18N[LANG][k] || I18N.it[k] || k; return typeof x === "function" ? x(v) : x; };
  // An eye inside every password box (as the site's and the extension's, web/lib/ui.js): shows or hides what is typed.
  const eyes = [...document.querySelectorAll('input[type="password"]')].map((input) => {
    const box = document.createElement("span"), b = document.createElement("button");
    box.className = "pwbox"; b.type = "button"; b.className = "eye"; b.input = input;
    input.replaceWith(box); box.append(input, b);
    b.addEventListener("click", () => { input.type = input.type === "password" ? "text" : "password"; eyeLabel(b); input.focus(); });
    return b;
  });
  // The fixed drawing below, struck through while the password can be read.
  const EYE = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>';
  function eyeLabel(b) {
    const readable = b.input.type === "text";
    b.innerHTML = EYE + (readable ? '<path d="M3 3l18 18"/>' : "") + "</svg>";
    b.setAttribute("aria-label", t(readable ? "pwHide" : "pwShow")); b.setAttribute("aria-pressed", String(readable));
  }

  function applyI18n() {
    document.documentElement.lang = LANG;
    for (const el of document.querySelectorAll("[data-i18n]")) el.textContent = t(el.dataset.i18n);
    for (const el of document.querySelectorAll("[data-i18n-html]")) el.innerHTML = t(el.dataset.i18nHtml);
    $("langToggle").textContent = LANG === "it" ? "EN" : "IT";
    for (const b of eyes) eyeLabel(b);
    if (typeof draft !== "undefined") { nameHint(); pwHint(); if (!$("sTerms").hidden) renderTerms(); if (!$("sClose").hidden) $("closeLabel").textContent = t("closeLabel", closeWord()); }
    if (version) $("appVersion").textContent = t("appVersion", version);
    if (latest) $("updateText").textContent = t("updateText", latest.version);
    if (typeof state !== "undefined" && state.account && !$("sMain").hidden) renderTiles();
    if (typeof state !== "undefined" && state.card && !$("sAccount").hidden) { UPCard.render($("accCard"), state.card, cardLabels()); renderCie(); renderSites(); renderRecovery(); renderDevices(); }
    if (typeof state !== "undefined" && !$("sEdit").hidden) editHint();
  }
  const say = (text, cls = "") => { $("msg").textContent = text || ""; $("msg").className = "msg " + cls; };
  const explain = (e) => (e && e.code && I18N[LANG]["err_" + e.code] ? t("err_" + e.code) : t("err_other"));
  const grouped = (a) => a.slice(2).match(/.{4}/g).join(" ");
  function show(id) { for (const s of document.querySelectorAll("main > section")) s.hidden = s.id !== id; }

  let state = { address: null, account: null, recovery: null, keys: null, devices: null }, version = null, latest = null;
  let pollTimer = null;
  const stopPoll = () => { if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; } };

  // ---- the phone's key: made by the native code, after the fingerprint, face or PIN, when the owner chose how to start
  async function ensureKey() {
    if (!state.address) state.address = ethers.getAddress(await App.call("create", { lang: LANG }));
  }
  function startWith(btn, then) {
    $(btn).addEventListener("click", async () => {
      $("newBtn").disabled = $("createBtn").disabled = true; say("");
      try { await ensureKey(); then(); } catch (e) { say(explain(e), e.code === "cancelled" ? "" : "err"); }
      finally { $("newBtn").disabled = $("createBtn").disabled = false; }
    });
  }
  startWith("createBtn", () => showPair());
  startWith("newBtn", () => showNew());

  // The screens' "Back", and Android's back button (MainActivity: true when the page had a screen to go back to).
  const BACK = { sNew: "sStart", sFile: "sNew", sTerms: "sFile", sPair: "sStart", sCode: "sPair", sRecover: "sPair", sLost: "sRecover", sAccount: "sMain", sClose: "sAccount", sRenew: "sAccount", sEdit: "sAccount" };
  function goBack() {
    if (!$("writing").hidden) return true;
    const now = document.querySelector("main > section:not([hidden])"), to = now && BACK[now.id];
    if (!to) return false;
    if (now.id === "sCode") stopPoll();
    forgetSecrets(); say(""); show(to); scrollTo(0, 0);
    return true;
  }
  window.appBack = goBack;
  for (const b of document.querySelectorAll("[data-back]")) b.addEventListener("click", goBack);
  $("closeBack").addEventListener("click", goBack);
  // The window over the screen while the service writes.
  function writing(kind) {
    $("writing").hidden = !kind;
    if (kind) { $("writingTitle").textContent = t(kind + "Title"); $("writingText").textContent = t(kind + "Text"); }
  }
  // Passwords and an opened recovery key, forgotten when their screen is left.
  let opened = null; // the recovery being done: { raw, address, up, keys, devices }
  function forgetSecrets() {
    for (const b of eyes) { b.input.value = ""; b.input.type = "password"; eyeLabel(b); }
    if (opened) { UPKeystore.wipe(opened.raw); opened = null; }
    pwHint();
  }
  const day = (d) => new Date(d).toLocaleDateString(LANG === "it" ? "it-IT" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
  const shown = (key, v) => Object.assign(new Error(t(key, v)), { shown: true });
  // The service's answer, or an error already in words.
  async function service(path, body) {
    const r = await App.post(path, body);
    if (r.status === 200 && r.body) return r.body;
    const code = r.body && r.body.error;
    if (code === "failed") throw Object.assign(shown("failedRef", String(r.body.tx || "").slice(0, 18)), { service: code });
    throw Object.assign(shown(I18N.it["err_" + code] ? "err_" + code : "err_unavailable"), { service: code || String(r.status) });
  }
  const words = (e) => (e && e.shown ? e.message : explain(e));

  // ---- a new account: the invitation and the profile, the recovery file, the terms; kept in the app's store (never a
  // password or a key) so that a phone that closes the app meanwhile goes on from there.
  let draft = { invite: "", name: "", desc: "", phone: "", recovery: null }, picture = null, model = "";
  const keepDraft = () => App.store.set("draft", draft);
  const cleanCode = (v) => String(v || "").toUpperCase().replace(/[^0-9A-Z]/g, "");
  function nameHint(field = "nName", hint = "nameHint") {
    const v = $(field).value.trim(), ok = UPRequest.NAME_RE.test(v);
    $(hint).textContent = t(!v ? "nameHint" : ok ? "nameOk" : "nameBad"); $(hint).className = "hint " + (!v ? "" : ok ? "ok" : "err");
  }
  const editHint = () => nameHint("eName", "eNameHint");
  function pwHint() {
    for (const [field, hint] of [["fPw", "pwHint"], ["wPw", "renewHint"]]) {
      const v = $(field).value, p = v ? UPKeystore.passwordProblem(v) : "short";
      $(hint).textContent = t(!p ? "pwOk" : p === "weak" ? "pwWeak" : "pwShort"); $(hint).className = "hint " + (!p ? "ok" : p === "weak" ? "err" : "");
    }
  }
  function showPicture() { $("nPic").hidden = $("picRemove").hidden = !picture; if (picture) $("nPic").src = picture.dataUrl; else $("nPic").removeAttribute("src"); }
  function showNew() {
    stopPoll();
    $("nInvite").value = draft.invite; $("nName").value = draft.name; $("nDesc").value = draft.desc; $("nPhone").value = draft.phone || t("phoneDefault", model);
    nameHint(); showPicture(); show("sNew"); scrollTo(0, 0);
  }
  $("nName").addEventListener("input", () => nameHint());
  $("fPw").addEventListener("input", pwHint);
  $("wPw").addEventListener("input", pwHint);
  async function pickPicture(then) {
    try {
      const p = await App.call("pickImage");
      const ok = p && /^data:image\/(png|jpeg);base64,/.test(p.dataUrl);
      if (!ok) throw Object.assign(new Error("file"), { code: "file" });
      say(""); then({ dataUrl: p.dataUrl, w: p.w, h: p.h });
    } catch (e) { if (e.code !== "cancelled") say(explain(e), "err"); }
  }
  $("picBtn").addEventListener("click", () => pickPicture((p) => { picture = p; showPicture(); }));
  $("picRemove").addEventListener("click", () => { picture = null; showPicture(); });
  $("newNext").addEventListener("click", async () => {
    const invite = $("nInvite").value.trim(), name = $("nName").value.trim(), phone = UPRequest.oneLine($("nPhone").value, 64);
    if (cleanCode(invite).length !== 12) { say(t("noInvite"), "err"); return; }
    if (!UPRequest.NAME_RE.test(name)) { say(t("nameBad"), "err"); return; }
    if (!phone) { say(t("noPhone"), "err"); return; }
    draft = { ...draft, invite, name, desc: $("nDesc").value.trim(), phone };
    await keepDraft(); say("");
    if (draft.recovery) showTerms(); else { pwHint(); show("sFile"); scrollTo(0, 0); }
  });

  // The recovery key: made here, encrypted with the password, saved where the owner chooses, read back from there and
  // opened again; only then its address (public) is kept, and the key wiped.
  // `then(recovery, key)` goes on with the file saved: the key is wiped when it ends.
  async function saveRecovery({ button, pw, again, name, account }, then) {
    const password = $(pw).value, bad = UPKeystore.passwordProblem(password);
    if (bad) { say(t(bad === "weak" ? "pwWeak" : "pwShort"), "err"); return; }
    if (password !== $(again).value) { say(t("pwDifferent"), "err"); return; }
    $(button).disabled = true; say(t("sealing"), "dim");
    const gen = UPKeystore.generate();
    try {
      const record = await UPKeystore.sealWithPassword(gen.privateKey, password), now = new Date().toISOString();
      const json = JSON.stringify(UPKeystore.backupFile(record, { name, account, purpose: "recovery" }), null, 1);
      // Day and time in the name: a new file is not taken for the old one.
      const at = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16).replace("T", "-ore-").replace(":", "-");
      const back = await App.call("saveFile", { name: `ChainIntegrate-recupero-${name || "account"}-${at}.json`.replace(/[^\w.-]/g, "-"), text: json });
      try {
        if (back !== json) throw new Error("read back");
        UPKeystore.wipe(await UPKeystore.open(UPKeystore.readBackupInfo(JSON.parse(back)).record, { password }));
      } catch (e) { throw shown("fileBad"); }
      await then({ address: gen.address, created: now, checkedAt: now }, gen.privateKey);
    } catch (e) { say(words(e), e.code === "cancelled" ? "" : "err"); }
    finally { UPKeystore.wipe(gen.privateKey); $(button).disabled = false; }
  }
  $("fileSave").addEventListener("click", () => saveRecovery({ button: "fileSave", pw: "fPw", again: "fPw2", name: draft.name }, async (recovery) => {
    draft.recovery = recovery; await keepDraft();
    forgetSecrets(); showTerms(); say(t("fileDone"), "ok");
  }));
  function renderTerms() { $("sumName").textContent = t("sumName", draft.name); $("sumFile").textContent = draft.recovery ? t("fileKept", day(draft.recovery.checkedAt)) : ""; }
  function showTerms() { renderTerms(); show("sTerms"); scrollTo(0, 0); }
  $("termsLink").addEventListener("click", () => App.call("openUrl", { url: SERVICE + "/termini.html?lang=" + LANG }));
  $("termsPrivacy").addEventListener("click", () => App.call("openUrl", { url: SERVICE + "/privacy.html?lang=" + LANG }));

  $("makeBtn").addEventListener("click", async () => {
    if (!$("termsAck").checked) { say(t("termsMissing"), "err"); return; }
    if (!draft.recovery) { pwHint(); show("sFile"); return; }
    $("makeBtn").disabled = true; say("");
    try {
      // Asked before without an answer: the account may be there already.
      if (await App.store.get("creating")) { const a = await lookup(); if (a) { await createdAccount(a); return; } }
      let h = null;
      try { h = await App.call("health"); } catch (e) { h = null; }
      if (!h || !UPRequest.NETWORKS.includes(h.network)) throw Object.assign(new Error("network"), { code: "network" });
      const { request, errors } = UPRequest.create({ network: h.network,
        profile: { name: draft.name, description: draft.desc, tags: [], links: [] }, images: { avatar: picture, cover: null },
        controllers: [{ address: state.address, name: draft.phone, role: "admin" }, { address: draft.recovery.address, name: t("fileTitle"), role: "admin" }], terms: UPRequest.TERMS });
      if (errors.length) throw shown("err_bad_request");
      const message = UPRequest.signingMessage(request);
      const signature = await App.call("signCreate", { hash: message.split("\n")[1], name: draft.name, lang: LANG });
      if (ethers.verifyMessage(message, signature) !== state.address) throw Object.assign(new Error("keystore"), { code: "keystore" });
      await App.store.set("creating", { at: Date.now() });
      writing("making");
      let made = null;
      try { const b = await service("/api/create", { invite: draft.invite, request, signature }); made = { up: ethers.getAddress(b.up), network: b.network }; }
      catch (e) {
        // A refusal is final; anything else (no answer, a doubt) is settled by looking for the account.
        if (e.service && !["failed", "unavailable", "internal"].includes(e.service) && !/^5/.test(e.service)) { await App.store.set("creating", null); throw e; }
        for (let i = 0; i < 6 && !made; i++) { try { made = await lookup(); } catch (x) { /* ask again */ } if (!made) await new Promise((r) => setTimeout(r, LOOK_MS)); }
        if (!made) throw e.service === "failed" ? e : e.service ? e : shown("makingUnknown");
      }
      await createdAccount(made);
    } catch (e) {
      say(words(e), e.code === "cancelled" ? "" : "err");
      if (/^invite_/.test(e.service || "")) { showNew(); $("nInvite").focus(); }
    } finally { writing(null); $("makeBtn").disabled = false; }
  });
  $("termsAck").addEventListener("change", () => say(""));
  const LOOK_MS = 8000; // the service's lookups are limited to 10 a minute
  async function createdAccount(a) {
    await App.store.set("recovery", draft.recovery); state.recovery = draft.recovery;
    await App.store.set("draft", null); await App.store.set("creating", null);
    draft = { invite: "", name: "", desc: "", phone: "", recovery: null }; picture = null;
    writing(null);
    await joined(a); say(t("made"), "ok");
  }

  // ---- the account back on a new phone: the recovery file's key authorizes this phone's own key as an administrator,
  // removes the lost devices the owner ticks, then is wiped (as the extension does with the recovery stick).
  async function openRecovery(pwField) {
    const text = await App.call("openFile");
    say(t("opening"), "dim");
    let info;
    try { info = UPKeystore.readBackupInfo(JSON.parse(text)); } catch (e) { throw shown("recNotFile"); }
    if (info.purpose !== "recovery") throw shown("recNotFile");
    let raw;
    try { raw = await UPKeystore.open(info.record, { password: $(pwField).value }); } catch (e) { throw shown(e.code === "WRONG_SECRET" ? "recWrongPw" : "recNotFile"); }
    return { raw, address: ethers.getAddress(info.record.address), created: info.created };
  }
  $("recBtn").addEventListener("click", () => { say(""); stopPoll(); $("rPhone").value = draft.phone || t("phoneDefault", model); show("sRecover"); scrollTo(0, 0); });
  $("recOpen").addEventListener("click", async () => {
    if (!UPRequest.oneLine($("rPhone").value, 64)) { say(t("noPhone"), "err"); return; }
    $("recOpen").disabled = true; say("");
    try {
      const file = await openRecovery("rPw");
      try {
        const l = await App.post("/api/lookup", { address: file.address });
        if (l.status === 404) throw shown("recNoAccount");
        if (l.status !== 200 || !l.body || !ethers.isAddress(l.body.up)) throw Object.assign(new Error("network"), { code: "network" });
        const up = ethers.getAddress(l.body.up), p = await service("/api/profile/read", { account: up, signer: file.address });
        if (!Array.isArray(p.keys) || !Array.isArray(p.devices)) throw shown("err_unavailable");
        forgetSecrets();
        opened = { ...file, up, network: l.body.network, devices: p.devices };
        $("lostTitle").textContent = t("lostTitle", p.name || "");
        const list = $("lostList"); list.textContent = "";
        const others = p.devices.filter((d) => d.address !== file.address && d.address !== state.address);
        for (const d of others) {
          const row = Object.assign(document.createElement("label"), { className: "check" }), c = Object.assign(document.createElement("input"), { type: "checkbox", value: d.address });
          row.append(c, Object.assign(document.createElement("span"), { textContent: `${d.name || t("noName")} (${t(d.role === "admin" ? "roleShortAdmin" : "roleShortAccess")})` }));
          list.appendChild(row);
        }
        if (!others.length) list.appendChild(Object.assign(document.createElement("p"), { className: "dim", textContent: t("lostNone") }));
        say(""); show("sLost"); scrollTo(0, 0);
      } catch (e) { if (!opened) UPKeystore.wipe(file.raw); throw e; }
    } catch (e) { say(words(e), e.code === "cancelled" ? "" : "err"); }
    finally { $("recOpen").disabled = false; }
  });
  $("recCancel").addEventListener("click", goBack);
  // One operation signed by the recovery key, through the service's relay: `build(keys, chainId)` its payload.
  async function recoveryRelay(rec, build) {
    const p = await service("/api/profile/read", { account: rec.up, signer: rec.address });
    if (!Array.isArray(p.keys)) throw shown("err_unavailable");
    const n = await service("/api/relay/nonce", { account: rec.up, signer: rec.address });
    const payload = build(p.keys, Number(n.chainId));
    if (!payload) return;
    const base = Number.isInteger(n.time) && n.time > 0 ? n.time : Math.floor(Date.now() / 1000), validity = UPRelay.validity(0, base + 600);
    const digest = UPRelay.digest({ chainId: n.chainId, keyManager: n.keyManager, nonce: BigInt(n.nonce), validity, payload });
    const signature = new ethers.SigningKey(ethers.hexlify(rec.raw)).sign(digest).serialized;
    await service("/api/relay", { account: rec.up, nonce: n.nonce, validity: validity.toString(), payload, signature });
  }
  $("recGo").addEventListener("click", async () => {
    const rec = opened;
    if (!rec) { show("sRecover"); return; }
    const lost = [...$("lostList").querySelectorAll("input:checked")].map((c) => c.value), me = state.address, name = UPRequest.oneLine($("rPhone").value, 64);
    $("recGo").disabled = true; say(""); writing("recovering");
    try {
      await recoveryRelay(rec, (keys, chainId) => (keys.includes(me) ? null : UPRelay.addDevice({ length: keys.length, address: me, role: "admin", name, chainId })));
      let all = true;
      for (const address of lost) {
        try { await recoveryRelay(rec, (keys) => (keys.includes(address) ? UPRelay.removeDevice({ list: keys, address }) : null)); } catch (e) { all = false; }
      }
      const now = new Date().toISOString();
      state.recovery = { address: rec.address, created: rec.created || now, checkedAt: now }; await App.store.set("recovery", state.recovery);
      const account = { up: rec.up, network: rec.network };
      forgetSecrets(); writing(null);
      await joined(account); say(t(all ? "recovered" : "recoveredPart"), all ? "ok" : "err");
    } catch (e) { say(words(e), "err"); }
    finally { writing(null); $("recGo").disabled = false; }
  });

  // The recovery file on the account's page: when it was last checked, and the check (the file opened again).
  const OLD_MS = 182 * 86400000;
  function renderRecovery() {
    const r = state.recovery, mine = !!r && state.role === "admin" && Array.isArray(state.keys) && state.keys.includes(r.address);
    $("recBox").hidden = state.role !== "admin";
    // A company's account is not deleted from a device (the service refuses it): who to write to.
    $("closeBtn").hidden = state.role !== "admin" || state.company; $("closeCompany").hidden = state.role !== "admin" || !state.company;
    $("recCheckBox").hidden = $("recLost").hidden = !mine; $("renewBtn").textContent = t(mine ? "renewBtn" : "renewFirst");
    if (!mine) { $("recState").textContent = t("recNone"); return; }
    if (r.old && r.old.some((a) => state.keys.includes(a))) { $("recState").textContent = t("recOldValid"); return; }
    const old = Date.now() - Date.parse(r.checkedAt) > OLD_MS;
    $("recState").textContent = t(old ? "recOld" : "recState", day(r.checkedAt));
  }
  async function renderNotice() {
    const r = state.recovery, mine = !!r && Array.isArray(state.keys) && state.keys.includes(r.address), later = await App.store.get("noticeLater");
    const old = mine && Date.now() - Date.parse(r.checkedAt) > OLD_MS;
    const alone = mine && Array.isArray(state.devices) && state.devices.filter((d) => d.address !== r.address).length === 1;
    $("notice").hidden = !(old || alone) || (!!later && Date.now() < later);
    $("noticeText").textContent = t(old ? "noticeOld" : "noticeOne");
  }
  $("noticeLater").addEventListener("click", async () => { await App.store.set("noticeLater", Date.now() + 30 * 86400000); $("notice").hidden = true; });
  $("noticeGo").addEventListener("click", () => { showAccount(); $("recCheckBox").open = true; $("recBox").scrollIntoView({ block: "center" }); });
  $("recCheck").addEventListener("click", async () => {
    $("recCheck").disabled = true; say("");
    try {
      const file = await openRecovery("cPw"); UPKeystore.wipe(file.raw);
      if (file.address !== state.recovery.address) throw shown("recNotOurs");
      state.recovery = { ...state.recovery, checkedAt: new Date().toISOString() }; await App.store.set("recovery", state.recovery);
      forgetSecrets(); $("recCheckBox").open = false; renderRecovery(); renderNotice(); say(t("recChecked"), "ok");
    } catch (e) { say(words(e), e.code === "cancelled" ? "" : "err"); }
    finally { $("recCheck").disabled = false; }
  });

  // A new recovery file, when the first is lost (or there is none): saved and read back as at the creation, its key
  // authorized by this phone (the signing window, "addRecovery"), then that key itself removes the lost file's one: a
  // single fingerprint. Until the new key is on the account the old file is the valid one, and it stays noted.
  $("renewBtn").addEventListener("click", () => { say(""); forgetSecrets(); show("sRenew"); scrollTo(0, 0); });
  $("renewSave").addEventListener("click", () => saveRecovery({ button: "renewSave", pw: "wPw", again: "wPw2", name: state.profileName, account: { address: state.account.up, network: state.account.network || "lukso" } }, async (recovery, raw) => {
    const network = state.account.network || "lukso", up = state.account.up;
    const r = await App.call("addRecovery", { account: up, address: recovery.address, chainId: network === "lukso-testnet" ? 4201 : 42, network, lang: LANG });
    writing("renewing");
    try {
      const keysNow = async () => (await service("/api/profile/read", { account: up, signer: state.address })).keys.map((k) => ethers.getAddress(k));
      // An answer lost on the way: the account says whether the key is there.
      let keys = await keysNow();
      for (let i = 0; i < 3 && r && r.error && r.error.code !== 4001 && !keys.includes(recovery.address); i++) { await new Promise((x) => setTimeout(x, LOOK_MS)); keys = await keysNow(); }
      if (!keys.includes(recovery.address)) throw shown(r && r.error && r.error.code === 4001 ? "renewCancelled" : "renewFailed");
      const before = state.recovery ? [state.recovery.address, ...(state.recovery.old || [])] : [];
      state.recovery = { ...recovery, old: before.filter((a) => keys.includes(a)) };
      await App.store.set("recovery", state.recovery);
      const left = [];
      for (const address of state.recovery.old) {
        try { await recoveryRelay({ up, address: recovery.address, raw }, (list) => (list.includes(address) ? UPRelay.removeDevice({ list, address }) : null)); } catch (e) { left.push(address); }
      }
      state.recovery = { ...recovery, old: left }; await App.store.set("recovery", state.recovery);
      state.keys = [...keys.filter((k) => !before.includes(k)), ...left];
      forgetSecrets(); show("sAccount"); renderRecovery(); say(t(left.length ? "recOldValid" : before.length ? "renewed" : "renewedFirst"), left.length ? "err" : "ok");
    } finally { writing(null); }
  }));

  // ---- the account deleted: its name typed, then confirmed with the fingerprint in the signing window
  // (SignerActivity: signer.html), which has the service close it on the network and delete what it keeps.
  const closeWord = () => state.profileName || state.account.up.slice(0, 6);
  $("closeBtn").addEventListener("click", () => {
    say(""); $("closeName").value = ""; $("closeGo").disabled = true; $("closeLabel").textContent = t("closeLabel", closeWord()); show("sClose"); scrollTo(0, 0);
  });
  $("closeName").addEventListener("input", () => { $("closeGo").disabled = $("closeName").value.trim().toLowerCase() !== closeWord().toLowerCase(); });
  $("closeGo").addEventListener("click", async () => {
    $("closeGo").disabled = true; say("");
    try {
      const network = state.account.network || "lukso";
      const r = await App.call("closeAccount", { account: state.account.up, chainId: network === "lukso-testnet" ? 4201 : 42, network, lang: LANG });
      if (r && r.error) { if (r.error.code === 4001) { say(t("err_cancelled")); return; } if (!(await accountGone())) { say(t("closeFailed"), "err"); return; } }
      await forgetAccount(); say(t("closed"), "ok");
    } catch (e) { say(explain(e), e.code === "cancelled" ? "" : "err"); }
    finally { $("closeGo").disabled = $("closeName").value.trim().toLowerCase() !== (state.account ? closeWord() : "").toLowerCase(); }
  });
  // No answer from the deletion: whether the service still knows the account.
  async function accountGone() { try { return !(await lookup()); } catch (e) { return false; } }
  // The phone forgets the account; its key stays, for a new one.
  async function forgetAccount() {
    for (const k of ["account", "pending", "projects", "card", "sites", "recovery", "noticeLater", "creating", "profileEdit"]) await App.store.set(k, null);
    Object.assign(state, { account: null, profileName: "", profileDesc: "", projects: null, role: null, keys: null, devices: null, recovery: null, card: null, company: false });
    cie = null; show("sStart"); scrollTo(0, 0);
  }

  // ---- joining an account: the QR, the phone's answer signed with its key, the code to compare
  function showPair() { stopPoll(); $("phoneCode").textContent = grouped(state.address); show("sPair"); }
  $("scanBtn").addEventListener("click", async () => {
    say("");
    let text;
    try { text = await App.call("scan"); } catch (e) { if (e.code !== "cancelled") say(explain(e), "err"); return; }
    const p = UPPair.parse(text);
    if (!p || p.origin !== SERVICE) { say(t("badQr"), "err"); return; }
    $("scanBtn").disabled = true;
    try {
      const address = state.address;
      // Built and signed by the native code, after the prompt that names the account; checked here too.
      const signature = await App.call("signPair", { id: p.id, account: p.account, lang: LANG });
      if (ethers.verifyMessage(UPPair.answerMessage(p.id, address), signature) !== address) throw Object.assign(new Error("keystore"), { code: "keystore" });
      const r = await App.post("/api/pair", { op: "answer", id: p.id, address, signature });
      if (r.status === 404 || r.status === 409) { say(t("pairGone"), "err"); return; }
      if (r.status !== 200 || !r.body || r.body.account !== p.account) { say(t("err_other"), "err"); return; }
      await App.store.set("pending", { account: p.account, until: Date.now() + 15 * 60000 });
      $("pin").textContent = UPPair.code(p.id, address);
      show("sCode"); say("");
      poll();
    } catch (e) { say(explain(e), e.code === "cancelled" ? "" : "err"); }
    finally { $("scanBtn").disabled = false; }
  });
  $("codeBack").addEventListener("click", goBack);

  // The service finds the account from the phone's key once the computer authorized it.
  async function lookup() {
    const r = await App.post("/api/lookup", { address: state.address });
    if (r.status === 200 && r.body && ethers.isAddress(r.body.up)) return { up: ethers.getAddress(r.body.up), network: r.body.network };
    if (r.status === 404) return null;
    throw Object.assign(new Error("network"), { code: "network" });
  }
  async function joined(account) {
    stopPoll();
    state.account = account;
    await App.store.set("account", account); await App.store.set("pending", null);
    say(t("joined"), "ok"); await showMain();
  }
  async function poll() {
    stopPoll();
    const pending = await App.store.get("pending");
    if (!pending || Date.now() > pending.until) { showPair(); say(t("notYet")); return; }
    try { const a = await lookup(); if (a) return joined(a); } catch (e) { /* try again */ }
    pollTimer = setTimeout(poll, 3000);
  }
  $("checkBtn").addEventListener("click", async () => {
    say("");
    try { const a = await lookup(); if (a) await joined(a); else say(t("notYet")); } catch (e) { say(explain(e), "err"); }
  });

  // ---- the home: an icon per project of the catalog (its site opens in the app, SiteActivity), and the account.
  // A project's icon is its logo from its own repository (projects/), else its initial on a colour of its own.
  const ICONS = { traceability: "projects/traceability.png", "supplier-trust": "projects/supplier-trust.png", "gas-cylinders": "projects/gas-cylinders.svg", cartrace: "projects/cartrace.svg", birra20venti: "projects/birra20venti.png" };
  // The page a project's icon opens, when it is not the site's root: CarTrace's app for private owners (its root is the
  // operator's page, ChainIntegrate's only).
  const START = { cartrace: "/app/" };
  const COLORS = ["#0b5cad", "#1b7a3d", "#a4501b", "#6b3fa0", "#0e7f8c", "#b3261e"];
  function tile(label, sub, icon, initialColor, onClick) {
    const b = Object.assign(document.createElement("button"), { type: "button", className: "tile" });
    if (icon) b.appendChild(Object.assign(document.createElement("img"), { src: icon, alt: "" }));
    else { const d = Object.assign(document.createElement("div"), { className: "initial", textContent: label.slice(0, 1).toUpperCase() }); d.style.background = initialColor; b.appendChild(d); }
    b.appendChild(Object.assign(document.createElement("span"), { textContent: label }));
    if (sub) b.appendChild(Object.assign(document.createElement("small"), { textContent: sub }));
    b.addEventListener("click", onClick);
    return b;
  }
  const openSite = (p, page, name) => App.call("openSite", { project: p.id, name: name || p.name, url: "https://" + p.sites[0] + page,
    origins: UPCatalog.PROJECTS.flatMap((x) => x.sites.map((h) => "https://" + h)) });
  function renderTiles() {
    const box = $("tiles"); box.innerHTML = "";
    // The projects ChainIntegrate assigned to the account (the service's answer, kept for the engine); all when none.
    // One that is a function of the account (`place`) is on the account's page instead.
    UPCatalog.PROJECTS.filter((p) => UPCatalog.mayUse(p, state.projects) && p.place !== "account").forEach((p, i) => {
      box.appendChild(tile(p.name, "", ICONS[p.id] || null, COLORS[i % COLORS.length], () => openSite(p, START[p.id] || "/")));
    });
    box.appendChild(tile(t("accountTile"), "", "icon.png", null, () => showAccount()));
  }
  async function showMain() {
    $("homeName").textContent = state.profileName || "";
    renderTiles(); show("sMain");
    loadCard();
    await readProfile();
  }
  // The account's card (shared/card.js): its picture, @name#abcd and the address to copy; the last one kept at once,
  // read again through the service (the picture checked with its hash); without it, "#abcd" and the address.
  const cardLabels = () => ({ copy: t("copy"), copied: t("copied"), account: t("accountTile") });
  async function showAccount() {
    renderIdentity(); show("sAccount"); renderSites(); readCie(); renderRecovery(); renderDevices();
    await loadCard();
  }
  function renderIdentity() {
    $("accName").textContent = state.profileName || ""; $("accRole").textContent = state.role ? t(state.role === "admin" ? "roleAdmin" : "roleAccess") : "";
    $("editBtn").hidden = !state.role; $("editBtn").textContent = t(state.role === "admin" ? "editBtn" : "editPhoneBtn");
  }
  // The card drawn where it is seen: the account's page, and its picture on the home.
  function drawCard() {
    const c = state.card, pic = c && UPCard.isPicture(c.data) ? c.data : null;
    if (c && !$("sAccount").hidden) UPCard.render($("accCard"), c, cardLabels());
    $("homePic").hidden = !pic; if (pic) $("homePic").src = pic; else $("homePic").removeAttribute("src");
  }
  async function loadCard() {
    const up = ethers.getAddress(state.account.up), kept = await App.store.get("card");
    if (!state.account || ethers.getAddress(state.account.up) !== up) return;
    state.card = kept && kept.address === up ? kept : { address: up, name: state.profileName || "" };
    drawCard();
    const c = await UPCard.refresh(async (path, body) => { const r = await App.post(path, body); if (r.status !== 200) throw new Error(String(r.status)); return r.body; }, up, kept);
    if (!c || !state.account || ethers.getAddress(state.account.up) !== up) return;
    try { await App.store.set("card", c); } catch (e) { /* shown anyway */ }
    state.card = c; drawCard();
  }
  $("accBack").addEventListener("click", goBack);

  // ---- the account's devices, as the network has them: each one's name and role; an administrator phone may revoke the
  // others (the signing window). This phone's recovery file has its own box below.
  function renderDevices() {
    const list = $("devList"), devices = state.devices || [], admin = state.role === "admin";
    $("devBox").hidden = !devices.length; list.textContent = "";
    $("devText").textContent = t(admin ? "devAdmin" : "devAccess");
    for (const d of devices) {
      const me = d.address === state.address, file = !!state.recovery && state.recovery.address === d.address, name = d.name || t("noName");
      const row = Object.assign(document.createElement("div"), { className: "site" }), text = document.createElement("div");
      text.append(Object.assign(document.createElement("b"), { textContent: name }),
        Object.assign(document.createElement("small"), { textContent: [t(d.role === "admin" ? "roleShortAdmin" : "roleShortAccess"), me ? t("devThis") : "", file ? t("devFile") : ""].filter(Boolean).join(" · ") }));
      row.append(text);
      if (admin && !me && !file) {
        const b = Object.assign(document.createElement("button"), { type: "button", className: "link", textContent: t("devRevoke") });
        b.setAttribute("aria-label", t("devRevoke") + " " + name);
        b.addEventListener("click", () => change(b, "removeDevice", { address: d.address }, () => !state.devices.some((x) => x.address === d.address), t("devRevoked", name)));
        row.append(b);
      }
      list.appendChild(row);
    }
  }
  // One change of the account confirmed in the signing window, then the account read again: `done()` says whether the
  // change is there, which settles an answer lost on the way.
  async function change(button, method, args, done, ok) {
    button.disabled = true; say("");
    try {
      const network = state.account.network || "lukso";
      const r = await App.call(method, { account: state.account.up, chainId: network === "lukso-testnet" ? 4201 : 42, network, lang: LANG, ...args });
      if (r && r.error && r.error.code === 4001) { say(t("changeCancelled")); return false; }
      const read = await readProfile();
      if (!state.account) return false;
      if (r && r.error && !(read && done())) { say(t("changeFailed"), "err"); return false; }
      renderIdentity(); say(ok, "ok"); return true;
    } catch (e) { say(e.code === "cancelled" ? t("changeCancelled") : explain(e), e.code === "cancelled" ? "" : "err"); return false; }
    finally { button.disabled = false; }
  }

  // ---- the profile (an administrator phone) and this phone's name (any) changed
  let newPicture = null;
  const myDevice = () => (state.devices || []).find((d) => d.address === state.address);
  function showEditPicture() {
    const now = state.card && UPCard.isPicture(state.card.data) ? state.card.data : null, src = newPicture ? newPicture.dataUrl : now;
    $("ePic").hidden = !src; if (src) $("ePic").src = src; else $("ePic").removeAttribute("src");
    $("ePicKeep").hidden = !newPicture;
  }
  $("editBtn").addEventListener("click", async () => {
    $("editBtn").disabled = true; say("");
    // The profile as it is now: never an edit that starts from an old or unread one, and would write over it.
    const read = await readProfile();
    $("editBtn").disabled = false;
    if (!state.account) return;
    if (!read || (state.role === "admin" && !state.profileName)) { say(t("profileUnread"), "err"); return; }
    newPicture = null; $("eProfileBox").hidden = state.role !== "admin";
    $("eName").value = state.profileName; $("eDesc").value = state.profileDesc; $("ePhone").value = (myDevice() || {}).name || "";
    editHint(); showEditPicture(); show("sEdit"); scrollTo(0, 0);
  });
  $("eName").addEventListener("input", editHint);
  $("ePicBtn").addEventListener("click", () => pickPicture((p) => { newPicture = p; showEditPicture(); }));
  $("ePicKeep").addEventListener("click", () => { newPicture = null; showEditPicture(); });
  $("eSave").addEventListener("click", async () => {
    const name = $("eName").value.trim(), description = $("eDesc").value.trim();
    if (!UPRequest.NAME_RE.test(name)) { say(t("nameBad"), "err"); return; }
    if (name === state.profileName && description === state.profileDesc && !newPicture) { say(t("nothingNew")); return; }
    const picked = newPicture;
    await App.store.set("profileEdit", { name, description, picture: picked }); // read by the signing window
    // A new picture alone cannot be told from the reading: without the answer it stays unconfirmed.
    const ok = await change($("eSave"), "setProfile", {}, () => !picked && state.profileName === name && state.profileDesc === description, t("profileUpdated"));
    await App.store.set("profileEdit", null);
    if (ok) { show("sAccount"); scrollTo(0, 0); await loadCard(); }
  });
  $("ePhoneSave").addEventListener("click", async () => {
    const name = UPRequest.oneLine($("ePhone").value, 64);
    if (!name) { say(t("noPhone"), "err"); return; }
    if (name === (myDevice() || {}).name) { say(t("nothingNew")); return; }
    if (await change($("ePhoneSave"), "setName", { name }, () => (myDevice() || {}).name === name, t("nameUpdated", name))) { show("sAccount"); scrollTo(0, 0); }
  });

  // ---- the projects' sites this phone connected to the account (engine.js keeps them); a site disconnected no longer
  // gets the address nor sends requests, until the owner connects it again.
  async function renderSites() {
    const sites = (await App.store.get("sites")) || {}, up = state.account && ethers.getAddress(state.account.up);
    const list = $("sitesList"); list.textContent = "";
    const mine = Object.keys(sites).filter((o) => sites[o] && sites[o].account === up).sort();
    $("sitesNone").hidden = mine.length > 0; $("sitesText").hidden = !mine.length;
    for (const origin of mine) {
      const host = new URL(origin).host, p = UPCatalog.projectForOrigin(origin);
      const row = Object.assign(document.createElement("div"), { className: "site" }), text = document.createElement("div");
      text.append(Object.assign(document.createElement("b"), { textContent: p ? p.name : host }), Object.assign(document.createElement("small"), { textContent: host }));
      const b = Object.assign(document.createElement("button"), { type: "button", className: "link", textContent: t("siteRemove") });
      b.setAttribute("aria-label", t("siteRemove") + " " + host);
      b.addEventListener("click", async () => {
        b.disabled = true;
        try {
          const all = (await App.store.get("sites")) || {};
          delete all[origin]; await App.store.set("sites", all);
          say(t("siteRemoved", host), "ok");
        } catch (e) { say(explain(e), "err"); }
        renderSites();
      });
      row.append(text, b); list.appendChild(row);
    }
  }

  // ---- the identity verified with the Italian identity card (UP CIE Link), on the account's page when ChainIntegrate
  // gave it to this account: its state, read from the network, and its site opened in the app.
  const CIE = UPCatalog.projectById("cie-link");
  const cieAbi = new ethers.Interface(["function getAttestation(address) view returns (tuple(bytes32 source, uint64 verifiedAt, uint64 expiresAt, uint8 status, bool primary))"]);
  let cie = null; // { state: "reading" | "none" | "valid" | "ended" | "unknown", until }
  function renderCie() {
    $("cieBox").hidden = !cie;
    if (!cie) return;
    $("cieState").textContent = t("cie_" + cie.state, cie.until ? new Date(cie.until).toLocaleDateString(LANG === "it" ? "it-IT" : "en-GB", { day: "numeric", month: "long", year: "numeric" }) : "");
    $("cieState").className = cie.state === "valid" ? "ok" : "dim";
    $("cieText").hidden = cie.state === "valid";
    $("cieBtn").textContent = t(cie.state === "valid" ? "cieManage" : cie.state === "ended" ? "cieAgain" : "cieStart");
  }
  async function readCie() {
    if (!state.account || !UPCatalog.mayUse(CIE, state.projects)) { cie = null; renderCie(); return; }
    const up = state.account.up;
    if (!cie || cie.up !== up) { cie = { up, state: "reading" }; renderCie(); }
    let now;
    try {
      const r = await App.call("rpc", { method: "eth_call", params: [{ to: CIE.badge, data: cieAbi.encodeFunctionData("getAttestation", [up]) }, "latest"] });
      const a = cieAbi.decodeFunctionResult("getAttestation", r.result)[0], until = Number(a.expiresAt) * 1000;
      // UpCieBadge.Status: None, Valid, Invalidated, Revoked
      now = a.status === 0n ? { state: "none" } : a.status === 1n && until > Date.now() ? { state: "valid", until } : { state: "ended" };
    } catch (e) { now = { state: "unknown" }; }
    if (!state.account || state.account.up !== up) return;
    cie = { up, ...now }; renderCie();
  }
  $("cieBtn").addEventListener("click", () => openSite(CIE, cie && cie.state === "valid" ? "/il-mio-bollino" : "/collega", t("cieTitle")));
  // Back from a site (another screen of the app): the state and the connected sites read again.
  document.addEventListener("visibilitychange", () => { if (!document.hidden && !$("sAccount").hidden) { readCie(); renderSites(); } });
  const DATA = new ethers.Interface(["function getData(bytes32) view returns (bytes)"]);
  // The account's name, this phone's role; a phone revoked from a computer goes back to linking. True when read.
  async function readProfile() {
    try {
      const r = await App.post("/api/profile/read", { account: state.account.up, signer: state.address });
      // Deleted from another device: the service no longer knows it, and this phone's key has no permission left on it.
      if (r.status === 403 && r.body && r.body.error === "unknown_account") {
        const x = await App.call("rpc", { method: "eth_call", params: [{ to: state.account.up, data: DATA.encodeFunctionData("getData", [UPRelay.permKey(state.address)]) }, "latest"] });
        if (x && x.result && DATA.decodeFunctionResult("getData", x.result)[0] === "0x") { await forgetAccount(); say(t("goneElsewhere")); }
        return false;
      }
      if (r.status !== 200 || !r.body) return false;
      // The account's keys read, and this phone's not among them: revoked from a computer.
      if (Array.isArray(r.body.keys) && !r.body.keys.some((k) => ethers.isAddress(k) && ethers.getAddress(k) === state.address)) {
        state.account = null; await App.store.set("account", null);
        showPair(); say(t("revoked")); return false;
      }
      state.profileName = r.body.name || ""; state.profileDesc = typeof r.body.description === "string" ? r.body.description : ""; state.company = r.body.company === true;
      state.projects = Array.isArray(r.body.projects) ? r.body.projects : null;
      await App.store.set("projects", state.projects);
      if (!$("sMain").hidden) renderTiles();
      if (!$("sAccount").hidden) readCie();
      state.role = r.body.role === "admin" || r.body.role === "access" ? r.body.role : null;
      state.keys = Array.isArray(r.body.keys) ? r.body.keys.map((k) => ethers.getAddress(k)) : null;
      state.devices = Array.isArray(r.body.devices) ? r.body.devices : null;
      if (state.devices) for (const d of state.devices) d.address = ethers.getAddress(d.address);
      renderIdentity(); renderDevices(); renderRecovery(); await renderNotice();
      $("homeName").textContent = state.profileName;
      return !!state.devices;
    } catch (e) { return false; /* the address is enough */ }
  }
  $("profileBtn").addEventListener("click", () => App.call("openUrl", { url: "https://universaleverything.io/" + state.account.up }));

  $("langToggle").addEventListener("click", () => { LANG = LANG === "it" ? "en" : "it"; applyI18n(); });
  $("privacyLink").addEventListener("click", () => App.call("openUrl", { url: SERVICE + "/privacy.html?lang=" + LANG }));
  $("noticesLink").addEventListener("click", () => App.call("openUrl", { url: "https://github.com/ChainIntegrate/up-onboarding/blob/main/THIRD_PARTY_NOTICES.md" }));

  // ---- the app's version, and a newer one announced by the service (/api/health: the latest released APK; only a
  // file of this repository's own releases is offered)
  const newer = (a, b) => { const x = a.split(".").map(Number), y = b.split(".").map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
  async function checkVersion() {
    let fromPlay = false;
    try { const i = await App.call("info"); version = i.version; model = String(i.model || "").slice(0, 40); fromPlay = i.store === true; } catch (e) { version = null; }
    try {
      const h = await App.call("health");
      const a = h && h.android;
      latest = a && /^\d+\.\d+\.\d+$/.test(a.version) && /^https:\/\/github\.com\/ChainIntegrate\/up-onboarding\/releases\/download\/android-v[0-9.]+\/[\w.-]+\.apk$/.test(a.download) && /^[0-9a-f]{64}$/.test(a.sha256 || "") && version && newer(a.version, version) ? { ...a, play: fromPlay } : null;
    } catch (e) { latest = null; }
    $("updateBox").hidden = !latest;
    applyI18n();
  }
  // The update: the APK of this repository's releases, downloaded by the phone's browser and installed over this
  // version by Android, which accepts it only if it is signed with the same key (the phone's key stays). The app does
  // not install apps itself: no permission to install packages (Play Protect blocks an unknown app that has it).
  // Installed from Google Play, the button opens the app's page in the Play Store instead, never the APK (as GasTrace's
  // app): the Play Store's own updates can come days later.
  const PLAY_URL = "https://play.google.com/store/apps/details?id=it.chainintegrate.account";
  $("updateLink").addEventListener("click", async () => {
    if (!latest) return;
    if (latest.play) { await App.call("openUrl", { url: PLAY_URL }); return; }
    await App.call("openUrl", { url: latest.download }); say(t("updateReady"));
  });

  (async () => {
    applyI18n();
    checkVersion();
    try {
      const st = await App.call("status");
      state.account = await App.store.get("account");
      state.projects = await App.store.get("projects");
      state.recovery = await App.store.get("recovery");
      draft = { ...draft, ...((await App.store.get("draft")) || {}) };
      if (!st || !st.exists || !st.address) { show("sStart"); return; }
      state.address = ethers.getAddress(st.address);
      if (state.account) { await showMain(); return; }
      // The app closed while the account was being created: it is looked for, else the last step again.
      if (await App.store.get("creating")) {
        const a = await lookup().catch(() => null);
        if (a && draft.recovery) { await createdAccount(a); return; }
        if (draft.recovery) { showTerms(); say(t("makingUnknown")); return; }
      }
      const pending = await App.store.get("pending");
      if (pending && Date.now() < pending.until) { showPair(); say(t("waiting")); poll(); return; }
      show("sStart");
    } catch (e) { show("sStart"); say(explain(e), "err"); }
  })();
})();
