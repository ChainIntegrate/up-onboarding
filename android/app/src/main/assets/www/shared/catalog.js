// The catalog: what ChainIntegrate's projects may ask of a client's account, and how to say it in plain words.
//
// Read by the extension (which pages it serves, what it shows in its confirmation window, what it refuses) and by
// the account service (which calls it relays, paying the gas): one file, so the two never disagree
// (docs/integration.md, section 5). No browser or Node specific code: ethers 6 only.
//
//   UPCatalog.projectForOrigin(origin)                       the project serving that page, or null
//   UPCatalog.message(project, text, { origin, account, chainId })
//                                                            a sign-in message (personal_sign)
//   UPCatalog.typedData(project, typed, { account, chainId, current }) EIP-712 data (eth_signTypedData_v4); its
//                                                            `reads` name registry values for a precise description:
//   UPCatalog.readCurrent(provider, reads)                   read them, then typedData again with ctx.current
//   UPCatalog.call({ chainId, to, data, value }, project?)   a transaction from the account (eth_sendTransaction)
//   UPCatalog.verifyNeeds(provider, needs)                   the on-chain checks the three above ask for
//   UPCatalog.allowedCalls(chainId)                          the LSP6 AllowedCalls of an "access" key: the catalog's
//                                                            calls, the only ones the account lets that key make
//   UPCatalog.mayUse(project, assigned)                      whether an account may use the project: `assigned` the ids
//                                                            ChainIntegrate chose for it, null for "all of them", which
//                                                            never includes an `optIn` project
// Each returns { ok: true, project, title, lines, needs, digest } (digest: what the key signs, for the first two) or { ok: false, error }: `title` and `lines` are
// { it, en } texts for the confirmation window; `needs` are on-chain checks to pass before signing or sending
// (e.g. "this address is a registry made by the project's factory").
//
// Only the operations of a project's clients: ChainIntegrate's own administration (tiers, memberships, sectors,
// registry admins) is never in here, so no page can have a client sign it.
(function (root, factory) {
  const api = factory(root.ethers || (typeof require === "function" ? require("ethers").ethers : null));
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.UPCatalog = api;
})(typeof self !== "undefined" ? self : globalThis, function (ethers) {
  "use strict";
  const MAINNET = 42;
  const T = (it, en) => ({ it, en });
  const short = (a) => { const s = ethers.getAddress(a); return s.slice(0, 6) + "…" + s.slice(-4); };
  const clip = (s, n = 60) => { s = String(s).replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩]/g, " ").trim(); return s.length > n ? s.slice(0, n - 1) + "…" : s; };
  const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const fail = (error) => ({ ok: false, error });

  // ---------------------------------------------------------------------------------------------------------
  // The projects.
  // ---------------------------------------------------------------------------------------------------------

  // TraceabilityRegistry (traceability-registry): a factory deploys each client's registry; clients record lots,
  // productions and documents. Sign-in messages are SIWE, built by frontend/traceability-siwe.js.
  const TRACE_STATEMENT =
    "[IT] Firma di conferma dalla tua Universal Profile: non si tratta di un pagamento, non costa nulla " +
    "e non scrive niente sulla blockchain. Serve solo a dimostrare che sei davvero tu a chiedere questa operazione. " +
    "[EN] Confirmation signature from your Universal Profile: it is not a payment, costs nothing " +
    "and writes nothing on the blockchain. It only proves it's really you asking for this.";
  const TRACE_OPERATIONS = {
    "Caricamento documento / Upload document": T("caricare un documento", "upload a document"),
    "Elenco documenti / List documents": T("vedere l'elenco dei documenti", "list the documents"),
    "Nascondi documento / Hide document": T("nascondere un documento", "hide a document"),
    "Scarica documento / Download document": T("scaricare un documento", "download a document"),
    "Caricamento foto / Upload photo": T("caricare una foto", "upload a photo"),
    "Elenco foto / List photos": T("vedere l'elenco delle foto", "list the photos"),
    "Nascondi foto / Hide photo": T("nascondere una foto", "hide a photo"),
    "Salvataggio dati / Save data": T("salvare i dati di una registrazione", "save the data of a record"),
    "Consultazione delle librerie, valida 1 ora / Library access, valid 1 hour": T("consultare foto e documenti per un'ora", "look at photos and documents for one hour"),
  };
  const TRACE_FACTORY = "0x54C3A7C31C4eCA1f1997f5E6f19197f3A82b88a3";

  // Supplier Trust Registry (supplier-trust-registry): one contract (V3); each client mints its registries in it.
  // Sign-in: backend/auth.js buildChallengeMessage.
  const SUPPLIER_STATEMENTS = {
    "Autorizzi il caricamento di un file su IPFS per il tuo Supplier Trust Registry.": T("caricare un file per il tuo registro", "upload a file for your registry"),
    "You authorize uploading a file to IPFS for your Supplier Trust Registry.": T("caricare un file per il tuo registro", "upload a file for your registry"),
  };
  const SUPPLIER_REGISTRY = "0xFa143308D85b81Ed57547049F4A7718c3117A064";

  // GasTrace, the gas cylinder registry (gas-cylinder-registry): each supplier owns a registry, made by the
  // project's factory; as its owner the client signs EIP-712 requests that the project's own relayer sends.
  // GasCylinderRegistryFactoryV2 on LUKSO (block 8803983), owned by ChainIntegrate's profile: version 2 of the
  // registries (validity window, ownership transfer after 3 days, administrator keys only, key rotation). Version 1's
  // factory (0xA128…A50e) and its demo registry are no longer served (GasTrace's request, 2026-11-20).
  const CYLINDER_FACTORY = "0xd60146C03f288fCeEEdB90731f162fF57F7ebdd2";

  // GasTrace's registry data (ERC725Y keys written by SetData): the only keys an owner's SetData may write.
  const GCR = {
    WRAP_PASSWORD: "0xa75f4246186888da9c1e7e7e4264ec0efee6ca0ac1d7d25e7747653fc89884a1", // id("GCRKeyWrap:0"): the data password
    WRAP_RECOVERY: "0x70ad5f9434f4b7959e8544a0a3c1f02c8d6cc3cf9bf7d50f991b39849ef1d9e9", // id("GCRKeyWrap:1"): the recovery code
    SETTINGS: "0x7360ff3fd3307b001f63e23a6ceb3a235f0fc21dfbe6c1051df93ee2e08a16f2",      // id("GCRSettings")
    COUNTERPARTY: "0xb94f78e3e7196a6c35f70000",                                            // LSP2 Mapping "GCRCounterparty" + bytes20
    LSP4_METADATA: "0x9afb95cacc9f95858ec44aa8c3b685511002e30ae54415823f406128b85b238e",   // the collection's public description
    KEY_EPOCH: "0xb2836d860fead756b2946e27c46c0638ea1e4f435b0667c5ae1c0193ad14ab5d",       // id("GCRKeyEpoch"): the data key's number
    KEY_RING: "0x3f91313781b341ca2a148d7a8a1c8ec96b8be5c1e8cf443f55f72ccb5f152b86",        // id("GCRKeyRing"): earlier keys, under the new one
  };
  const empty = (v) => v === undefined || v === null || v === "0x" || v === "";
  // SetData: each key classified, the values checked against the signed hash (when the page sends them, as the
  // top-level "dataValues" of the request), the current values read from the registry (ctx.current, when given)
  // to tell a first setup from a change. { lines } or { error }.
  function describeSetData(m, typed, current) {
    const keys = m.dataKeys.map((k) => String(k).toLowerCase());
    if (!keys.length || new Set(keys).size !== keys.length) return { error: "typed_data" };
    let values = null;
    if (typed.dataValues !== undefined) {
      const v = typed.dataValues;
      if (!Array.isArray(v) || v.length !== keys.length || !v.every((x) => typeof x === "string" && ethers.isHexString(x))) return { error: "data_values" };
      let h;
      try { h = ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(["bytes[]"], [v])); } catch (e) { return { error: "data_values" }; }
      if (h.toLowerCase() !== String(m.dataValuesHash).toLowerCase()) return { error: "data_values_mismatch" };
      values = v.map((x) => x.toLowerCase());
    }
    const cur = (k) => (current ? current[k] : undefined);
    const known = current !== undefined && current !== null;
    const lines = [];
    let pw = null, rc = null, settings = null, meta = null, epoch = null, ring = null;
    const cp = { added: 0, changed: 0, removed: 0, some: 0 };
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i], val = values ? values[i] : undefined;
      if (k === GCR.WRAP_PASSWORD) pw = { val };
      else if (k === GCR.WRAP_RECOVERY) rc = { val };
      else if (k === GCR.SETTINGS) settings = { val };
      else if (k === GCR.LSP4_METADATA) meta = { val };
      else if (k === GCR.KEY_EPOCH) epoch = { val };
      else if (k === GCR.KEY_RING) ring = { val };
      else if (k.startsWith(GCR.COUNTERPARTY) && k.length === 66) {
        if (!values) cp.some++;
        else if (empty(val)) cp.removed++;
        else if (known && !empty(cur(k))) cp.changed++;
        else if (known) cp.added++;
        else cp.some++;
      } else return { error: "unknown_data_key" };
    }
    // The data key's wraps: never deleted; both at once only the first time, or with a new key (version 2: the key's
    // number and the earlier keys, the four together, once the data is set up).
    if ((pw && values && empty(pw.val)) || (rc && values && empty(rc.val))) return { error: "wrap_deleted" };
    if (epoch || ring) {
      if (!(epoch && ring && pw && rc)) return { error: "key_rotation" };
      if (values && (empty(epoch.val) || empty(ring.val))) return { error: "key_rotation" };
      if (known && (empty(cur(GCR.WRAP_PASSWORD)) || empty(cur(GCR.WRAP_RECOVERY)))) return { error: "rotation_before_setup" };
      lines.push(Object.assign(T("Cambiare la chiave dei dati: nuova password dei dati e nuovo codice di recupero. I telefoni chiederanno la nuova password.",
        "Change the data key: a new data password and a new recovery code. The phones will ask for the new password."), { sensitive: true }));
    } else if (pw && rc) {
      if (known && (!empty(cur(GCR.WRAP_PASSWORD)) || !empty(cur(GCR.WRAP_RECOVERY)))) return { error: "wraps_both" };
      lines.push(Object.assign(T("Preparare la cifratura dei dati del registro: password e codice di recupero (prima volta)", "Prepare the encryption of the registry's data: password and recovery code (first time)"), { sensitive: true }));
    } else if (pw || rc) {
      const which = pw ? GCR.WRAP_PASSWORD : GCR.WRAP_RECOVERY;
      if (known && empty(cur(which))) return { error: "wrap_setup_incomplete" };
      lines.push(Object.assign(pw ? T("Cambiare la password dei dati", "Change the data password") : T("Cambiare il codice di recupero", "Change the recovery code"), { sensitive: true }));
    }
    if (settings) lines.push(values && empty(settings.val) ? T("Cancellare le impostazioni dell'azienda (nome e mail)", "Delete the company's settings (name and e-mail)") : T("Impostazioni dell'azienda (nome e mail)", "The company's settings (name and e-mail)"));
    const n = (x, one, many) => count(x, one, many);
    if (cp.added) lines.push(T(`Aggiungere ${n(cp.added, "cliente o centro di ricarica", "clienti o centri di ricarica")}`, `Add ${n(cp.added, "customer or refill centre", "customers or refill centres")}`));
    if (cp.changed) lines.push(T(`Modificare ${n(cp.changed, "cliente o centro di ricarica", "clienti o centri di ricarica")}`, `Change ${n(cp.changed, "customer or refill centre", "customers or refill centres")}`));
    if (cp.removed) lines.push(T(`Togliere ${n(cp.removed, "cliente o centro di ricarica", "clienti o centri di ricarica")}`, `Remove ${n(cp.removed, "customer or refill centre", "customers or refill centres")}`));
    if (cp.some) lines.push(T(`Aggiungere o modificare ${n(cp.some, "cliente o centro di ricarica", "clienti o centri di ricarica")}`, `Add or change ${n(cp.some, "customer or refill centre", "customers or refill centres")}`));
    if (meta) lines.push(values && empty(meta.val) ? T("Cancellare la descrizione pubblica della collezione", "Delete the collection's public description") : T("Descrizione pubblica della collezione (visibile a tutti)", "The collection's public description (visible to everyone)"));
    lines.push(T("I valori sono cifrati: qui si vede il tipo di modifica, non il contenuto.", "The values are encrypted: this shows the kind of change, not its content."));
    if (!values) lines.push(Object.assign(T("Contenuto non verificabile: la pagina non ha mandato i valori della modifica.", "Content not verifiable: the page did not send the change's values."), { sensitive: true }));
    // What to read from the registry for a precise description (a caller with a provider passes it back as ctx.current).
    const reads = keys.filter((k) => k === GCR.WRAP_PASSWORD || k === GCR.WRAP_RECOVERY || k.startsWith(GCR.COUNTERPARTY));
    if (pw || rc) for (const w of [GCR.WRAP_PASSWORD, GCR.WRAP_RECOVERY]) if (!reads.includes(w)) reads.push(w);
    return { lines, reads };
  }

  // CarTrace (MyCarBookService, contracts/service/): a car logbook. The vehicles' register (one contract, LSP8, the
  // clients' cars) takes the account's calls through the account service's relay; the businesses' registers (made
  // by a factory, one per workshop, dealer, ...) take EIP-712 requests that CarTrace's own relayer sends.
  const CAR_VEHICLES = "0x7dEba0721335F97c25A48ad86bB4717B1E2c8Bd4";     // VehicleRegistry, LUKSO
  const CAR_FACTORY = "0x0680Cb113E7A11513E60fA970081bEC95D33C5E7";      // ServiceRegistryFactory, LUKSO
  const CAR_ISSUER_ROLES = [4, 5];                                         // ServiceRoles: DEALER, MANUFACTURER
  const ownsCar = (tokenId, account) => ({ contract: CAR_VEHICLES, call: "tokenOwnerOf(bytes32)", returns: "address", args: [tokenId], equals: account, reason: "car_not_yours" });
  // The free logbook's limit (asked from CarTrace's conversation, 2026-12-14; no change to the contracts): fewer than
  // 10 cars, or the account owns an active register of CarTrace's factory (a business). As CarTrace's backend
  // (api/lib/chain.js registersOf).
  const carLimit = (account) => ({ kind: "carLimit", vehicles: CAR_VEHICLES, factory: CAR_FACTORY, account, limit: 10, reason: "car_limit" });

  // UP CIE Link (up-cie-link): a person ties their account to their Italian electronic identity card. The account and
  // the card sign the same text (backend/src/statements.js, version v2); a request about the person's own data
  // (backend/src/subject.js, version v1) is signed by the account only. Both are rebuilt here from their fields and
  // must be exactly the same text; any other version is refused.
  const CIE_BADGE = "0xc945c5FABBc19dBd04f90a1a4878cfA0F78C5e38"; // UpCieBadge, LUKSO
  const CIE_MODES = {
    link: [T("Avviare la verifica della tua identità con la carta d'identità elettronica, per questo account.", "Start verifying your identity with your electronic identity card, for this account.")],
    migrate: [Object.assign(T("Spostare su questo account la verifica fatta con la tua carta: sull'altro account non varrà più.", "Move the verification made with your card to this account: on the other account it will no longer be valid."), { sensitive: true })],
    additional: [T("Verificare anche questo account con la tua carta, oltre a quello principale.", "Verify this account too with your card, besides your main one.")],
  };
  const CIE_DATA = {
    export: { line: T("Chiedere una copia dei dati conservati sulla tua verifica.", "Ask for a copy of the data kept about your verification."), signer: null,
      last: "I ask for a copy of the data kept about the person linked to this UP. / Chiedo una copia dei dati conservati sulla persona collegata a questa UP." },
    erase: { line: Object.assign(T("Cancellare i dati della tua verifica: la verifica non sarà più valida.", "Erase the data of your verification: it will no longer be valid."), { sensitive: true }), signer: "admin",
      last: "I ask to erase the data kept about the person linked to this UP and to invalidate their badges. / Chiedo di cancellare i dati conservati sulla persona collegata a questa UP e di invalidarne i bollini." },
  };
  function cieText(text, { origin, account, chainId }) {
    if (typeof text !== "string" || text.length > 4000) return { error: "not_sign_in" };
    const f = {};
    for (const l of text.split("\n").slice(1, 9)) { const m = /^([A-Z][A-Za-z-]+): (\S+)$/.exec(l); if (m && !(m[1] in f)) f[m[1]] = m[2]; }
    const up = ethers.getAddress(account), first = text.split("\n", 1)[0];
    let expected, lines, signer = null, longest;
    if (first === "up-cie-link statement v2") {
      if (!Object.hasOwn(CIE_MODES, f.Mode || "")) return { error: "not_in_catalog" };
      lines = CIE_MODES[f.Mode]; longest = 15 * 60000;
      expected = [first, `Origin: ${origin}`, `Chain-Id: ${chainId}`, `Contract: ${CIE_BADGE}`, `Universal-Profile: ${up}`, `Mode: ${f.Mode}`, `Nonce: ${f.Nonce}`,
        `Issued-At: ${f["Issued-At"]}`, `Expires-At: ${f["Expires-At"]}`,
        "I declare that I control this Universal Profile and that I hold the CIE used to sign this statement.",
        "Dichiaro di controllare questo Universal Profile e di essere titolare della CIE con cui firmo questo enunciato.",
        `WARNING: sign only if you started this request yourself on ${origin} to link YOUR OWN Universal Profile ${up}. Never sign it for someone else.`,
        `ATTENZIONE: firma solo se hai avviato tu questa richiesta su ${origin} per collegare la TUA Universal Profile ${up}. Non firmarlo mai per conto di altri.`];
    } else if (first === "up-cie-link data request v1") {
      if (!Object.hasOwn(CIE_DATA, f.Request || "")) return { error: "not_in_catalog" };
      const d = CIE_DATA[f.Request];
      lines = [d.line]; signer = d.signer; longest = 5 * 60000;
      expected = [first, `Origin: ${origin}`, `Chain-Id: ${chainId}`, `Universal-Profile: ${up}`, `Request: ${f.Request}`, `Nonce: ${f.Nonce}`,
        `Issued-At: ${f["Issued-At"]}`, `Expires-At: ${f["Expires-At"]}`, d.last];
    } else return { error: "not_sign_in" };
    if (f.Origin !== origin) return { error: "other_site" };
    if (f["Chain-Id"] !== String(chainId)) return { error: "other_network" };
    if (f["Universal-Profile"] !== up) return { error: "other_account" };
    if (!/^[A-Za-z0-9_-]{16,64}$/.test(f.Nonce || "")) return { error: "not_sign_in" };
    if (text !== expected.join("\n")) return { error: "not_in_catalog" };
    const time = (s) => (/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(s || "") ? Date.parse(s) : NaN);
    const iat = time(f["Issued-At"]), exp = time(f["Expires-At"]);
    if (isNaN(iat) || Math.abs(iat - Date.now()) > 15 * 60000) return { error: "not_now" };
    if (isNaN(exp) || exp < Date.now()) return { error: "expired" };
    if (exp - iat > longest) return { error: "deadline_too_far" };
    return { lines: [...lines, T("Conferma solo se l'hai chiesto tu, per te.", "Confirm only if you asked for it yourself, for yourself.")], signer };
  }

  const PROJECTS = [
    {
      id: "traceability",
      name: "TraceabilityRegistry",
      sites: ["traceability.chainintegrate.it"],
      signIn: { header: "Ethereum account", statement: (s) => {
        const m = /^(.*) \[Operazione \/ Operation: ([^\]]+)\]$/.exec(s);
        if (!m || m[1] !== TRACE_STATEMENT || !TRACE_OPERATIONS[m[2]]) return null;
        const op = TRACE_OPERATIONS[m[2]];
        return T(`Conferma di essere tu, per ${op.it}.`, `Confirm it is you, to ${op.en}.`);
      } },
      contracts: [
        { chainId: MAINNET, address: TRACE_FACTORY, kind: "factory", functions: {
          "deployRegistry(string,string)": (a) => T(`Creare il registro «${clip(a[0])}»`, `Create the registry “${clip(a[0])}”`),
        } },
        { chainId: MAINNET, madeBy: { factory: TRACE_FACTORY, check: "isRegistry(address)" }, kind: "registry", functions: {
          "addDelegate(address)": (a) => T(`Autorizzare ${short(a[0])} a registrare nel registro`, `Allow ${short(a[0])} to record in the registry`),
          "removeDelegate(address)": (a) => T(`Togliere a ${short(a[0])} l'autorizzazione a registrare`, `Withdraw ${short(a[0])}'s permission to record`),
          "setRegistryMetadata(bytes)": () => T("Cambiare la descrizione del registro", "Change the registry's description"),
          "mintRawMaterialLot(bytes32,bytes,uint256)": () => T("Registrare un lotto di materia prima", "Record a raw material lot"),
          "mintRawMaterialLotBatch(bytes32[],bytes[],uint256[])": (a) => T(`Registrare ${count(a[0].length, "lotto", "lotti")} di materia prima`, `Record ${count(a[0].length, "raw material lot", "raw material lots")}`),
          "mintProductionBatch(bytes32,bytes,bytes32[],uint256)": (a) => T(`Registrare una produzione (${count(a[2].length, "lotto usato", "lotti usati")})`, `Record a production (${count(a[2].length, "lot used", "lots used")})`),
          "invalidateEntry(bytes32,string)": (a) => T(`Annullare una registrazione: «${clip(a[1])}»`, `Cancel a record: “${clip(a[1])}”`),
          "setDocumentHash(bytes32,bytes32)": () => T("Collegare un documento a una registrazione", "Link a document to a record"),
          "setDocumentHashBatch(bytes32[],bytes32)": (a) => T(`Collegare un documento a ${count(a[0].length, "registrazione", "registrazioni")}`, `Link a document to ${count(a[0].length, "record", "records")}`),
          "correctDocumentHash(bytes32,bytes32,string)": (a) => T(`Correggere il documento di una registrazione: «${clip(a[2])}»`, `Correct the document of a record: “${clip(a[2])}”`),
        } },
      ],
    },
    {
      id: "supplier-trust",
      name: "Supplier Trust Registry",
      sites: ["supplier-trust-registry.chainintegrate.it"],
      signIn: { header: "Universal Profile", statement: (s) => {
        const op = SUPPLIER_STATEMENTS[s];
        return op ? T(`Conferma di essere tu, per ${op.it}.`, `Confirm it is you, to ${op.en}.`) : null;
      } },
      contracts: [
        { chainId: MAINNET, address: SUPPLIER_REGISTRY, kind: "registry", functions: {
          "mintRegistry(string)": (a) => T(`Creare il registro dei fornitori «${clip(a[0])}»`, `Create the supplier registry “${clip(a[0])}”`),
          "defineSchema(bytes32,string[],int256,int256)": (a) => T(`Definire i criteri di valutazione (${count(a[1].length, "criterio", "criteri")}, da ${a[2]} a ${a[3]})`, `Set the evaluation criteria (${count(a[1].length, "criterion", "criteria")}, from ${a[2]} to ${a[3]})`),
          "addSupplier(bytes32,bytes32,string,bool)": (a) => T(`Aggiungere un fornitore (nome ${a[3] ? "pubblico" : "riservato"})`, `Add a supplier (name ${a[3] ? "public" : "private"})`),
          "addEvaluation(bytes32,uint256,uint256,bytes32,string,bool,uint256)": (a) => T(`Registrare una valutazione ${a[5] ? "pubblica" : "riservata"} del fornitore n. ${a[1]}${a[6] > 0n ? ` (sostituisce la n. ${a[6]})` : ""}`, `Record a ${a[5] ? "public" : "private"} evaluation of supplier no. ${a[1]}${a[6] > 0n ? ` (replacing no. ${a[6]})` : ""}`),
          "discloseEvaluation(bytes32,uint256,uint256,string,bytes32)": (a) => T(`Rendere visibile la valutazione n. ${a[2]} del fornitore n. ${a[1]}`, `Disclose evaluation no. ${a[2]} of supplier no. ${a[1]}`),
          "setRegistryImage(bytes32,string,bytes32)": () => T("Cambiare l'immagine del registro", "Change the registry's picture"),
        } },
      ],
    },
    {
      id: "gas-cylinders",
      name: "GasTrace",
      sites: ["gastrace.chainintegrate.it"],
      typed: {
        domain: { name: "GasCylinderRegistry", version: "2" },
        // What the signature does, under the request (the window's note), and the longest validity accepted.
        note: T("Con questa conferma autorizzi questa modifica del registro; la registra il servizio GasTrace.", "With this confirmation you authorize this change of the registry; GasTrace's service records it."),
        // deadline - validFrom at most 7 days, validFrom at most a few minutes ahead (the registry allows one hour).
        maxValidity: 7 * 24 * 3600, maxAhead: 10 * 60,
        // Only an administrator's key: the extension asks for an administrator's computer, and version 2's registry
        // checks it too (isAdministrator: the signing key has EDITPERMISSIONS on the owner account; audit A01 / X-01).
        signer: "admin",
        madeBy: CYLINDER_FACTORY ? { factory: CYLINDER_FACTORY, check: "isRegistry(address)" } : null,
        chainIds: [MAINNET],
        types: {
          SetOperator: { fields: "address operator,bool enabled,uint256 nonce,uint256 validFrom,uint256 deadline",
            describe: (m) => m.enabled ? T(`Autorizzare il telefono ${short(m.operator)} a registrare per te`, `Authorize the phone ${short(m.operator)} to record for you`)
              : T(`Togliere l'autorizzazione al telefono ${short(m.operator)}`, `Revoke the phone ${short(m.operator)}`) },
          SetData: { fields: "bytes32[] dataKeys,bytes32 dataValuesHash,uint256 nonce,uint256 validFrom,uint256 deadline", setData: true },
          TransferOwnership: { fields: "address newOwner,uint256 nonce,uint256 validFrom,uint256 deadline",
            describe: (m) => Object.assign(T(`Avviare la cessione del registro all'account ${short(m.newOwner)}: si potrà completare dopo 3 giorni; fino ad allora la puoi annullare.`,
              `Start handing the registry over to the account ${short(m.newOwner)}: it can be completed after 3 days; until then you can cancel it.`), { sensitive: true }) },
          CancelOwnershipTransfer: { fields: "address pendingOwner,uint256 nonce,uint256 validFrom,uint256 deadline",
            describe: (m) => T(`Annullare la cessione del registro all'account ${short(m.pendingOwner)}`, `Cancel handing the registry over to the account ${short(m.pendingOwner)}`) },
          AcceptOwnership: { fields: "address newOwner,uint256 nonce,uint256 validFrom,uint256 deadline", self: "newOwner",
            describe: () => T("Accettare il registro ceduto a questo account", "Accept the registry handed over to this account") },
          // The owner's own corrections only (the drivers sign theirs in their app).
          RecordDocument: { fields: "address signer,bytes32 payloadHash,uint256 nonce,uint256 validFrom,uint256 deadline", self: "signer",
            describe: () => T("Correggere i dati di una bombola (la correzione resta nella sua storia)", "Correct a cylinder's data (the correction stays in its history)") },
          CancelNonces: { fields: "address signer,uint256[] nonces,uint256 nonce,uint256 validFrom,uint256 deadline", self: "signer",
            describe: (m) => T(`Annullare ${count(m.nonces.length, "richiesta firmata", "richieste firmate")} non ancora ${m.nonces.length === 1 ? "inviata" : "inviate"}`,
              `Cancel ${count(m.nonces.length, "signed request", "signed requests")} not sent yet`) },
        },
      },
      contracts: [],
    },
    {
      id: "cartrace",
      name: "CarTrace",
      sites: ["cartrace.chainintegrate.it"],
      signIn: { header: "Ethereum account", statement: (s) => (s === "Sign in to CarTrace."
        ? T("Conferma che sei tu, per accedere a CarTrace.", "Confirm it is you, to sign in to CarTrace.") : null) },
      typed: {
        domain: { name: "MyCarBookServiceRegistry", version: "1" },
        note: T("Con questa conferma autorizzi questa operazione del tuo registro; la registra il servizio CarTrace.", "With this confirmation you authorize this operation of your register; CarTrace's service records it."),
        maxValidity: 7 * 24 * 3600, maxAhead: 10 * 60,
        // The register's owner only, from an administrator's computer (the register checks it too: isAdministrator).
        signer: "admin",
        madeBy: { factory: CAR_FACTORY, check: "isRegistry(address)" },
        chainIds: [MAINNET],
        types: {
          RecordService: { fields: "address signer,bytes32 payloadHash,uint256 nonce,uint256 validFrom,uint256 deadline", self: "signer", active: true,
            describe: () => T("Registra un intervento firmato (o una correzione) nel tuo registro", "Record a signed service (or a correction) in your register") },
          ShareRecordKey: { fields: "address signer,bytes32 recordId,bytes32 wrapHash,uint256 nonce,uint256 validFrom,uint256 deadline", self: "signer",
            describe: () => T("Consegna al proprietario dell'auto la chiave di un intervento", "Give the car's owner the key of a service record") },
          IssueVehicle: { fields: "address signer,bytes32 vehicleId,bytes32 contentHash,bytes32 recordRefHash,uint256 nonce,uint256 validFrom,uint256 deadline", self: "signer", active: true,
            needs: (registry) => [{ contract: CAR_FACTORY, call: "roleOf(address)", returns: "uint8", args: [registry], oneOf: CAR_ISSUER_ROLES }],
            describe: () => T("Emetti il libretto certificato di un'auto", "Issue a car's certified logbook") },
          SetOperator: { fields: "address operator,bool enabled,uint256 nonce,uint256 validFrom,uint256 deadline",
            describe: (m) => Object.assign(m.enabled ? T(`Autorizza il telefono ${short(m.operator)} a registrare per te`, `Authorize the phone ${short(m.operator)} to record for you`)
              : T(`Revoca il telefono ${short(m.operator)}`, `Revoke the phone ${short(m.operator)}`), { sensitive: true }) },
          TransferOwnership: { fields: "address newOwner,uint256 nonce,uint256 validFrom,uint256 deadline",
            describe: (m) => Object.assign(T(`Cedi il registro all'account ${short(m.newOwner)} (effettivo dopo 3 giorni)`, `Hand the register over to the account ${short(m.newOwner)} (effective after 3 days)`), { sensitive: true }) },
          CancelOwnershipTransfer: { fields: "address pendingOwner,uint256 nonce,uint256 validFrom,uint256 deadline",
            describe: () => T("Annulla la cessione del registro", "Cancel handing the register over") },
          AcceptOwnership: { fields: "address newOwner,uint256 nonce,uint256 validFrom,uint256 deadline", self: "newOwner",
            describe: () => T("Ricevi il registro ceduto al tuo account", "Receive the register handed over to your account") },
          CancelNonces: { fields: "address signer,uint256[] nonces,uint256 nonce,uint256 validFrom,uint256 deadline", self: "signer",
            describe: (m) => T(`Annulla ${count(m.nonces.length, "firma", "firme")} non ancora ${m.nonces.length === 1 ? "inviata" : "inviate"}`,
              `Cancel ${count(m.nonces.length, "signature", "signatures")} not sent yet`) },
        },
      },
      contracts: [
        // The clients' cars: the account's own calls, through the account service's relay. `admin`: only from an
        // administrator's computer (offering or receiving a car), so not in an access key's allowed calls either.
        { chainId: MAINNET, address: CAR_VEHICLES, kind: "vehicles", where: T("Libretto delle auto di CarTrace.", "CarTrace's car logbook."), functions: {
          "mint(bytes32,bytes32,bytes)": { needs: (a, account) => [carLimit(account)],
            describe: () => T("Aggiungi un'auto al tuo libretto", "Add a car to your logbook") },
          "updateRecord(bytes32,bytes32,bytes)": { needs: (a, account) => [ownsCar(a[0], account)],
            describe: () => T("Aggiorna la scheda della tua auto", "Update your car's details") },
          "logEntry(bytes32,bytes32,bytes32,bytes)": { needs: (a, account) => [ownsCar(a[0], account)],
            describe: () => T("Aggiungi una voce al libretto della tua auto", "Add an entry to your car's logbook") },
          "offerTransfer(bytes32,address)": { admin: true, needs: (a, account) => [ownsCar(a[0], account)],
            check: (a, account) => (BigInt(a[1]) === 0n || ethers.getAddress(a[1]) === ethers.getAddress(account) || ethers.getAddress(a[1]) === CAR_VEHICLES ? "recipient" : null),
            describe: (a) => Object.assign(T(`Offri la tua auto all'account ${short(a[1])}`, `Offer your car to the account ${short(a[1])}`), { sensitive: true }) },
          "cancelTransferOffer(bytes32)": { needs: (a, account) => [ownsCar(a[0], account)],
            describe: () => T("Annulla l'offerta della tua auto", "Cancel your car's offer") },
          "acceptTransfer(bytes32)": { admin: true,
            needs: (a, account) => [{ contract: CAR_VEHICLES, call: "pendingTransferOf(bytes32)", returns: "address", args: [a[0]], equals: account, reason: "car_not_offered" }, carLimit(account)],
            describe: () => T("Ricevi l'auto offerta al tuo account", "Receive the car offered to your account") },
        } },
      ],
    },
    {
      // Not a project of its own on the app's home but a function of the account ("Account" page), for people's
      // accounts, never a company's: only where ChainIntegrate assigned it by name (`optIn`), and on the phone only for
      // now (`phoneOnly`: the extension does not serve its site). Decided by the maintainer on 2026-12-27.
      id: "cie-link",
      name: "Verifica CIE",
      sites: ["up-cie-link.chainintegrate.it"],
      optIn: true, phoneOnly: true, place: "account",
      badge: CIE_BADGE,
      text: cieText,
      contracts: [
        { chainId: MAINNET, address: CIE_BADGE, kind: "badge", where: T("Verifica dell'identità con la carta.", "Identity verification with the card."), functions: {
          "renounce()": { admin: true, describe: () => Object.assign(T("Rinunciare alla verifica della tua identità: per riaverla dovrai rifarla con la carta.",
            "Cancel your identity verification: to have it again you will need to repeat it with your card."), { sensitive: true }) },
        } },
      ],
    },
    {
      // The reserved area of a brewery's own site: not a ChainIntegrate site (the app allows this exact host,
      // MainActivity's SITE). Only where assigned by name (`optIn`) and on the phone only (`phoneOnly`); it only signs
      // in: no contract, no other signature. Decided by the maintainer on 2026-12-30.
      id: "birra20venti",
      name: "La mia Birra20Venti",
      sites: ["area.birra20ventifidelity.it"],
      optIn: true, phoneOnly: true,
      signIn: { header: "Ethereum account", statement: (s) => (s === "Sign in to La mia Birra20Venti."
        ? T("Conferma che sei tu, per accedere a La mia Birra20Venti.", "Confirm it is you, to sign in to La mia Birra20Venti.") : null) },
      contracts: [],
    },
  ];

  // Selectors of each contract's functions, computed once.
  for (const p of PROJECTS) for (const c of p.contracts) {
    // A function is its description, or { describe, needs, check, admin }.
    for (const [sig, f] of Object.entries(c.functions)) if (typeof f === "function") c.functions[sig] = { describe: f };
    c.iface = new ethers.Interface(Object.keys(c.functions).map((s) => `function ${s}`));
    if (c.address) c.address = ethers.getAddress(c.address);
    if (c.madeBy) c.madeBy.factory = ethers.getAddress(c.madeBy.factory);
  }

  // ---------------------------------------------------------------------------------------------------------
  // Pages.
  // ---------------------------------------------------------------------------------------------------------

  // Only https pages on the project's own host (no port, no other subdomain).
  function projectForOrigin(origin) {
    let u;
    try { u = new URL(String(origin)); } catch (e) { return null; }
    if (u.protocol !== "https:" || u.port || u.origin !== String(origin)) return null;
    return PROJECTS.find((p) => p.sites.includes(u.hostname)) || null;
  }
  const projectById = (id) => PROJECTS.find((p) => p.id === id) || null;
  const mayUse = (project, assigned) => !!project && (Array.isArray(assigned) ? assigned.includes(project.id) : !project.optIn);

  // ---------------------------------------------------------------------------------------------------------
  // Sign-in messages (EIP-4361 as the projects write them).
  // ---------------------------------------------------------------------------------------------------------

  const FIELDS = ["URI", "Version", "Chain ID", "Nonce", "Issued At", "Expiration Time", "Not Before", "Request ID"];

  function parseSignIn(text) {
    if (typeof text !== "string" || text.length > 4000 || /[\u0000-\u0009\u000b-\u001f\u007f​-‏‪-‮⁦-⁩]/.test(text)) return null;
    const lines = text.split("\n");
    const h = /^([a-z0-9.-]+(?::[0-9]+)?) wants you to sign in with your (Ethereum account|Universal Profile):$/.exec(lines[0] || "");
    if (!h) return null;
    let i = 1;
    while (lines[i] === "") i++;
    const address = lines[i++];
    if (!ethers.isAddress(address || "")) return null;
    if (lines[i++] !== "") return null;
    const statement = [];
    while (i < lines.length && lines[i] !== "") statement.push(lines[i++]);
    if (lines[i++] !== "") return null;
    const fields = {}, resources = [];
    for (; i < lines.length; i++) {
      if (lines[i] === "Resources:") {
        for (i++; i < lines.length; i++) { if (!lines[i].startsWith("- ")) return null; resources.push(lines[i].slice(2)); }
        break;
      }
      const m = /^([A-Za-z ]+): (.+)$/.exec(lines[i]);
      if (!m || !FIELDS.includes(m[1]) || m[1] in fields) return null;
      fields[m[1]] = m[2];
    }
    return { domain: h[1], header: h[2], address, statement: statement.join("\n"), fields, resources };
  }

  function message(project, text, { origin, account, chainId }) {
    if (project && project.text) {
      const r = project.text(text, { origin, account, chainId });
      if (r.error) return fail(r.error);
      return { ok: true, project: project.id, kind: "signIn", digest: ethers.hashMessage(text), title: T("Verifica della tua identità", "Your identity verification"), lines: r.lines, needs: [], signer: r.signer };
    }
    if (!project || !project.signIn) return fail("not_in_catalog");
    const m = parseSignIn(text);
    if (!m) return fail("not_sign_in");
    const page = new URL(origin);
    const sameOrigin = (u) => { try { return new URL(u).origin === page.origin; } catch (e) { return false; } };
    if (m.header !== project.signIn.header) return fail("not_sign_in");
    if (m.domain !== page.host) return fail("other_site");
    if (ethers.getAddress(m.address) !== ethers.getAddress(account)) return fail("other_account");
    if (m.fields.URI && !sameOrigin(m.fields.URI)) return fail("other_site");
    if (!m.fields.URI || m.fields.Version !== "1" || !m.fields.Nonce || !m.fields["Issued At"]) return fail("not_sign_in");
    if ("Chain ID" in m.fields && Number(m.fields["Chain ID"]) !== Number(chainId)) return fail("other_network");
    if (!m.resources.every(sameOrigin)) return fail("other_site");
    const exp = m.fields["Expiration Time"] ? Date.parse(m.fields["Expiration Time"]) : null;
    if (exp !== null && (isNaN(exp) || exp < Date.now())) return fail("expired");
    // A message signed now (audit U-06): issued within 15 minutes (computers' clocks differ a little), not valid
    // before a later time, valid for at most 7 days. The projects do not all write an expiry: one written now is
    // the bound for those.
    const iat = Date.parse(m.fields["Issued At"]);
    if (isNaN(iat) || Math.abs(iat - Date.now()) > 15 * 60000) return fail("not_now");
    if (m.fields["Not Before"] !== undefined) { const nbf = Date.parse(m.fields["Not Before"]); if (isNaN(nbf) || nbf > Date.now() + 15 * 60000) return fail("not_now"); }
    // At most 7 days from when it was issued (CarTrace's are exactly 7 days), and so at most 7 days and the 15
    // minutes' clock difference from now.
    if (exp !== null && (exp - iat > 7 * 24 * 3600000 || exp > Date.now() + 7 * 24 * 3600000 + 15 * 60000)) return fail("deadline_too_far");
    const said = project.signIn.statement(m.statement);
    if (!said) return fail("not_in_catalog");
    const lines = [said];
    if (exp) {
      const d = new Date(exp);
      // Later than tomorrow: the day too (CarTrace's sign-in lasts 7 days).
      if (exp - Date.now() > 20 * 3600000) {
        const f = (loc) => d.toLocaleString(loc, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
        lines.push(T(`Valida fino al ${f("it-IT")}.`, `Valid until ${f("en-GB")}.`));
      } else {
        const hm = (loc) => d.toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" });
        lines.push(T(`Valida fino alle ${hm("it-IT")}.`, `Valid until ${hm("en-GB")}.`));
      }
    }
    return { ok: true, project: project.id, kind: "signIn", digest: ethers.hashMessage(text), title: T(`Accesso a ${project.name}`, `Sign in to ${project.name}`), lines, needs: [] };
  }

  // ---------------------------------------------------------------------------------------------------------
  // EIP-712 typed data.
  // ---------------------------------------------------------------------------------------------------------

  const DOMAIN_FIELDS = "string name,string version,uint256 chainId,address verifyingContract";
  const fieldsOf = (list) => (Array.isArray(list) ? list.map((f) => `${f.type} ${f.name}`).join(",") : null);

  function typedData(project, typed, { account, chainId, current } = {}) {
    const spec = project && project.typed;
    if (!spec) return fail("not_in_catalog");
    let t = typed;
    if (typeof t === "string") { try { t = JSON.parse(t); } catch (e) { return fail("typed_data"); } }
    if (!t || typeof t !== "object" || !t.domain || !t.types || !t.message || typeof t.primaryType !== "string") return fail("typed_data");
    const d = t.domain;
    if (d.name !== spec.domain.name || d.version !== spec.domain.version || d.salt !== undefined) return fail("not_in_catalog");
    if (Number(d.chainId) !== Number(chainId) || !spec.chainIds.includes(Number(chainId))) return fail("other_network");
    if (!ethers.isAddress(d.verifyingContract || "")) return fail("typed_data");
    if (Object.keys(d).sort().join() !== "chainId,name,verifyingContract,version") return fail("not_in_catalog");
    if (t.types.EIP712Domain !== undefined && fieldsOf(t.types.EIP712Domain) !== DOMAIN_FIELDS) return fail("not_in_catalog");
    const kind = spec.types[t.primaryType];
    if (!kind) return fail("not_in_catalog");
    // Only the domain and the one declared type: no hidden struct can change what is signed.
    const names = Object.keys(t.types).filter((k) => k !== "EIP712Domain");
    if (names.length !== 1 || names[0] !== t.primaryType || fieldsOf(t.types[t.primaryType]) !== kind.fields) return fail("not_in_catalog");
    let msg, digest;
    try {
      const types = { [t.primaryType]: t.types[t.primaryType] };
      digest = ethers.TypedDataEncoder.hash({ name: d.name, version: d.version, chainId: d.chainId, verifyingContract: d.verifyingContract }, types, t.message);
      msg = ethers.TypedDataEncoder.from(types).visit(t.message, (type, v) => (/^(u?int)/.test(type) ? BigInt(v) : v));
    } catch (e) { return fail("typed_data"); }
    const now = Date.now() / 1000;
    if (msg.deadline !== undefined && Number(msg.deadline) < now) return fail("expired");
    if (msg.deadline !== undefined && spec.maxValidity && Number(msg.deadline) > now + spec.maxValidity) return fail("deadline_too_far");
    // A validity window (version 2): not starting later than a few minutes from now, at most maxValidity long.
    if (msg.validFrom !== undefined) {
      if (spec.maxAhead !== undefined && Number(msg.validFrom) > now + spec.maxAhead) return fail("not_now");
      if (spec.maxValidity && Number(msg.deadline) - Number(msg.validFrom) > spec.maxValidity) return fail("deadline_too_far");
      if (Number(msg.deadline) < Number(msg.validFrom)) return fail("typed_data");
    }
    if (!spec.madeBy) return fail("not_configured");
    // A field that must be the account itself (accepting a registry, the owner's own corrections and cancellations).
    if (kind.self && (!account || !ethers.isAddress(account) || ethers.getAddress(msg[kind.self]) !== ethers.getAddress(account))) return fail("other_account");
    const registry = ethers.getAddress(d.verifyingContract);
    let what, reads = [];
    if (kind.setData) {
      const r = describeSetData(msg, t, current);
      if (r.error) return fail(r.error);
      what = r.lines; reads = r.reads;
    } else what = [kind.describe(msg)];
    const lines = [...what, T(`Registro ${short(registry)}.`, `Registry ${short(registry)}.`)];
    if (msg.deadline !== undefined) {
      const at = new Date(Number(msg.deadline) * 1000);
      const f = (loc) => at.toLocaleString(loc, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
      lines.push(T(`Valida fino al ${f("it-IT")}.`, `Valid until ${f("en-GB")}.`));
    }
    return {
      ok: true, project: project.id, kind: "typedData", digest,
      title: T(`${project.name}: richiesta da firmare`, `${project.name}: a request to sign`),
      lines, note: spec.note || null, signer: spec.signer || null,
      needs: [{ factory: spec.madeBy.factory, check: spec.madeBy.check, address: registry },
        ...(kind.active ? [{ factory: spec.madeBy.factory, check: "isActive(address)", address: registry }] : []),
        ...(kind.needs ? kind.needs(registry, msg) : [])],
      // Values to read from the registry for the precise description, when the caller has not given them yet
      // (UPCatalog.readCurrent, then typedData again with ctx.current).
      reads: current === undefined || current === null ? (reads.length ? [{ address: registry, keys: reads }] : []) : [],
    };
  }

  // ---------------------------------------------------------------------------------------------------------
  // Transactions (the account calls a project's contract; value always 0).
  // ---------------------------------------------------------------------------------------------------------

  // `account`: the account the call is from (its on-chain checks name it).
  function call({ chainId, to, data, value = 0n, account }, project = null) {
    if (!ethers.isAddress(to || "") || !ethers.isHexString(data) || data.length < 10) return fail("payload");
    if (BigInt(value || 0) !== 0n) return fail("value");
    const target = ethers.getAddress(to);
    const selector = data.slice(0, 10).toLowerCase();
    const list = project ? [project] : PROJECTS;
    for (const p of list) for (const c of p.contracts) {
      if (c.chainId !== Number(chainId)) continue;
      if (c.address && c.address !== target) continue;
      const fn = c.iface.getFunction(selector);
      if (!fn) continue;
      let args;
      try { args = c.iface.decodeFunctionData(fn, data); } catch (e) { return fail("payload"); }
      // The call must be exactly the encoding of its arguments (no trailing bytes).
      if (c.iface.encodeFunctionData(fn, args).toLowerCase() !== data.toLowerCase()) return fail("payload");
      const f = c.functions[fn.format("sighash")];
      const needs = c.madeBy ? [{ factory: c.madeBy.factory, check: c.madeBy.check, address: target }] : [];
      if (f.needs || f.check) {
        if (!account || !ethers.isAddress(account)) return fail("other_account");
        const bad = f.check ? f.check(args, account) : null;
        if (bad) return fail(bad);
        if (f.needs) needs.push(...f.needs(args, ethers.getAddress(account)));
      }
      return {
        ok: true, project: p.id, kind: "call", fn: fn.format("sighash"),
        title: T(`${p.name}: operazione`, `${p.name}: operation`),
        lines: [f.describe(args), c.where || T(c.kind === "factory" ? "Contratto del progetto." : `Registro ${short(target)}.`, c.kind === "factory" ? "The project's contract." : `Registry ${short(target)}.`)],
        needs, signer: f.admin ? "admin" : null,
      };
    }
    return fail("not_in_catalog");
  }

  // The current values a description needs (typedData's `reads`), from the registry: { key: value } (lowercase), to
  // pass back as ctx.current. Throws when the network cannot be read.
  async function readCurrent(provider, reads) {
    const out = {};
    for (const r of reads || []) {
      const c = new ethers.Contract(r.address, ["function getDataBatch(bytes32[]) view returns (bytes[])"], provider);
      const vals = await c.getDataBatch(r.keys);
      r.keys.forEach((k, i) => { out[String(k).toLowerCase()] = String(vals[i] || "0x").toLowerCase(); });
    }
    return out;
  }

  // The on-chain checks: each { factory, check: "isRegistry(address)", address } must answer true. false when one
  // answers no (or the contract refuses the question); throws when the network cannot be read, so the caller can
  // try another node or say so.
  // Three kinds: { factory, check, address } must answer true; { contract, call, returns, args } must answer `equals`
  // (an address) or one of `oneOf` (numbers); { kind: "carLimit" } CarTrace's free logbook (carLimitOk).
  // checkNeeds: { ok: true } or { ok: false, reason } (the need's `reason`, else "not_a_project_contract");
  // verifyNeeds: true or false. Both throw when the network cannot be read.
  async function checkNeeds(provider, needs) {
    for (const n of needs || []) {
      let ok = false;
      try {
        if (n.kind === "carLimit") ok = await carLimitOk(provider, n);
        else if (n.factory) {
          const f = new ethers.Contract(n.factory, [`function ${n.check} view returns (bool)`], provider);
          ok = (await f.getFunction(n.check)(n.address)) === true;
        } else {
          const c = new ethers.Contract(n.contract, [`function ${n.call} view returns (${n.returns})`], provider);
          const v = await c.getFunction(n.call)(...n.args);
          if (n.equals !== undefined) ok = ethers.isAddress(v) && ethers.getAddress(v) === ethers.getAddress(n.equals);
          else if (n.oneOf) ok = n.oneOf.includes(Number(v));
        }
      }
      catch (e) { if (e && (e.code === "CALL_EXCEPTION" || e.code === "BAD_DATA")) ok = false; else throw e; }
      if (ok !== true) return { ok: false, reason: n.reason || "not_a_project_contract" };
    }
    return { ok: true };
  }
  const verifyNeeds = async (provider, needs) => (await checkNeeds(provider, needs)).ok;

  // CarTrace's free logbook: fewer than `limit` cars, else an active register of the factory owned by the account.
  // The registers' owners are kept 5 minutes (an owner changes only after a 3-day handover); isActive read each time.
  const registerOwners = new WeakMap(); // provider -> Map(factory -> { at, list: [{ address, owner }] })
  async function carLimitOk(provider, n) {
    const cars = await new ethers.Contract(n.vehicles, ["function balanceOf(address) view returns (uint256)"], provider).balanceOf(n.account);
    if (cars < BigInt(n.limit)) return true;
    const f = new ethers.Contract(n.factory, ["function registryCount() view returns (uint256)", "function registries(uint256,uint256) view returns (address[])",
      "function isActive(address) view returns (bool)"], provider);
    if (!registerOwners.has(provider)) registerOwners.set(provider, new Map());
    const cache = registerOwners.get(provider);
    let known = cache.get(n.factory);
    if (!known || Date.now() - known.at > 5 * 60000) {
      const count = await f.registryCount();
      const addrs = count > 0n ? await f.registries(0, count) : [];
      const list = [];
      for (const a of addrs) {
        let owner = null;
        try { owner = ethers.getAddress(await new ethers.Contract(a, ["function owner() view returns (address)"], provider).owner()); } catch (e) { if (!(e && e.code === "CALL_EXCEPTION")) throw e; }
        list.push({ address: ethers.getAddress(a), owner });
      }
      known = { at: Date.now(), list };
      cache.set(n.factory, known);
    }
    for (const r of known.list) if (r.owner === ethers.getAddress(n.account) && (await f.isActive(r.address)) === true) return true;
    return false;
  }

  // The LSP6 AllowedCalls of an "access" key (shared/relay.js ACCESS_PERMS: CALL, not SUPER_CALL): one entry per
  // function of the catalog, call type CALL (value 0), the contract's address or, for the contracts made by a
  // project's factory (one per client), any address; any interface; the function's selector. CompactBytesArray of
  // 32-byte entries; "0x" when the network has none. The account refuses any other call from that key, whoever
  // sends it (audit A01 / X-01).
  const ANY_ADDRESS = "0xffffffffffffffffffffffffffffffffffffffff";
  function allowedCalls(chainId) {
    const out = [];
    for (const p of PROJECTS) for (const c of p.contracts) {
      if (c.chainId !== Number(chainId)) continue;
      for (const f of Object.keys(c.functions)) {
        if (c.functions[f].admin) continue; // an administrator's only: never an access key's
        const e = ethers.concat(["0x00000002", c.address || ANY_ADDRESS, "0xffffffff", c.iface.getFunction(f).selector]).toLowerCase();
        if (!out.includes(e)) out.push(e);
      }
    }
    return out.length ? ethers.concat(out.flatMap((e) => ["0x0020", e])).toLowerCase() : "0x";
  }

  return { MAINNET, PROJECTS, GCR, allowedCalls, projectForOrigin, projectById, mayUse, parseSignIn, message, typedData, call, verifyNeeds, checkNeeds, readCurrent };
});
