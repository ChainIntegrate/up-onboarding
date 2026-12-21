#!/usr/bin/env node
// The stores' images, made from the guide's screenshots (web/guide/<lang>/, tools/guide-screenshots.js), PNG
// without transparency:
//   docs/store/chrome/<lang>/  the Chrome Web Store: screenshots of 1280x800, the small promotional tile of 440x280
//   docs/store/play/           Google Play: the icon of 512x512 (drawn again from web/icon-192.png's shapes)
//   docs/store/play/<lang>/    the feature graphic of 1024x500 and the phone screenshots (the app's screens)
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
  // Google Play
  const ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192" width="512" height="512">
<rect width="192" height="192" fill="#f7f7f7"/><g fill="#6a8fa0">
<path d="M17 33 h110 l-12 20 h-98 a3 3 0 0 1 -3 -3 v-14 a3 3 0 0 1 3 -3z"/><path d="M17 74 h88 l-12 20 h-76 a3 3 0 0 1 -3 -3 v-14 a3 3 0 0 1 3 -3z"/>
<path d="M155 74 h20 a3 3 0 0 1 3 3 v14 a3 3 0 0 1 -3 3 h-32z"/><path d="M17 116 h64 l-12 20 h-52 a3 3 0 0 1 -3 -3 v-14 a3 3 0 0 1 3 -3z"/>
<path d="M131 116 h44 a3 3 0 0 1 3 3 v14 a3 3 0 0 1 -3 3 h-56z"/></g><path d="M150 16 h17 l-95 163 h-17z" fill="#22b8c9"/></svg>`;
  const PLAY = path.join(ROOT, "docs", "store", "play");
  fs.mkdirSync(PLAY, { recursive: true });
  const pg = await browser.newPage({ viewport: { width: 512, height: 512 } });
  await pg.setContent(`<!doctype html><body style="margin:0">${ICON}</body>`);
  await pg.screenshot({ path: path.join(PLAY, "icon-512.png"), clip: { x: 0, y: 0, width: 512, height: 512 } });
  console.log("docs/store/play/icon-512.png");
  const FEATURE = { it: ["ChainIntegrate Account", "Il tuo accesso ai progetti ChainIntegrate, sul telefono"], en: ["ChainIntegrate Account", "Your access to ChainIntegrate's projects, on your phone"] };
  for (const [lang, [title, text]] of Object.entries(FEATURE)) {
    fs.mkdirSync(path.join(PLAY, lang), { recursive: true });
    await pg.setViewportSize({ width: 1024, height: 500 });
    await pg.setContent(`<!doctype html><style>*{margin:0;box-sizing:border-box}body{font-family:"Segoe UI",Roboto,Helvetica,Arial,sans-serif}
.g{width:1024px;height:500px;display:flex;align-items:center;gap:56px;padding:0 80px;background:linear-gradient(135deg,#ffffff 0%,#dff2f5 100%)}
.g svg{width:220px;height:220px;flex:none;border-radius:44px;box-shadow:0 12px 40px rgba(14,60,70,.18)}b{display:block;font-size:52px;color:#1b1e21}
i{display:block;width:80px;height:6px;background:#22b8c9;border-radius:3px;margin:22px 0}span{font-size:28px;color:#5b6b74;line-height:1.4}</style>
<div class="g">${ICON}<div><b></b><i></i><span></span></div></div>`);
    await pg.evaluate(([a, b]) => { document.querySelector("b").textContent = a; document.querySelector("span").textContent = b; }, [title, text]);
    await pg.locator(".g").screenshot({ path: path.join(PLAY, lang, "feature-1024x500.png") });
    console.log(`docs/store/play/${lang}/feature-1024x500.png`);
    ["app-home", "app-confirm", "app-start", "app-pair"].forEach((n, i) => fs.copyFileSync(path.join(ROOT, "web", "guide", lang, n + ".png"), path.join(PLAY, lang, `phone-${i + 1}.png`)));
  }
  await pg.close();
  await browser.close();
})();
