// Shared bits of the pages: the language (Italian or English: ?lang= in a link, else the toggle's choice kept in
// this browser, else the browser's own; the toggle drops ?lang= from the address, so a reload keeps the choice), long notes folded to three lines with "Read more",
// a "show" button (an eye) in each password field, and file fields with a button in the page's language (the browser's
// own says "Choose File" in its language).
(function () {
  "use strict";
  const LANG_KEY = "uponboarding.lang";
  const T = {
    it: { more: "Leggi tutto", less: "Riduci", show: "Mostra la password", hide: "Nascondi la password", file: "Scegli il file", image: "Scegli un'immagine", none: "Nessun file scelto" },
    en: { more: "Read more", less: "Show less", show: "Show the password", hide: "Hide the password", file: "Choose the file", image: "Choose an image", none: "No file chosen" },
  };
  const lang = () => (document.documentElement.lang === "en" ? "en" : "it");
  const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* not kept */ } };

  function initialLang() {
    const q = new URLSearchParams(location.search).get("lang");
    if (q === "it" || q === "en") return q;
    const v = get(LANG_KEY);
    if (v === "it" || v === "en") return v;
    return /^it\b/i.test(navigator.language || "") ? "it" : "en";
  }
  const saveLang = (l) => {
    set(LANG_KEY, l);
    try { const u = new URL(location.href); if (u.searchParams.has("lang")) { u.searchParams.delete("lang"); history.replaceState(history.state, "", u.pathname + u.search + u.hash); } } catch (e) { /* the address stays */ }
  };

  function clampNotes({ root = document, min = 280 } = {}) {
    const s = document.createElement("style");
    s.textContent = `.ui-clamp:not(.ui-open) { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; margin-bottom: 4px; }
.panel, .panel * { overflow-wrap: anywhere; } .panel { min-width: 0; }
.ui-more { width: auto !important; margin: 0 0 12px !important; padding: 0 !important; background: none !important; color: var(--accent) !important; font-size: 12.5px !important; font-weight: 600; }`;
    document.head.appendChild(s);
    const notes = [...root.querySelectorAll(".panel .note[data-i18n-html], .panel .note[data-i18n]")];
    const refresh = () => {
      for (const n of notes) {
        let b = n.nextElementSibling && n.nextElementSibling.classList.contains("ui-more") ? n.nextElementSibling : null;
        if ((n.textContent || "").length <= min) { n.classList.remove("ui-clamp"); if (b) b.hidden = true; continue; }
        n.classList.add("ui-clamp");
        if (!b) {
          b = document.createElement("button"); b.type = "button"; b.className = "ui-more";
          b.addEventListener("click", () => { n.classList.toggle("ui-open"); b.textContent = T[lang()][n.classList.contains("ui-open") ? "less" : "more"]; });
          n.insertAdjacentElement("afterend", b);
        }
        b.hidden = false;
        b.textContent = T[lang()][n.classList.contains("ui-open") ? "less" : "more"];
      }
    };
    new MutationObserver(() => setTimeout(refresh, 0)).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    refresh();
  }

  // ---- password fields: a button with an eye after each, showing or hiding the characters; the field goes back to
  // hidden when the page shows another screen (hideAll) and its label follows the page's language.
  const NS = "http://www.w3.org/2000/svg";
  const eye = (open) => {
    const s = document.createElementNS(NS, "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true");
    s.setAttribute("fill", "none"); s.setAttribute("stroke", "currentColor"); s.setAttribute("stroke-width", "2"); s.setAttribute("stroke-linecap", "round");
    const p = document.createElementNS(NS, "path"); p.setAttribute("d", "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z");
    const c = document.createElementNS(NS, "circle"); c.setAttribute("cx", "12"); c.setAttribute("cy", "12"); c.setAttribute("r", "3");
    s.append(p, c);
    if (!open) { const l = document.createElementNS(NS, "path"); l.setAttribute("d", "M3 3l18 18"); s.append(l); }
    return s;
  };
  let styled = false;
  function style() {
    if (styled) return; styled = true;
    const s = document.createElement("style");
    s.textContent = `.ui-pw { position: relative; display: block; }
.ui-pw > input { padding-right: 46px !important; }
button.ui-pw-btn { position: absolute; right: 4px; top: 50%; transform: translateY(-50%); width: 38px !important; height: 34px; margin: 0 !important; padding: 0 !important; background: none !important; border: 0 !important; color: var(--text-dim, #5b6b74) !important; cursor: pointer; display: flex; align-items: center; justify-content: center; }
button.ui-pw-btn:focus-visible { outline: 2px solid var(--brand, #22b8c9); border-radius: 6px; }
button.ui-pw-btn svg { width: 20px; height: 20px; }
.ui-file-input { position: absolute !important; width: 1px !important; height: 1px !important; opacity: 0; pointer-events: none; }
.ui-file { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
button.ui-file-btn { width: auto !important; margin: 0 !important; padding: 9px 14px !important; background: var(--chip, #e8eef1) !important; color: var(--text, #1b1e21) !important; border: 1px solid var(--border, #dde3e6) !important; border-radius: 6px; font-weight: 600; font-size: 13px; cursor: pointer; }
.ui-file-name { font-size: 12.5px; color: var(--text-dim, #5b6b74); overflow-wrap: anywhere; }`;
    document.head.appendChild(s);
  }
  const pwButtons = [];
  function label(b) { const shown = b.ui.input.type === "text"; b.textContent = ""; b.append(eye(!shown)); b.title = T[lang()][shown ? "hide" : "show"]; b.setAttribute("aria-label", b.title); b.setAttribute("aria-pressed", String(shown)); }
  function passwordToggles(root = document) {
    style();
    for (const input of root.querySelectorAll('input[type="password"]')) {
      if (input.dataset.uiPw) continue;
      input.dataset.uiPw = "1";
      const wrap = document.createElement("span"); wrap.className = "ui-pw";
      input.parentNode.insertBefore(wrap, input); wrap.appendChild(input);
      const b = document.createElement("button"); b.type = "button"; b.className = "ui-pw-btn"; b.ui = { input };
      b.addEventListener("click", () => { input.type = input.type === "password" ? "text" : "password"; label(b); input.focus(); });
      wrap.appendChild(b); label(b); pwButtons.push(b);
    }
  }
  function hidePasswords() { for (const b of pwButtons) if (b.ui.input.type !== "password") { b.ui.input.type = "password"; label(b); } }

  // ---- file fields: the browser's own button hidden, a button in the page's language and the chosen file's name.
  // kind "image" (data-ui-file="image") says "Choose an image"; noName: no name shown (the page shows a preview).
  const files = [];
  function fileLabel(f) { f.btn.textContent = T[lang()][f.kind]; f.name.textContent = f.input.files && f.input.files[0] ? f.input.files[0].name : f.noName ? "" : T[lang()].none; }
  function fileButtons(root = document) {
    style();
    for (const input of root.querySelectorAll('input[type="file"]')) {
      if (input.dataset.uiFile) continue;
      const kind = input.dataset.uiFileKind === "image" ? "image" : "file";
      input.dataset.uiFile = "1"; input.classList.add("ui-file-input"); input.tabIndex = -1;
      const row = document.createElement("div"); row.className = "ui-file";
      const btn = document.createElement("button"); btn.type = "button"; btn.className = "ui-file-btn";
      const name = document.createElement("span"); name.className = "ui-file-name";
      const f = { input, btn, name, kind, noName: input.dataset.uiFileName === "none" };
      btn.addEventListener("click", () => input.click());
      input.addEventListener("change", () => fileLabel(f));
      row.append(btn, name); input.insertAdjacentElement("afterend", row);
      files.push(f); fileLabel(f);
    }
  }
  // After the page empties a file field itself (input.value = ""): the names shown again.
  const refreshFiles = () => files.forEach(fileLabel);
  new MutationObserver(() => setTimeout(() => { pwButtons.forEach(label); refreshFiles(); }, 0)).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });

  window.SiteUI = { initialLang, saveLang, clampNotes, passwordToggles, hidePasswords, fileButtons, refreshFiles };
})();
