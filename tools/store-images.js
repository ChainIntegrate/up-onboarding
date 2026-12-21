#!/usr/bin/env node
// The Chrome Web Store's images for the extension's listing, made from the guide's screenshots (web/guide/<lang>/,
// tools/guide-screenshots.js): screenshots of 1280x800 and the small promotional tile of 440x280, in
// docs/store/chrome/<lang>/. The store wants PNG or JPEG without transparency.
//   node tools/store-images.js
"use strict";
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "docs", "store", "chrome");
const img = (f) => "data:image/png;base64," + fs.readFileSync(path.join(ROOT, f)).toString("base64");
const LOGO = img("web/logo.png");

const SHOTS = {
  it: [
    ["welcome", "Il tuo account ChainIntegrate, nel browser", "Un solo accesso ai progetti ChainIntegrate: GasTrace, CarTrace e gli altri. Senza parole tecniche."],
    ["window-connect", "Colleghi un sito con un clic", "Il sito vede l'indirizzo del tuo account solo dopo che lo hai collegato tu."],
    ["window-request", "Confermi tu, ogni volta", "Ogni richiesta è spiegata in parole semplici, con il sito che la chiede e il tuo account."],
    ["devices", "I tuoi computer e il telefono", "Autorizzi e togli i dispositivi del tuo account; la chiave resta su ciascuno."],
  ],
  en: [
    ["welcome", "Your ChainIntegrate account, in the browser", "One access to ChainIntegrate's projects: GasTrace, CarTrace and the others. No technical words."],
    ["window-connect", "Connect a site with one click", "The site sees your account's address only after you connect it."],
    ["window-request", "You confirm, every time", "Each request is explained in plain words, with the site asking and your account."],
    ["devices", "Your computers and your phone", "Authorize and remove your account's devices; the key stays on each one."],
  ],
};
const CSS = `*{box-sizing:border-box;margin:0}body{font-family:"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:#1b1e21}
.s{width:1280px;height:800px;display:flex;align-items:center;gap:56px;padding:0 72px;background:linear-gradient(135deg,#f7f7f7 0%,#e6f4f6 100%)}
.t{flex:0 0 430px}.t img{height:56px;margin-bottom:40px}.t h1{font-size:42px;line-height:1.15;margin-bottom:22px}.t p{font-size:22px;line-height:1.5;color:#5b6b74}
.t .bar{width:72px;height:5px;background:#22b8c9;border-radius:3px;margin-bottom:26px}
.f{flex:1;display:flex;justify-content:center;align-items:center;height:100%}.f img{max-width:100%;max-height:700px;border-radius:12px;box-shadow:0 14px 48px rgba(14,60,70,.22);background:#fff}
.p{width:440px;height:280px;display:flex;flex-direction:column;justify-content:center;padding:0 36px;background:linear-gradient(135deg,#ffffff 0%,#dff2f5 100%)}
.p img{height:46px;align-self:flex-start;margin-bottom:22px}.p b{font-size:28px}.p span{font-size:17px;color:#5b6b74;margin-top:8px;line-height:1.4}.p i{display:block;width:56px;height:4px;background:#22b8c9;border-radius:2px;margin:14px 0 0}`;

(async () => {
  const browser = await chromium.launch();
  for (const [lang, shots] of Object.entries(SHOTS)) {
    fs.mkdirSync(path.join(OUT, lang), { recursive: true });
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    for (const [i, [name, title, text]] of shots.entries()) {
      await page.setContent(`<!doctype html><style>${CSS}</style><div class="s"><div class="t"><img src="${LOGO}"><div class="bar"></div><h1></h1><p></p></div><div class="f"><img src="${img(`web/guide/${lang}/${name}.png`)}"></div></div>`);
      await page.evaluate(([a, b]) => { document.querySelector("h1").textContent = a; document.querySelector("p").textContent = b; }, [title, text]);
      const file = path.join(OUT, lang, `screenshot-${i + 1}.png`);
      await page.locator(".s").screenshot({ path: file });
      console.log(path.relative(ROOT, file));
    }
    await page.setViewportSize({ width: 440, height: 280 });
    const tag = lang === "it" ? "Il tuo accesso ai progetti ChainIntegrate" : "Your access to ChainIntegrate's projects";
    await page.setContent(`<!doctype html><style>${CSS}</style><div class="p"><img src="${LOGO}"><b>ChainIntegrate Account</b><i></i><span></span></div>`);
    await page.evaluate((s) => { document.querySelector("span").textContent = s; }, tag);
    const tile = path.join(OUT, lang, "promo-440x280.png");
    await page.locator(".p").screenshot({ path: tile });
    console.log(path.relative(ROOT, tile));
    await page.close();
  }
  await browser.close();
})();
