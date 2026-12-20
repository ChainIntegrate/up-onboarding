// The account's card: who is confirming, as LUKSO and CarTrace show it. "@name#abcd" (the profile's name, the first
// four hex digits of the address after 0x, lower case; "#abcd" alone without a name), the profile's picture, small
// and round (a neutral placeholder without one), and the full address in small type with a copy button. Shared by the
// extension's confirmation window and account page and by the app's signing window and account page.
//
// Name and picture come from the account's LSP3Profile read on the network by ChainIntegrate's service
// (/api/profile/read with card: true): the JSON from the service's IPFS node checked with the VerifiableURI's hash,
// the picture from the same node checked with its own hash and sent as a data: URL, so the windows load no picture
// from the network. The client keeps the last card (its own storage) and shows it at once; the card is read again in
// the background each time, and a window never waits for it: without it, "#abcd" and the address.
//   UPCard.cleanName(name)                     the name as shown: one line, no control or direction characters, at
//                                              most 24 characters (then "…"); "" when none
//   UPCard.tag(name, address)                  "@name#abcd" or "#abcd"
//   UPCard.isPicture(data)                     a data: URL of a PNG, JPEG, WebP or GIF picture within the size limit
//   UPCard.refresh(post, address, cached)      the card read again: { address, name, picture, data } or null (cached
//                                              kept); post(path, body) answers the service's JSON or throws
//   UPCard.render(el, card, labels)            the card drawn into el, as text only (labels: { copy, copied, account })
"use strict";
(function (root, factory) {
  const api = factory(root.ethers || (typeof require === "function" ? require("ethers").ethers : null));
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.UPCard = api;
})(typeof self !== "undefined" ? self : globalThis, function (ethers) {
  const MAX_NAME = 24;
  const MAX_DATA = 280 * 1024; // the service's 200 KB, in base64
  const PICTURE = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/;

  function cleanName(name) {
    if (typeof name !== "string") return "";
    // Control, format (direction marks, zero-width) and separator characters out; spaces collapsed.
    const one = name.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, "").replace(/\s+/g, " ").trim().replace(/^@+/, "");
    const chars = Array.from(one);
    return chars.length > MAX_NAME ? chars.slice(0, MAX_NAME - 1).join("").trimEnd() + "…" : one;
  }
  const short = (address) => String(address).slice(2, 6).toLowerCase();
  const tag = (name, address) => (cleanName(name) ? "@" + cleanName(name) : "") + "#" + short(address);
  const isPicture = (data) => typeof data === "string" && data.length <= MAX_DATA && PICTURE.test(data);

  async function refresh(post, address, cached) {
    const mine = cached && cached.address === address ? cached : null;
    let b;
    try { b = await post("/api/profile/read", { account: address, card: true, have: mine && mine.picture ? mine.picture : undefined }); }
    catch (e) { return null; }
    if (!b || typeof b.account !== "string" || !ethers.isAddress(b.account) || ethers.getAddress(b.account) !== address || b.readable !== true) return null;
    const name = typeof b.name === "string" ? b.name.slice(0, 64) : "";
    if (b.same === true && mine && b.picture === mine.picture) return { address, name, picture: mine.picture, data: mine.data };
    const data = isPicture(b.pictureData) ? b.pictureData : null;
    return { address, name, picture: data && typeof b.picture === "string" ? b.picture : null, data };
  }

  const NS = "http://www.w3.org/2000/svg";
  function placeholder(doc) {
    const s = doc.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "0 0 32 32"); s.setAttribute("class", "upcard-pic upcard-none"); s.setAttribute("aria-hidden", "true");
    const head = doc.createElementNS(NS, "circle"); head.setAttribute("cx", "16"); head.setAttribute("cy", "12.5"); head.setAttribute("r", "5.5");
    const body = doc.createElementNS(NS, "path"); body.setAttribute("d", "M6 27c1.2-5.4 5.2-8 10-8s8.8 2.6 10 8z");
    s.append(head, body);
    return s;
  }
  async function copyText(doc, text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* the older way */ }
    const ta = doc.createElement("textarea");
    ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
    doc.body.appendChild(ta); ta.select();
    let ok = false;
    try { ok = doc.execCommand("copy"); } catch (e) { ok = false; }
    ta.remove();
    return ok;
  }

  function render(el, card, labels = {}) {
    const doc = el.ownerDocument;
    el.textContent = "";
    el.classList.add("upcard");
    if (labels.account) el.title = labels.account;
    if (card && isPicture(card.data)) {
      const img = doc.createElement("img");
      img.className = "upcard-pic"; img.alt = ""; img.decoding = "async";
      img.addEventListener("error", () => img.replaceWith(placeholder(doc)));
      img.src = card.data;
      el.appendChild(img);
    } else el.appendChild(placeholder(doc));
    const text = doc.createElement("span"); text.className = "upcard-text";
    const t = doc.createElement("b"); t.className = "upcard-tag"; t.textContent = tag(card && card.name, card.address);
    const line = doc.createElement("span"); line.className = "upcard-addr";
    const addr = doc.createElement("code"); addr.textContent = card.address;
    const btn = doc.createElement("button"); btn.type = "button"; btn.className = "upcard-copy"; btn.textContent = labels.copy || "Copy";
    btn.addEventListener("click", async (e) => {
      e.preventDefault(); e.stopPropagation();
      if (await copyText(doc, card.address)) { btn.textContent = labels.copied || "Copied"; setTimeout(() => { btn.textContent = labels.copy || "Copy"; }, 1500); }
    });
    line.append(addr, btn);
    text.append(t, line);
    el.appendChild(text);
  }

  return { MAX_NAME, cleanName, tag, isPicture, refresh, render };
});
