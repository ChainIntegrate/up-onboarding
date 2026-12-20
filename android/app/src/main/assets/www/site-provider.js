// The provider a ChainIntegrate project's site sees when opened in the app (EIP-1193), announced with EIP-6963 as
// "ChainIntegrate Account", as the extension's provider.js. Injected by SiteActivity.kt at document start, only into
// the catalog's sites (WebViewCompat.addDocumentStartJavaScript with their origins), with the announcement's info
// in place of INFO: it is announced at once (the projects' pages wait about a second for it). It holds nothing:
// every request goes to the app ("ChainIntegrateAccountApp" channel, the same origins only), which decides.
// Nothing is set as window.ethereum or window.lukso.
(function () {
  "use strict";
  const port = window.ChainIntegrateAccountApp;
  if (!port) return;
  const listeners = {};
  const waiting = new Map();
  let seq = 0;
  const info = Object.freeze(/*INFO*/null);
  const ready = !!info;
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
    if (m.kind === "response" && waiting.has(m.id)) {
      const w = waiting.get(m.id); waiting.delete(m.id);
      if (m.error) w.reject(rpcError(m.error)); else w.resolve(m.result);
    } else if (m.kind === "event" && typeof m.event === "string") emit(m.event, m.value);
  };
  window.addEventListener("eip6963:requestProvider", announce);
  announce();

  // Files the page makes itself (a CSV, a PDF: a link to a blob: or data: URL with a download name): a WebView cannot
  // save them, so they go to the app, which saves them into the phone's Download folder (SiteActivity.saveDownload).
  function saveLink(a) {
    const href = a && a.href, name = a && a.getAttribute && a.getAttribute("download");
    if (name === null || name === undefined || typeof href !== "string" || !/^(blob|data):/.test(href)) return false;
    fetch(href).then((r) => r.blob()).then((b) => new Promise((resolve) => {
      const fr = new FileReader();
      fr.onload = () => resolve({ type: b.type || "application/octet-stream", data: String(fr.result).split(",")[1] || "" });
      fr.readAsDataURL(b);
    })).then((f) => port.postMessage(JSON.stringify({ kind: "download", name: name || "download", type: f.type, data: f.data }))).catch(() => {});
    return true;
  }
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () { if (!saveLink(this)) return click.call(this); };
  document.addEventListener("click", (ev) => {
    const a = ev.target && ev.target.closest ? ev.target.closest("a[download]") : null;
    if (a && saveLink(a)) ev.preventDefault();
  }, true);
})();
