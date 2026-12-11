// NAQSH look + quarter-inch measurements (Playwright). Needs `next start -p 3100`.
import { createRequire } from "node:module";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const base = process.env.BASE || "http://localhost:3100/";
const b = await chromium.launch();
const ctx = await b.newContext({ ...devices["Pixel 7"] });
const p = await ctx.newPage();
const errs = [];
p.on("pageerror", (e) => errs.push(String(e)));
const ok = (name, cond) => { console.log((cond ? "PASS " : "FAIL ") + name); if (!cond) process.exitCode = 1; };

// --- branding ---
const res = await ctx.request.get(base + "manifest.json");
const m = await res.json();
ok("manifest says NAQSH, black", m.name === "NAQSH" && m.short_name === "NAQSH" && m.theme_color === "#050403" && m.background_color === "#050403");
ok("manifest has any + maskable icons", ["any", "maskable"].every((x) => m.icons.some((i) => i.purpose === x)));
for (const i of m.icons) { const r = await ctx.request.get(base + i.src.slice(1)); ok("icon loads " + i.src, r.ok() && (r.headers()["content-type"] || "").includes("png")); }
await p.goto(base);
await p.getByText("ابھی کوئی آرڈر نہیں").waitFor();
ok("page title is the app name", (await p.title()) === "نقش");
ok("header shows the NAQSH mark", await p.locator('.hdr img[src="/naqsh-mark.png"]').isVisible());
ok("header is black, page cream", (await p.locator(".hdr").evaluate((e) => getComputedStyle(e).backgroundColor)) === "rgb(5, 4, 3)");
ok("mark image really loaded", await p.locator(".hdr img").evaluate((i) => i.complete && i.naturalWidth > 100));

// --- quarter-inch measurements ---
await p.getByRole("button", { name: "نیا آرڈر" }).first().click();
await p.locator("#nm").fill("علی");
const chest = p.locator(".meas", { hasText: "چھاتی" }).first();
const box = chest.locator("input");
const plus = chest.locator(".sb.p"), minus = chest.locator(".sb:not(.p)");
const start = parseFloat(await box.inputValue());
await plus.click(); ok("+ adds a quarter", parseFloat(await box.inputValue()) === start + 0.25);
await plus.click(); await plus.click(); ok("+ x3 = 0.75", parseFloat(await box.inputValue()) === start + 0.75);
await minus.click(); ok("- takes a quarter back", parseFloat(await box.inputValue()) === start + 0.5);
// typing decimals works (the old box ate the dot)
await box.click(); await box.fill("");
await box.pressSequentially("41.");
ok("typing '41.' keeps the dot", (await box.inputValue()) === "41.");
await box.pressSequentially("75");
ok("typing 41.75 shows 41.75", (await box.inputValue()) === "41.75");
await box.fill("41.3"); await box.blur();
ok("41.3 snaps to the nearest quarter (41.25)", (await box.inputValue()) === "41.25");
await box.fill("2.9"); await box.blur();
ok("2.9 -> 3", (await box.inputValue()) === "3");
await box.fill("41.75"); await box.blur();
// save and see the quarter in the order sheet
await p.locator("#ph").fill("03001234567"); await p.locator("#tt").fill("1000");
await p.getByRole("button", { name: "محفوظ کریں" }).click();
await p.waitForSelector(".row");
await p.locator(".row").first().click();
await p.waitForSelector(".sheet .kv");
ok("order sheet shows 41.75", (await p.locator(".sheet .kv").innerText()).includes("41.75"));
ok("no page errors", errs.length === 0);
if (errs.length) console.log(errs);
await b.close();
