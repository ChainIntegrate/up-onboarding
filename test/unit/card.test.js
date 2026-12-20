// The account's card (shared/card.js): "@name#abcd", the name as text, the picture's checks, the card read again.
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const C = require("../../shared/card.js");

const A = "0xC335aFd1d95fA790DE419e9BCe482d9B8BC1D773";
const PNG = "data:image/png;base64,iVBORw0KGgo=";

test("tag: the name and the first four hex digits, lower case; without a name, #abcd only", () => {
  assert.strictEqual(C.tag("rossi-srl", A), "@rossi-srl#c335");
  assert.strictEqual(C.tag("", A), "#c335");
  assert.strictEqual(C.tag(null, A), "#c335");
  assert.strictEqual(C.tag("@@mario", A), "@mario#c335");
});

test("cleanName: one line, no control or direction characters, truncated", () => {
  assert.strictEqual(C.cleanName("a\u202Eb\u200Bc\n  d\u0007"), "abc d");
  assert.strictEqual(C.cleanName("   "), "");
  const long = C.cleanName("x".repeat(60));
  assert.strictEqual(Array.from(long).length, C.MAX_NAME);
  assert.ok(long.endsWith("…"));
  assert.strictEqual(C.cleanName('<b>"Rossi"</b>'), '<b>"Rossi"</b>', "HTML characters stay text (shown with textContent)");
});

test("isPicture: only data: URLs of PNG, JPEG, WebP, GIF, within the size", () => {
  assert.ok(C.isPicture(PNG));
  assert.ok(C.isPicture("data:image/jpeg;base64,/9j/4AAQ"));
  assert.ok(!C.isPicture("https://ipfs.chainintegrate.it/ipfs/bafy"));
  assert.ok(!C.isPicture("data:image/svg+xml;base64,PHN2Zz4="));
  assert.ok(!C.isPicture("data:text/html;base64,PGI+"));
  assert.ok(!C.isPicture('data:image/png;base64,AA"onerror="x'));
  assert.ok(!C.isPicture("data:image/png;base64," + "A".repeat(300 * 1024)));
});

test("refresh: the card read again, the kept picture reused, any failure null", async () => {
  const asked = [];
  const post = (answer) => async (path, body) => { asked.push([path, body]); if (answer instanceof Error) throw answer; return answer; };
  let c = await C.refresh(post({ account: A, readable: true, name: "rossi-srl", picture: "ipfs://bafy1", pictureData: PNG }), A, null);
  assert.deepStrictEqual(c, { address: A, name: "rossi-srl", picture: "ipfs://bafy1", data: PNG });
  assert.deepStrictEqual(asked[0], ["/api/profile/read", { account: A, card: true, have: undefined }]);
  c = await C.refresh(post({ account: A, readable: true, name: "rossi-srl", picture: "ipfs://bafy1", same: true }), A, c);
  assert.strictEqual(c.data, PNG, "the same picture: the kept bytes");
  assert.strictEqual(asked[1][1].have, "ipfs://bafy1");
  c = await C.refresh(post({ account: A, readable: true, name: "", picture: null }), A, c);
  assert.deepStrictEqual(c, { address: A, name: "", picture: null, data: null }, "the picture removed from the profile");
  c = await C.refresh(post({ account: A, readable: true, name: "x", picture: "ipfs://bafy2", pictureData: "data:image/svg+xml;base64,PHN2Zz4=" }), A, null);
  assert.strictEqual(c.data, null, "a picture of another kind is not kept");
  assert.strictEqual(await C.refresh(post(new Error("offline")), A, null), null);
  assert.strictEqual(await C.refresh(post({ account: A, readable: false }), A, null), null, "the profile not readable: the kept card stays");
  assert.strictEqual(await C.refresh(post({ account: "0x" + "11".repeat(20), readable: true, name: "x" }), A, null), null, "another account's answer");
});
