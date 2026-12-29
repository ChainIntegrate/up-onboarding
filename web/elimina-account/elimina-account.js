// How to delete a ChainIntegrate account (the page Google Play asks of an app that creates accounts): from the app, from
// a new phone with the recovery file, from the extension on a computer, or by writing to ChainIntegrate. What is deleted and what stays: as the
// privacy notice says (privacy.js, section 10; tools/creator/creator.js, finishDeletions). Static text only.
(function () {
  "use strict";
  const I18N = {
    it: {
      lang: "English", page: "Eliminare l'account ChainIntegrate", title: "Eliminare l'account ChainIntegrate",
      lead: "Riguarda gli account usati con l'app ChainIntegrate Account per Android e con l'estensione per il browser, offerte da ChainIntegrate (Simone Cavalletti).",
      firstTitle: "Prima di eliminarlo",
      first: ["L'eliminazione non si può annullare: nessuno potrà riaprire l'account, nemmeno ChainIntegrate.",
        "Se nell'account hai qualcosa, per esempio un'auto in CarTrace, passala prima a un altro account: dopo nessuno potrà più farlo.",
        "Se l'account è di un'azienda, l'eliminazione non parte da un dispositivo: scrivici, e la sblocchiamo dopo aver verificato la richiesta con l'azienda."],
      appTitle: "Dall'app, sul telefono",
      app: ["Aggiorna l'app alla versione 0.2.0 o successiva e aprila.", "Premi «Account», poi in fondo «Elimina il mio account». Il pulsante c'è se il telefono è amministratore dell'account.",
        "Scrivi il nome dell'account, premi «Continua», leggi il riepilogo e premi «Elimina l'account».", "Conferma con l'impronta, il volto o il PIN."],
      lostTitle: "Non hai più il telefono", lost: "Con il file di recupero rientri nell'account da un telefono nuovo («Ho già un account», poi «Ho il file di recupero») e lo elimini da lì.",
      pcTitle: "Dal computer, con l'estensione", pc: "Serve la versione 0.7.2 o successiva dell'estensione, su un computer amministratore. Apri ChainIntegrate Account: in fondo alla pagina, in «Elimina il mio account», scrivi il nome dell'account, premi «Elimina il mio account», leggi il riepilogo e conferma con il blocco del computer o la sua password.",
      writeTitle: "Oppure scrivici", write: "Scrivi a info@chainintegrate.it con l'indirizzo o il nome dell'account. Per essere sicuri che l'account sia tuo, ti chiederemo una conferma. Rispondiamo entro un mese.",
      mail: "Scrivi a info@chainintegrate.it", subject: "Eliminazione del mio account ChainIntegrate",
      writeNote: "Su richiesta cancelliamo i dati che conserviamo noi. Togliere i tuoi dispositivi dall'account puoi farlo solo tu, con la tua chiave: ChainIntegrate non ha nessun accesso al tuo account. Non mandarci mai la password o il file di recupero.",
      whatTitle: "Cosa viene cancellato, e cosa resta",
      what: ["Subito: tutti i dispositivi e il file di recupero smettono di funzionare, il profilo viene tolto dall'account, e dal nostro servizio spariscono i dati legati all'account.",
        "Di solito entro un'ora: il nome, la descrizione e l'immagine del profilo, versioni precedenti comprese, dal nostro archivio dei file.",
        "Entro 30 giorni: le copie di sicurezza e i registri tecnici del nostro server.",
        "Resta: quello che è già nei registri pubblici, compresi l'indirizzo dell'account e ciò che hai registrato nei servizi, e le eventuali copie fatte da altri. Non si possono cancellare, da nessuno."],
      privacy: "Informativa sulla privacy", guide: "Guida completa",
    },
    en: {
      lang: "Italiano", page: "Deleting the ChainIntegrate account", title: "Deleting the ChainIntegrate account",
      lead: "For the accounts used with the ChainIntegrate Account app for Android and with the browser extension, offered by ChainIntegrate (Simone Cavalletti).",
      firstTitle: "Before you delete it",
      first: ["Deletion cannot be undone: nobody can open the account again, ChainIntegrate included.",
        "If the account holds something, for example a car in CarTrace, pass it to another account first: afterwards nobody can.",
        "If the account is a company's, the deletion does not start from a device: write to us, and we allow it after checking the request with the company."],
      appTitle: "From the app, on the phone",
      app: ["Update the app to version 0.2.0 or later and open it.", "Press «Account», then at the bottom «Delete my account». The button is there if the phone is an administrator of the account.",
        "Type the account's name, press «Continue», read the summary and press «Delete the account».", "Confirm with your fingerprint, face or PIN."],
      lostTitle: "You no longer have the phone", lost: "With the recovery file you get back into the account from a new phone («I already have an account», then «I have the recovery file») and delete it from there.",
      pcTitle: "From the computer, with the extension", pc: "You need version 0.7.2 or later of the extension, on an administrator computer. Open ChainIntegrate Account: at the bottom of the page, in «Delete my account», type the account's name, press «Delete my account», read the summary and confirm with the computer's lock or its password.",
      writeTitle: "Or write to us", write: "Write to info@chainintegrate.it with the account's address or name. To be sure the account is yours, we will ask you for a confirmation. We answer within one month.",
      mail: "Write to info@chainintegrate.it", subject: "Deletion of my ChainIntegrate account",
      writeNote: "On request we delete the data we keep. Only you, with your key, can remove your devices from the account: ChainIntegrate has no access to it. Never send us the password or the recovery file.",
      whatTitle: "What is deleted, and what stays",
      what: ["At once: every device and the recovery file stop working, the profile is removed from the account, and the data tied to the account disappears from our service.",
        "Usually within an hour: the profile's name, description and picture, earlier versions included, from our file storage.",
        "Within 30 days: our server's safety copies and technical logs.",
        "What stays: what is already in the public records, including the account's address and what you recorded in the services, and any copies made by others. Nobody can delete them."],
      privacy: "Privacy policy", guide: "Full guide",
    },
  };
  let LANG = SiteUI.initialLang();
  function render() {
    const T = I18N[LANG];
    document.documentElement.lang = LANG; document.title = T.page;
    document.getElementById("langToggle").textContent = T.lang;
    for (const el of document.querySelectorAll("[data-t]")) el.textContent = T[el.dataset.t];
    for (const id of ["first", "app", "what"]) {
      const list = document.getElementById(id); list.textContent = "";
      for (const s of T[id]) list.appendChild(Object.assign(document.createElement("li"), { textContent: s }));
    }
    document.getElementById("mail").href = "mailto:info@chainintegrate.it?subject=" + encodeURIComponent(T.subject);
    document.getElementById("privacy").href = "../privacy.html?lang=" + LANG;
    document.getElementById("guide").href = "../guida.html?lang=" + LANG;
  }
  document.getElementById("langToggle").addEventListener("click", () => { LANG = LANG === "it" ? "en" : "it"; SiteUI.saveLang(LANG); render(); });
  render();
})();
