// Adding a phone to an account with a QR (android/README.md, "Authorizing the phone").
//
// The extension of an administrator asks the service for a pairing (/api/pair, op "open") and shows its link as a
// QR; the phone's app scans it and answers the pairing with its key's address, signed with that key (op "answer");
// the extension, waiting (op "wait"), receives the address. Both show the same 4-digit code, made from the pairing
// and the address: a different key (someone who photographed the QR, an answer changed on the way) gives a
// different code, and the client does not confirm. The authorization itself is the extension's addDevice, as for a
// computer. Shared by the extension, the service and the app:
//   UPPair.link({ base, id, account })   the QR's content: https://account.chainintegrate.it/telefono#pair=…&account=…
//   UPPair.parse(link)                   { id, account, origin } or null
//   UPPair.code(id, address)             the 4 digits, "0000"–"9999"
//   UPPair.answerMessage(id, address)    what the phone signs (personal_sign)
//   UPPair.isId(id)                      32 bytes, hex
//   UPPair.TTL_MS                        how long a pairing lasts (5 minutes)
"use strict";
(function (root, factory) {
  const api = factory(root.ethers || (typeof require === "function" ? require("ethers").ethers : null));
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.UPPair = api;
})(typeof self !== "undefined" ? self : globalThis, function (ethers) {
  const TTL_MS = 5 * 60000;
  const isId = (id) => typeof id === "string" && /^0x[0-9a-f]{64}$/.test(id);
  function link({ base, id, account }) {
    if (!isId(id)) throw new Error("id");
    return new URL("/telefono", base).href + "#pair=" + id + "&account=" + ethers.getAddress(account);
  }
  function parse(text) {
    try {
      const u = new URL(String(text));
      if (u.protocol !== "https:" || u.pathname !== "/telefono") return null;
      const h = new URLSearchParams(u.hash.slice(1));
      const id = h.get("pair"), account = h.get("account");
      if (!isId(id) || !account || !ethers.isAddress(account)) return null;
      return { id, account: ethers.getAddress(account), origin: u.origin };
    } catch (e) { return null; }
  }
  const code = (id, address) => String(BigInt(ethers.solidityPackedKeccak256(["bytes32", "address"], [id, ethers.getAddress(address)])) % 10000n).padStart(4, "0");
  const answerMessage = (id, address) => `ChainIntegrate Account: add this phone\nPairing: ${id}\nKey: ${ethers.getAddress(address)}`;
  return { TTL_MS, isId, link, parse, code, answerMessage };
});
