// Takes the pictures on the website, in docs/screenshots and for sharing, from a running server with sample data.
// Usage: npm run build && npm start, then: node scripts/pictures.ts
import { mkdirSync } from "node:fs";
import { chromium, type Page } from "@playwright/test";
import sharp from "sharp";

const base = process.env.APP_URL ?? "http://127.0.0.1:5231";
mkdirSync("public/shots", { recursive: true });
mkdirSync("docs/screenshots", { recursive: true });
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL });
const phone = await browser.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2 });
const laptop = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.5 });
const shot = async (page: Page, name: string, site: string | null, full = false) => {
  if (full) await page.evaluate(async () => { for (const i of document.images) i.loading = "eager"; await Promise.all([...document.images].map((i) => i.decode().catch(() => {}))); });
  await page.waitForTimeout(700);
  const png = await page.screenshot({ fullPage: full, path: `docs/screenshots/${name}.png` });
  if (site) await sharp(png).webp({ quality: 82 }).toFile(`public/shots/${site}.webp`);
};
const sample = async (page: Page) => {
  await page.goto(base);
  await page.getByRole("button", { name: "Try it with sample data" }).click();
  await page.waitForURL("**/app");
  await page.getByRole("link", { name: /Rosa and Jamie/ }).click();
  await page.waitForURL("**/app/w/**");
};

const p = await phone.newPage();
await p.goto(base); await shot(p, "home-phone", null, true);
await sample(p); await shot(p, "day-phone", "day-phone");
await p.getByRole("button", { name: "+20 minutes late" }).click();
await shot(p, "choose-phone", "choose-phone"); await shot(p, "choose-phone-full", null, true);
await p.getByRole("button", { name: /^Tell \d/ }).click(); await shot(p, "told-phone", null, true);
await p.goto(`${p.url().split("#")[0]}#suppliers`);
await p.getByRole("button", { name: /Link and details for Plumbline Films/ }).click(); await shot(p, "suppliers-phone", null, true);
const link = await p.getByLabel("Their link").inputValue();
const s = await phone.newPage(); await s.goto(link); await shot(s, "supplier-phone", "supplier-phone");
await s.getByRole("button", { name: "I can't make this" }).click(); await s.getByLabel(/need to know/).fill("We have to leave at 5:30 for another wedding"); await s.getByRole("button", { name: "Send" }).click(); await s.waitForTimeout(800);
await p.goto(`${p.url().split("#")[0]}#day`); await p.reload(); await p.getByRole("alert").first().waitFor(); await shot(p, "cant-phone", "cant-phone");
await p.goto(`${p.url().split("#")[0]}#plan`); await p.getByRole("button", { name: /Change Cocktail hour/ }).click(); await shot(p, "plan-phone", null, true);

const l = await laptop.newPage();
await l.goto(base); await shot(l, "home-laptop", null, true);
await l.goto(`${base}/sign-up`); await shot(l, "sign-up-laptop", null);
await sample(l); await shot(l, "day-laptop", null, true);
await l.goto(`${l.url().split("#")[0]}#plan`); await shot(l, "plan-laptop", null, true);
await l.goto(`${base}/app/new`); await l.getByRole("button", { name: "Fill in an example" }).click();
await l.getByLabel("Wedding", { exact: true }).fill("Rosa and Jamie"); await shot(l, "new-laptop-full", null, true);
await l.locator(".preview").scrollIntoViewIfNeeded(); await l.evaluate(() => document.querySelector(".preview")!.scrollIntoView()); await shot(l, "new-laptop", "new-laptop");
await l.goto(`${base}/pricing`); await shot(l, "pricing-laptop", null, true);
await l.goto(`${base}/how-it-works`); await shot(l, "how-laptop", null, true);
await l.goto(`${base}/app`); await shot(l, "weddings-laptop", null, true); await l.goto(`${base}/app/history`); await shot(l, "history-laptop", null, true);
const share = await (await browser.newContext({ viewport: { width: 1200, height: 630 } })).newPage();
await share.goto(base); await share.waitForTimeout(500); await share.screenshot({ path: "public/share.png" });
for (const size of [192, 512]) await sharp("brand/favicon.svg", { density: 600 }).resize(size).png().toFile(`public/icon-${size}.png`);
await browser.close();
