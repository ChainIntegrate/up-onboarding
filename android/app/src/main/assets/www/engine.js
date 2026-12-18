// The requests of a project's site opened in the app (SiteActivity.kt), answered as the extension's background.js
// answers them: only a site of the catalog (shared/catalog.js), by the origin Android gives, not the page's word;
// reading the network through the account service's /api/rpc (ChainIntegrate's node stays on the server), LUKSO's
// public node when it does not answer (MainActivity's "rpc"); the account's address only to a site the owner
// connected; signatures and operations checked against the catalog first (what is not in it is refused here).
// This page has no network of its own: it asks the native side ("Native" channel, native.js).
//   Engine.request({ id, origin, method, params }) → answers through Native "siteReply" { id, result | error }
"use strict";
(function () {
  const LANG = /^it\b/i.test(navigator.language || "") ? "it" : "en";
  const T = {
    it: { connectTitle: (p) => `Collegare ${p} al tuo account?`, connectText: (p, h) => `${p} (${h}) vedrà l'indirizzo del tuo account ChainIntegrate. Collega solo un sito che hai aperto tu.`,
      ok: "Collega", cancel: "Annulla" },
    en: { connectTitle: (p) => `Connect ${p} to your account?`, connectText: (p, h) => `${p} (${h}) will see your ChainIntegrate account's address. Connect only a site you opened yourself.`,
      ok: "Connect", cancel: "Cancel" },
  }[LANG];
  const CHAIN = { lukso: 42, "lukso-testnet": 4201 };
  const ERR = {
    rejected: { code: 4001, message: "The request was cancelled." },
    unauthorized: { code: 4100, message: "Connect ChainIntegrate Account to this site first (eth_requestAccounts)." },
    noAccount: { code: 4100, message: "ChainIntegrate Account has no account on this phone yet." },
    unsupported: { code: 4200, message: "ChainIntegrate Account does not support this method." },
    chain: { code: 4902, message: "ChainIntegrate Account works only on its account's network." },
    network: { code: -32603, message: "The network cannot be read now." },
  };
  const refused = (reason) => ({ code: 4100, message: `Not allowed by ChainIntegrate Account (${reason}).` });
  const READ = new Set(["eth_blockNumber", "eth_call", "eth_estimateGas", "eth_gasPrice", "eth_feeHistory", "eth_maxPriorityFeePerGas",
    "eth_getBalance", "eth_getCode", "eth_getStorageAt", "eth_getTransactionCount", "eth_getTransactionByHash", "eth_getTransactionReceipt",
    "eth_getBlockByNumber", "eth_getBlockByHash", "eth_getLogs"]);

  // What the signing window will check again, checked here first: a request outside the catalog is refused at once.
  function precheck(project, account, chainId, origin, method, params) {
    const same = (a) => typeof a === "string" && ethers.isAddress(a) && ethers.getAddress(a) === account;
    if (method === "personal_sign") {
      const [data, address] = params;
      if (!same(address)) return { error: refused("other_account") };
      let text;
      try { text = ethers.isHexString(data) ? ethers.toUtf8String(data) : String(data); } catch (e) { return { error: refused("not_text") }; }
      const r = UPCatalog.message(project, text, { origin, account, chainId });
      return r.ok ? { ok: true } : { error: refused(r.error) };
    }
    if (method === "eth_signTypedData_v4") {
      const [address, typed] = params;
      if (!same(address)) return { error: refused("other_account") };
      let t = typed;
      try { if (typeof t === "string") t = JSON.parse(t); } catch (e) { return { error: refused("typed") }; }
      const r = UPCatalog.typedData(project, t, { account, chainId });
      return r.ok ? { ok: true } : { error: refused(r.error) };
    }
    if (method === "eth_sendTransaction") {
      const tx = Object.assign({}, params[0] || {});
      if (!same(tx.from)) return { error: refused("other_account") };
      if (tx.data === undefined && tx.input !== undefined) tx.data = tx.input;
      let value;
      try { value = BigInt(tx.value || 0); } catch (e) { return { error: refused("value") }; }
      const r = UPCatalog.call({ chainId, to: tx.to, data: tx.data, value, account }, project);
      return r.ok ? { ok: true } : { error: refused(r.error) };
    }
    return { error: ERR.unsupported };
  }

  async function answer(m) {
    const project = UPCatalog.projectForOrigin(m.origin);
    if (!project) return { error: refused("site") };
    // A project ChainIntegrate did not assign to the account (the home does not show it; the relay refuses it too).
    const assigned = await App.store.get("projects");
    if (Array.isArray(assigned) && !assigned.includes(project.id)) return { error: refused("project_not_assigned") };
    const method = m.method, params = Array.isArray(m.params) ? m.params : [];
    const acc = await App.store.get("account");
    const network = acc && acc.up && CHAIN[acc.network] ? acc.network : "lukso";
    const chainId = CHAIN[network];
    if (method === "eth_chainId") return { result: "0x" + chainId.toString(16) };
    if (method === "net_version") return { result: String(chainId) };
    if (READ.has(method)) {
      try { return await App.call("rpc", { method, params, network }); } catch (e) { return { error: ERR.network }; }
    }
    if (method === "wallet_switchEthereumChain") return params[0] && Number(params[0].chainId) === chainId ? { result: null } : { error: ERR.chain };
    const account = acc && acc.up && ethers.isAddress(acc.up) ? ethers.getAddress(acc.up) : null;
    const sites = (await App.store.get("sites")) || {};
    const connected = !!account && sites[m.origin] && sites[m.origin].account === account;
    if (method === "eth_accounts") return { result: connected ? [account] : [] };
    if (!account) return { error: ERR.noAccount };
    if (method === "eth_requestAccounts") {
      if (connected) return { result: [account] };
      const yes = await App.call("confirm", { title: T.connectTitle(project.name), text: T.connectText(project.name, new URL(m.origin).host), ok: T.ok, cancel: T.cancel });
      if (!yes) return { error: ERR.rejected };
      sites[m.origin] = { account, at: new Date().toISOString() };
      await App.store.set("sites", sites);
      return { result: [account] };
    }
    if (!connected) return { error: ERR.unauthorized };
    const pre = precheck(project, account, chainId, m.origin, method, params);
    if (pre.error) return pre;
    // The signing window (SignerActivity: signer.html) describes it again, checks it, asks for the fingerprint, answers.
    return App.call("sign", { request: { origin: m.origin, method, params, project: project.id, account, chainId, network } });
  }

  window.Engine = {
    async request(m) {
      let r;
      try { r = await answer(m); } catch (e) { r = { error: { code: -32603, message: String(e && e.message || e).slice(0, 200) } }; }
      await App.call("siteReply", { id: m.id, ...r });
    },
  };
})();
