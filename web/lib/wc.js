// UP Wallet on a phone, through WalletConnect: an EIP-1193 wallet for a page that needs an address and one signature
// (the invitations page). connect() proposes a session on LUKSO, shown by the page as a link that opens UP Wallet and
// as a QR code; the signature goes over the same session, which the page then closes with close(): nothing is kept.
// The WalletConnect code (lib/vendor/signclient-*.js) loads only when it is needed. As in Cross_Chain's site-ui.js.
(function () {
  "use strict";
  const SRC = "lib/vendor/signclient-2.25.0.min.js";
  const SRI = "sha384-c7w3byL5Bai+XyQvcREtZ7kvdwoPYwG+Rp5DN/jAW59Jy0osp0u/gsgdp4YOsVUJ";
  // ChainIntegrate's project at Reown: a public identifier, the same as in UP Wallet. Reown answers only the
  // domains listed there.
  const PROJECT_ID = "8637086b2116ef7e5999e0fd0bcd147f";
  const CHAIN = "eip155:42"; // LUKSO
  const cancelled = () => Object.assign(new Error("cancelled"), { code: 4001 });
  // UP Wallet's own link: it only brings the app forward (the pairing is the wc: link itself, which it opens too).
  const APP = "upwallet://";

  let loading = null, starting = null;
  function load() {
    if (window.SignClientBundle) return Promise.resolve();
    if (!loading) loading = new Promise((ok, no) => {
      const el = document.createElement("script");
      el.src = SRC; el.integrity = SRI;
      el.onload = ok; el.onerror = () => { loading = null; no(new Error("cannot load WalletConnect")); };
      document.head.appendChild(el);
    });
    return loading;
  }
  const bye = (client, topic) => client.disconnect({ topic, reason: window.SignClientBundle.getSdkError("USER_DISCONNECTED") }).catch(() => { /* already gone */ });
  function start() {
    if (!starting) starting = (async () => {
      await load();
      const { Core, SignClient } = window.SignClientBundle;
      const core = new Core({ projectId: PROJECT_ID, customStoragePrefix: "ci-invites", telemetryEnabled: false });
      // The SDK sends an "INIT" event to Reown's telemetry even with telemetry off: its event client is muted.
      if (core.eventClient) { core.eventClient.init = async () => {}; core.eventClient.sendEvent = async () => ({ ok: true }); }
      const client = await SignClient.init({
        core, projectId: PROJECT_ID, customStoragePrefix: "ci-invites",
        metadata: { name: "ChainIntegrate Account", description: "ChainIntegrate's invitations page", url: location.origin, icons: [location.origin + "/icon-192.png"] },
      });
      // Left by a page closed or reloaded halfway.
      for (const s of client.session.getAll()) bye(client, s.topic);
      return client;
    })().catch((e) => { starting = null; throw e; });
    return starting;
  }

  // onLink(uri): the pairing link is ready. Resolves to { request, close }; rejects with code 4001 when refused in
  // the app or cancelled here. cancel() stops it at any point, a signature being waited for too.
  function connect({ onLink }) {
    let client = null, topic = null, pairing = null, stop, stopped = false;
    const halt = new Promise((_, no) => { stop = no; });
    halt.catch(() => { /* handled where it is raced */ });
    // Back from the app: the relay's socket may have been closed while the page was in the background.
    const onVisible = () => {
      if (document.visibilityState === "visible" && client && !client.core.relayer.connected) client.core.relayer.restartTransport().catch(() => { /* retried by the client */ });
    };
    const close = () => {
      document.removeEventListener("visibilitychange", onVisible);
      if (client && topic) bye(client, topic);
      else if (client && pairing) client.core.pairing.disconnect({ topic: pairing }).catch(() => { /* not paired */ });
      topic = pairing = null;
    };
    const refused = (e) => (e && (e.code === 5000 || e.code === 4001)) || /reject|denied|cancel/i.test((e && e.message) || "") ? cancelled() : e;
    const run = async () => {
      client = await start();
      if (stopped) throw cancelled();
      document.addEventListener("visibilitychange", onVisible);
      const c = await client.connect({ optionalNamespaces: { eip155: { chains: [CHAIN], methods: ["personal_sign"], events: ["accountsChanged"] } } });
      const approval = c.approval();
      approval.then((s) => { if (stopped) bye(client, s.topic); }, () => { /* raced below */ });
      pairing = c.uri.slice(3).split("@")[0];
      if (stopped) { close(); throw cancelled(); }
      onLink(c.uri);
      const session = await approval;
      topic = session.topic;
      const accs = (session.namespaces.eip155 && session.namespaces.eip155.accounts) || [];
      const address = (accs.find((a) => a.startsWith(CHAIN + ":")) || "").split(":")[2];
      if (!/^0x[0-9a-fA-F]{40}$/.test(address || "")) throw Object.assign(new Error("not on LUKSO"), { notOnLukso: true });
      return {
        close,
        request: ({ method, params }) => {
          if (method === "eth_requestAccounts") return Promise.resolve([address]);
          if (method !== "personal_sign") return Promise.reject(new Error("unsupported " + method));
          return Promise.race([halt, client.request({ topic, chainId: CHAIN, request: { method, params } })]).catch((e) => { throw refused(e); });
        },
      };
    };
    return {
      ready: Promise.race([halt, run()]).catch((e) => { close(); throw refused(e); }),
      cancel: () => { stopped = true; stop(cancelled()); close(); },
    };
  }
  window.PhoneWallet = { connect, APP };
})();
