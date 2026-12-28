#!/usr/bin/env node
// E-mail alerts for the account service, through the same mailbox as Cross_Chain's relayer monitor.
//
//   node alert.js failed <unit>   the service stopped and systemd gave up restarting it (OnFailure=)
//   node alert.js check           every 10 minutes (up-onboarding-creator-check.timer): the service answers,
//                                 the gas wallet is above its floor, no code is left in "review" or "creating",
//                                 the nightly backup is there, no deleted account's files are left after a day;
//                                 an e-mail for each sign-in to the invitations page (admin.jsonl, audit U-02);
//                                 an e-mail when a problem appears, when it lasts (every 6 hours), and when
//                                 it is solved
//   node alert.js test            a test e-mail
//
// SMTP settings from the environment (EnvironmentFile=/etc/up-onboarding/smtp.env), as in Cross_Chain:
// SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS, SMTP_FROM, NOTIFICATION_EMAIL.
// The service's configuration from CREATOR_CONFIG, as for creator.js. ALERT_OUTBOX=<file>: the e-mails are
// appended to that file instead of being sent (tests).
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const { ethers } = require("ethers");
globalThis.ethers = ethers;
const { loadConfig } = require("./creator.js");

const REMIND_HOURS = 6;

async function sendMail(subject, text) {
  const env = process.env;
  if (env.ALERT_OUTBOX) { fs.appendFileSync(env.ALERT_OUTBOX, JSON.stringify({ subject: `[up-onboarding] ${subject}`, text }) + "\n"); console.log(`e-mail (outbox): ${subject}`); return; }
  for (const k of ["SMTP_HOST", "SMTP_USER", "SMTP_PASS", "SMTP_FROM", "NOTIFICATION_EMAIL"]) if (!env[k]) throw new Error(`missing ${k} in the environment`);
  const nodemailer = require("nodemailer");
  const t = nodemailer.createTransport({
    host: env.SMTP_HOST, port: Number(env.SMTP_PORT || 465), secure: String(env.SMTP_SECURE || "true") === "true",
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  });
  await t.sendMail({ from: env.SMTP_FROM, to: env.NOTIFICATION_EMAIL, subject: `[up-onboarding] ${subject}`, text });
  console.log(`e-mail sent: ${subject}`);
}

// What is wrong now: [] when everything is fine.
async function problems(cfg) {
  const out = [];
  try {
    const r = await fetch(`http://${cfg.host}:${cfg.port}/api/health`, { signal: AbortSignal.timeout(10000) });
    const b = await r.json();
    if (!r.ok || !b.ok) out.push(`The service answers ${r.status} at /api/health.`);
  } catch (e) { out.push(`The service does not answer at http://${cfg.host}:${cfg.port}/api/health (${e.message}).`); }
  try {
    const provider = new ethers.JsonRpcProvider(cfg.rpc, cfg.chainId, { staticNetwork: true, cacheTimeout: -1 });
    const w = new ethers.Wallet(fs.readFileSync(cfg.gasKeyFile, "utf8").trim());
    const id = Number(await provider.send("eth_chainId", []));
    if (id !== cfg.chainId) out.push(`The node ${cfg.rpcHost} answers chain id ${id}, the configuration says ${cfg.chainId}: wrong node or network.`);
    const balance = await provider.getBalance(w.address);
    // The floor plus about ten creations: time to top it up before the service starts refusing.
    if (balance < ethers.parseEther(cfg.minBalance) + ethers.parseEther("0.1")) out.push(`The gas wallet ${w.address} has ${ethers.formatEther(balance)} (${cfg.network}): top it up, the service refuses creations under ${cfg.minBalance}.`);
  } catch (e) { out.push(`The network (node ${cfg.rpcHost}) cannot be read: ${e.shortMessage || e.message}.`); }
  try {
    const day = new Date().toISOString().slice(0, 10);
    const n = fs.readFileSync(path.join(cfg.dataDir, "relay.jsonl"), "utf8").split("\n").filter((l) => l.includes(`"at":"${day}`)).length;
    if (n >= cfg.maxRelayPerDay) out.push(`The relay reached its daily cap (${n} of ${cfg.maxRelayPerDay}): operations are refused until tomorrow. If it is not expected, look at relay.jsonl.`);
  } catch (e) { if (e.code !== "ENOENT") out.push(`The relay log cannot be read: ${e.message}.`); }
  // The nightly copy (up-onboarding-backup.timer), once its folder exists: the latest no older than 26 hours.
  try {
    if (fs.existsSync(cfg.backupDir)) {
      const copies = fs.readdirSync(cfg.backupDir).filter((f) => /^up-onboarding-\d{4}-\d{2}-\d{2}\.tar\.gz$/.test(f)).sort();
      const last = copies.length ? fs.statSync(path.join(cfg.backupDir, copies[copies.length - 1])).mtimeMs : 0;
      if (Date.now() - last > 26 * 3600000) out.push(`No backup of the service's data in the last 26 hours (${cfg.backupDir}): look at "sudo journalctl -u up-onboarding-backup -n 20".`);
    }
  } catch (e) { out.push(`The backups cannot be read: ${e.message}.`); }
  try {
    const invites = JSON.parse(fs.readFileSync(path.join(cfg.dataDir, "invites.json"), "utf8"));
    const stuck = Object.values(invites).filter((i) => i.state === "review" || (i.state === "creating" && Date.now() - Date.parse(i.startedAt || 0) > 15 * 60000));
    for (const i of stuck) out.push(`Code ${i.id} (${i.note || "no note"}) is "${i.state}"${i.tx ? `, transaction ${i.tx}` : ""}${i.up ? `, account ${i.up}` : ""}: check it with "node creator.js invites".`);
  } catch (e) { if (e.code !== "ENOENT") out.push(`The codes cannot be read: ${e.message}.`); }
  // An account deleted by its owner whose data or files are not all removed yet (creator.js finishDeletions).
  try {
    const late = Object.values(JSON.parse(fs.readFileSync(path.join(cfg.dataDir, "deletions.json"), "utf8"))).filter((d) => Date.now() - Date.parse(d.at) > 24 * 3600000);
    if (late.length) out.push(`${late.length} deleted account(s) whose files are not all removed after a day: look at "sudo journalctl -u up-onboarding-creator | grep deletion".`);
  } catch (e) { if (e.code !== "ENOENT") out.push(`The deletions cannot be read: ${e.message}.`); }
  return out;
}

async function main() {
  const [cmd, unit] = process.argv.slice(2);
  if (cmd === "test") return sendMail("test", `A test e-mail from the account service on ${os.hostname()}.`);
  if (cmd === "failed") {
    return sendMail(`the service is down (${unit || "up-onboarding-creator"})`,
      `The account service stopped on ${os.hostname()} and systemd gave up restarting it: clients cannot create or change their accounts.\n\n` +
      `Look at the log:\n  sudo journalctl -u ${unit || "up-onboarding-creator"} -n 50 --no-pager\n\nStart it again once fixed:\n  sudo systemctl restart up-onboarding-creator`);
  }
  if (cmd === "check") {
    const cfg = loadConfig();
    const stateFile = path.join(cfg.dataDir, "alert-state.json");
    let state = {};
    try { state = JSON.parse(fs.readFileSync(stateFile, "utf8")); } catch (e) { /* first run */ }
    // Sign-ins to the invitations page since the last check: one e-mail listing them.
    const seen = Number(state.adminSeen || 0);
    let admin = [];
    try { admin = fs.readFileSync(path.join(cfg.dataDir, "admin.jsonl"), "utf8").split("\n").filter(Boolean); } catch (e) { if (e.code !== "ENOENT") console.error(e.message); }
    const fresh = admin.slice(Math.min(seen, admin.length)).map((l) => { try { return JSON.parse(l); } catch (e) { return null; } }).filter((x) => x && x.event === "signin");
    if (fresh.length) {
      await sendMail("sign-in to the invitations page", `On ${os.hostname()} (${cfg.network}), the invitations page was opened:\n\n` +
        fresh.map((x) => `- ${x.at}: ${x.operator}${x.key && x.key !== x.operator ? ` (key ${x.key})` : ""}`).join("\n") +
        `\n\nIf it was not you or a colleague, remove the address from "operators" in the configuration and restart the service.\n`);
    }
    const adminSeen = admin.length;
    const now = await problems(cfg);
    const key = now.join("\n");
    const due = key && (key !== state.key || Date.now() - (state.sentAt || 0) > REMIND_HOURS * 3600000);
    if (due) {
      await sendMail(key === state.key ? "still a problem" : "a problem", `On ${os.hostname()}, account service (${cfg.network}):\n\n- ${now.join("\n- ")}\n`);
      state = { key, sentAt: Date.now() };
    } else if (!key && state.key) {
      await sendMail("solved", `On ${os.hostname()}, the account service (${cfg.network}) is fine again. It was:\n\n- ${state.key.split("\n").join("\n- ")}\n`);
      state = {};
    } else {
      console.log(key ? "problem already reported" : "all good");
    }
    state.adminSeen = adminSeen;
    const tmp = stateFile + ".tmp"; fs.writeFileSync(tmp, JSON.stringify(state), { mode: 0o600 }); fs.renameSync(tmp, stateFile);
    return;
  }
  console.error("usage: alert.js check | failed <unit> | test");
  process.exit(2);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
