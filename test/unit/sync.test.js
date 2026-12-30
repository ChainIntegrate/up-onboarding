"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { execFileSync } = require("child_process");
const path = require("path");

test("the shared files' copies are the same as their sources", () => {
  assert.doesNotThrow(() => execFileSync(process.execPath, [path.join(__dirname, "../../tools/sync-shared.js"), "--check"], { stdio: "pipe" }));
});
