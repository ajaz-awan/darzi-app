// Phone-style checks with Playwright (mobile emulation, fake microphone).
import { createRequire } from "node:module";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const base = process.env.BASE || "http://localhost:3100/";
const b = await chromium.launch({ args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });
const ctx = await b.newContext({ ...devices["Pixel 7"], permissions: ["microphone"] });
const p = await ctx.newPage();
p.on("dialog", (d) => d.accept());
const errs = [];
p.on("pageerror", (e) => errs.push(String(e)));
const ok = (name, cond) => { console.log((cond ? "PASS " : "FAIL ") + name); if (!cond) process.exitCode = 1; };

await p.goto(base);
await p.getByText("ابھی کوئی آرڈر نہیں").waitFor();
// manifest + icons
const man = await (await ctx.request.get(base + "manifest.json")).json();
ok("manifest standalone + icons", man.display === "standalone" && man.icons.length === 4);
for (const i of man.icons) ok("icon " + i.sizes, (await ctx.request.get(base + i.src.slice(1))).ok());

// create order with a voice note
await p.getByRole("button", { name: "نیا آرڈر" }).first().click();
await p.locator("#nm").fill("اسلم");
await p.getByRole("button", { name: "ہدایات ریکارڈ کریں" }).click();
await p.waitForTimeout(1500);
await p.getByRole("button", { name: "ریکارڈنگ بند کریں" }).click({ force: true });
await p.waitForSelector("audio");
ok("voice recorded and player shown", (await p.locator("audio").count()) === 1);
await p.locator("#tt").fill("3000");
await p.getByRole("button", { name: "محفوظ کریں" }).click();
await p.waitForSelector(".row");

// open order, voice persisted, edit measurements
await p.locator(".row").first().click();
await p.waitForSelector(".sheet");
ok("voice kept in saved order", (await p.locator(".sheet audio").count()) === 1);
const size = await p.evaluate(async () => { const a = document.querySelector(".sheet audio"); const r = await fetch(a.src); return (await r.blob()).size; });
ok("voice blob has data (" + size + " bytes)", size > 500);
await p.getByRole("button", { name: "ناپ بدلیں" }).click();
for (let i = 0; i < 4; i++) await p.getByRole("button", { name: "لمبائی زیادہ کریں" }).click(); // 4 quarter-steps = 1 inch
await p.getByRole("button", { name: "ناپ محفوظ کریں" }).click();
await p.waitForFunction(() => document.querySelector(".kv div")?.innerText.includes("41"), null, { timeout: 5000 }).catch(() => {});
const kv = (await p.locator(".kv div").first().innerText()).replace(/\n/g, " ");
ok("edited length shows 41 (" + kv + ")", kv.includes("41"));
await p.getByRole("button", { name: "بند کریں" }).click();

// service worker -> offline reload
await p.waitForTimeout(500);
await p.reload();
await p.evaluate(() => navigator.serviceWorker.ready);
await p.reload(); // now controlled by SW
await p.waitForSelector(".row");
await ctx.setOffline(true);
await p.reload();
await p.waitForSelector(".row", { timeout: 8000 });
ok("works offline after reload", (await p.locator(".row").count()) === 1);
await p.locator(".row").first().click();
const kv2 = (await p.locator(".kv div").first().innerText()).replace(/\n/g, " ");
ok("data intact offline (" + kv2 + ")", kv2.includes("41"));
await ctx.setOffline(false);

// backup export contains voice
await p.getByRole("button", { name: "بند کریں" }).click();
await p.getByRole("button", { name: "ترتیبات", exact: true }).click();
const [dl] = await Promise.all([p.waitForEvent("download"), p.getByRole("button", { name: "بیک اپ بنائیں" }).click()]);
const path = await dl.path();
const j = JSON.parse(await (await import("node:fs/promises")).readFile(path, "utf8"));
ok("backup has order + voice", j.orders.length === 1 && String(j.orders[0].voice).startsWith("data:audio"));
ok("no page errors", errs.length === 0);
if (errs.length) console.log(errs);
await p.screenshot({ path: "/tmp/claude-0/-home-claude/f73cef18-438d-5b45-8cfe-fe7b0a70b8bb/scratchpad/final.png" });
await b.close();
