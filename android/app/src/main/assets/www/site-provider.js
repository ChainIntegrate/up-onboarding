// The provider a ChainIntegrate project's site sees when opened in the app (EIP-1193), announced with EIP-6963 as
// "ChainIntegrate Account", as the extension's provider.js. Injected by SiteActivity.kt at document start, only into
// the catalog's sites (WebViewCompat.addDocumentStartJavaScript with their origins); it holds nothing: every request
// goes to the app ("ChainIntegrateAccountApp" channel, the same origins only), which decides. Nothing is set as
// window.ethereum or window.lukso.
(function () {
  "use strict";
  const port = window.ChainIntegrateAccountApp;
  if (!port) return;
  const listeners = {};
  const waiting = new Map();
  let seq = 0, ready = false, info = null;
  const emit = (event, value) => (listeners[event] || []).slice().forEach((f) => { try { f(value); } catch (e) { /* the page's */ } });
  function rpcError(e) {
    const err = new Error(e && e.message ? String(e.message) : "Request failed");
    err.code = e && Number.isInteger(e.code) ? e.code : -32603;
    return err;
  }
  const provider = Object.freeze({
    isChainIntegrate: true,
    request(args) {
      const method = args && args.method, params = args && args.params;
      if (typeof method !== "string") return Promise.reject(rpcError({ code: -32600, message: "Invalid request" }));
      if (!ready) return Promise.reject(rpcError({ code: 4900, message: "Disconnected" }));
      const id = ++seq;
      return new Promise((resolve, reject) => {
        waiting.set(id, { resolve, reject });
        port.postMessage(JSON.stringify({ kind: "request", id, method, params: params === undefined ? [] : params }));
      });
    },
    on(event, f) { (listeners[event] = listeners[event] || []).push(f); return provider; },
    removeListener(event, f) { listeners[event] = (listeners[event] || []).filter((g) => g !== f); return provider; },
  });
  function announce() {
    if (ready) window.dispatchEvent(new CustomEvent("eip6963:announceProvider", { detail: Object.freeze({ info, provider }) }));
  }
  port.onmessage = (ev) => {
    let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
    if (m.kind === "ready" && !ready && m.info) {
      ready = true;
      info = Object.freeze({ uuid: m.info.uuid, name: m.info.name, icon: m.info.icon, rdns: m.info.rdns });
      announce();
    } else if (m.kind === "response" && waiting.has(m.id)) {
      const w = waiting.get(m.id); waiting.delete(m.id);
      if (m.error) w.reject(rpcError(m.error)); else w.resolve(m.result);
    } else if (m.kind === "event" && typeof m.event === "string") emit(m.event, m.value);
  };
  window.addEventListener("eip6963:requestProvider", announce);
  port.postMessage(JSON.stringify({ kind: "hello" }));
})();
