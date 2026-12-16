// The page's side of the "Native" message channel (MainActivity.kt): each call a promise.
//   Native.call(method, args) → result, or throws an Error whose `code` is the activity's error
//   ("cancelled", "no_lock", "no_key", "keystore", "network", "bad_path", "busy", …).
"use strict";
(function () {
  const port = window.Native;
  let next = 1;
  const waiting = new Map();
  if (port) port.onmessage = (ev) => {
    let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
    const w = waiting.get(m.id); if (!w) return;
    waiting.delete(m.id);
    if (m.ok) w.resolve(m.result); else w.reject(Object.assign(new Error(m.error), { code: m.error }));
  };
  function call(method, args = {}) {
    if (!port) return Promise.reject(Object.assign(new Error("no_native"), { code: "no_native" }));
    const id = next++;
    return new Promise((resolve, reject) => { waiting.set(id, { resolve, reject }); port.postMessage(JSON.stringify({ id, method, args })); });
  }
  // The account service through the app (no browser origin, no CORS): { status, body } with body parsed.
  async function post(path, body) {
    const r = await call("post", { path, body: JSON.stringify(body) });
    let parsed = null; try { parsed = JSON.parse(r.body); } catch (e) { parsed = null; }
    return { status: r.status, body: parsed };
  }
  const store = {
    get: async (key) => { const v = await call("get", { key }); return v == null ? null : JSON.parse(v); },
    set: (key, value) => call("set", { key, value: value == null ? null : JSON.stringify(value) }),
  };
  window.App = { call, post, store };
})();
