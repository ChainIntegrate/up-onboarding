# Nota per la chat di GasTrace: l'app degli autisti su Google Play (test interno)

Contesto dalla chat di ChainIntegrate Account (repository up-onboarding), dove il 21 dicembre 2026 abbiamo messo
l'app "ChainIntegrate Account" nel test interno di Google Play. Quello che vale anche per l'app degli autisti.

## Cosa c'è già (si fa una volta per tutto l'account)

- Account sviluppatore Google Play **personale** (non organizzazione: non c'è una società, niente D-U-N-S), identità
  verificata, dichiarato **non operatore commerciale**. La stessa Play Console ospita più app: l'app degli autisti si
  aggiunge con **"Crea app"**.
- Con un account personale nuovo, per la **produzione** Google chiede un **test chiuso con almeno 12 tester per 14
  giorni di fila** (da verificare nella Console se vale per ogni nuova app: di regola sì). Il **test interno** invece è
  subito disponibile: fino a 100 tester indicati per e-mail, nessuna revisione completa.

## I passi per l'app degli autisti

1. **Crea app**: nome, **nome del pacchetto** (definitivo: se l'app è già distribuita come APK, deve essere lo stesso
   `applicationId`), lingua predefinita italiano, App, Gratis.
2. **La firma (prima di caricare qualunque file)**: Test e rilascio → Integrità dell'app → Firma dell'app.
   - La chiave di firma dell'app degli autisti è il file **`.p12`** (PKCS12) che il maintainer ha sul suo computer,
     con la sua password (verificato il 21 dicembre 2026: è l'unica chiave e la password funziona). Va fornita a
     Google **la stessa chiave**, così l'app del Play Store si installa sopra l'APK che gli autisti hanno già, senza
     disinstallare.
   - Nella Console: "Cambia chiave" (finché le installazioni sono 0%; la Console può aver già assegnato una chiave
     Google alla creazione) → **"Fornisci una copia della chiave di firma dell'app"** → scarica la chiave di
     crittografia di Google (`encryption_public_key.pem`) e lo strumento **PEPK** (`pepk.jar`) nella cartella del
     `.p12`.
   - L'alias della chiave: `keytool -list -v -keystore <file>.p12 -storetype PKCS12` ("Alias name"; la riga SHA256 è
     l'impronta del certificato).
   - L'esportazione, sul computer del maintainer (Java installato):
     `java -jar pepk.jar --keystore=<file>.p12 --alias=<alias> --output=output.zip --include-cert --rsa-aes-encryption --encryption-key-path=encryption_public_key.pem`
     (chiede la password dell'archivio e quella della chiave: in un `.p12` di solito sono la stessa). Se PEPK non
     legge il formato: `keytool -importkeystore -srckeystore <file>.p12 -srcstoretype PKCS12 -destkeystore tmp.jks -deststoretype JKS`,
     PEPK su `tmp.jks`, poi `tmp.jks` cancellato.
   - Carica `output.zip` al punto 4 della pagina e **Salva** solo dopo che il file risulta caricato (nel nostro caso il
     primo salvataggio non era andato: la Console mostrava ancora la chiave di Google). Poi la SHA-256 della **"chiave
     classica"** nella pagina della firma deve essere quella del `.p12`; `output.zip` va cancellato.
   - Il `.aab` va firmato con la stessa chiave (o con una chiave di caricamento separata registrata nella Console): se
     lo firma un workflow di GitHub, nei suoi segreti deve esserci la chiave del `.p12`.
   - Una copia di sicurezza del `.p12` e della sua password, in un posto separato (per ChainIntegrate Account il file
     originale della chiave non è stato ritrovato: esiste solo nei segreti di GitHub e presso Google).
3. **Il file**: Google Play vuole l'**App Bundle (.aab)**, non l'APK (`bundleRelease`, firmato con la chiave di
   caricamento: la stessa delle release va bene). Requisiti verificati sul nostro:
   - **targetSdk 36** (Android 16: obbligatorio per nuove app e aggiornamenti dal 31 agosto 2026; con l'Android Gradle
     Plugin 8.9.1 e Gradle 8.11.1 compila);
   - pagine di memoria da 16 kB (la Console lo mostra nel bundle).
4. **Aggiornamenti dentro l'app**: un'app installata da Google Play non può aggiornarsi da sola in altro modo (APK da
   un sito, avvisi "scarica la nuova versione"). Noi lo nascondiamo quando l'installatore è il Play Store
   (`packageManager.getInstallSourceInfo(packageName).installingPackageName == "com.android.vending"`).
5. **Test interno**: Test e rilascio → Test interni → Crea nuova release → carica l'.aab → Salva e pubblica; scheda
   "Tester": elenco e-mail degli autisti (account Google del telefono), poi il **link per partecipare**.
   - Finché la configurazione e la revisione non sono complete, nel Play Store l'app si chiama
     "<pacchetto> (unreviewed)": è normale.
   - La prima volta il Play Store può dire "Elemento non trovato" per un po' (da minuti a un paio d'ore): si aspetta.
   - Nella pagina del link, il pulsante giusto è "Download test app" ("Install public version" non esiste ancora).

## Le dichiarazioni (Contenuti dell'app)

- **Sicurezza dei dati**: vanno dichiarati anche i dati raccolti dalle **pagine web aperte dentro l'app (WebView)** e
  dalle librerie (per esempio il lettore di QR di Google, ML Kit, manda dati diagnostici: "Dati diagnostici",
  finalità Analisi). Gli arresti anomali raccolti da Android per la Console non si dichiarano. Se l'app degli autisti
  usa la **posizione** (consegne, percorsi) va dichiarata, e servono le dichiarazioni sui permessi di posizione.
- **Dettagli di accesso**: se l'app richiede un login, un QR o un'azione su un altro dispositivo, la risposta è "Sì" e
  Google vuole credenziali **riutilizzabili e senza scadenza**, in inglese, che funzionino **senza contattarvi** (i
  revisori non possono scrivere né creare account; per i QR serve un URL statico). Per noi è ancora da fare (un accesso
  dimostrativo); serve prima del test chiuso e della produzione, non per il test interno. Per gli autisti: un account
  autista di prova, con dati di prova, va preparato prima del test chiuso.
- **Funzionalità finanziarie**: se l'app non mostra saldi né scambia criptovalute, "nessuna funzionalità finanziaria".
- Classificazione dei contenuti (questionario: per noi PEGI 3), pubblico 18+, annunci, app governative, salute.

## Collegamenti con ChainIntegrate Account

- L'app ChainIntegrate Account (0.1.9) è nel test interno; l'estensione 0.7.0 è in revisione sul Chrome Web Store
  (stesso ID di oggi, quindi i siti e il servizio non cambiano). Le note sull'app nei siti dei progetti restano quelle
  di `docs/notes/gastrace-app.md`.
- Se l'app degli autisti firma con l'account ChainIntegrate degli autisti, le regole sono quelle di sempre (EIP-6963,
  catalogo, richieste da amministratore solo da un dispositivo amministratore).
