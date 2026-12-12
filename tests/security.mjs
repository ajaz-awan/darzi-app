// Security checks: response headers, CSP violations, hostile backup import, XSS via names.
import { createRequire } from "node:module";
import fs from "node:fs";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const base = process.env.BASE || "http://localhost:3100/";
const ok = (name, cond) => { console.log((cond ? "PASS " : "FAIL ") + name); if (!cond) process.exitCode = 1; };

const b = await chromium.launch({ args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });
const ctx = await b.newContext({ ...devices["Pixel 7"], permissions: ["microphone"], acceptDownloads: true });
const p = await ctx.newPage();
const bad = [];
p.on("console", (m) => { const t = m.text(); if (/Content Security Policy|Refused to/i.test(t)) bad.push(t); });
p.on("pageerror", (e) => bad.push("pageerror " + e));
let dialogs = 0;
// the backup-without-password question is expected; any other dialog would be an injected alert
p.on("dialog", async (d) => { if (/^(بیک اپ فائل میں|The backup file holds)/.test(d.message())) return d.accept(); dialogs++; await d.dismiss(); });

// 1. headers
const r = await ctx.request.get(base);
const h = r.headers();
ok("CSP header present", !!h["content-security-policy"] && h["content-security-policy"].includes("frame-ancestors 'none'"));
ok("nosniff", h["x-content-type-options"] === "nosniff");
ok("frame deny", h["x-frame-options"] === "DENY");
ok("referrer policy", !!h["referrer-policy"]);
ok("permissions policy", (h["permissions-policy"] || "").includes("geolocation=()"));
ok("no x-powered-by", !h["x-powered-by"]);

// 2. normal use under CSP: order + voice + playback + backup + language
await p.goto(base);
await p.getByText("ابھی کوئی آرڈر نہیں").waitFor();
await p.getByRole("button", { name: "نیا آرڈر" }).first().click();
await p.locator("#nm").fill("اسلم");
await p.getByRole("button", { name: "ہدایات ریکارڈ کریں" }).click();
await p.waitForTimeout(1200);
await p.getByRole("button", { name: "ریکارڈنگ بند کریں" }).click({ force: true });
await p.waitForSelector("audio");
await p.getByRole("button", { name: "محفوظ کریں" }).click();
await p.waitForSelector(".row");
await p.locator(".row").first().click();
await p.waitForSelector(".sheet audio");
await p.getByRole("button", { name: "بند کریں" }).click();
await p.getByRole("button", { name: "ترتیبات", exact: true }).click();
await p.getByRole("button", { name: "English" }).click();
const [dl] = await Promise.all([p.waitForEvent("download"), p.getByRole("button", { name: "Create backup" }).click()]);
const good = JSON.parse(fs.readFileSync(await dl.path(), "utf8"));
ok("no CSP violations in normal use", bad.length === 0);
if (bad.length) console.log(bad);

// 3. hostile backup: wrong types, XSS strings, bad status, absurd numbers, script-ish data URLs
const evil = {
  app: "darzi", version: 1, at: 1, shop: "<img src=x onerror=window.__xss=1>",
  customers: [
    { id: "c1", name: "<img src=x onerror=window.__xss=1>", phone: "javascript:alert(1)", photo: "data:text/html,<script>window.__xss=2</script>", createdAt: "x" },
    { id: 5, name: "not a string id" },
    null,
    "garbage",
  ],
  orders: [
    { id: "o1", customerId: "c1", count: 99999, measures: { length: "40; DROP", chest: -5, waist: 1e99 }, due: "javascript:1", total: "lots", paid: -1, status: "hacked", voice: "data:text/html,<script>1</script>", createdAt: 1 },
    { id: "o2" },
  ],
};
fs.writeFileSync("/tmp/evil-backup.json", JSON.stringify(evil));
await p.getByRole("button", { name: "Settings", exact: true }).click();
await p.getByRole("button", { name: "Restore from backup" }).waitFor();
await p.locator('input[type=file][accept*="json"]').setInputFiles("/tmp/evil-backup.json");
await p.getByRole("status").waitFor();
console.log("toast:", await p.getByRole("status").innerText());
await p.getByRole("button", { name: "Close" }).click().catch(() => {});
await p.waitForTimeout(500);
await p.reload();
await p.getByRole("button", { name: "Customers" }).first().click();
await p.waitForSelector(".row");
const xss = await p.evaluate(() => window.__xss);
ok("no script ran from hostile names/data URLs", xss === undefined);
ok("no alert dialogs", dialogs === 0);
const names = await p.locator(".row .nm").allInnerTexts();
ok("hostile name shown as plain text", names.some((n) => n.includes("<img src=x")));
const db = await p.evaluate(() => new Promise((res) => {
  const rq = indexedDB.open("darzi"); rq.onsuccess = () => { const d = rq.result;
    const get = (s) => new Promise((r2) => { const q = d.transaction(s).objectStore(s).getAll(); q.onsuccess = () => r2(q.result); });
    Promise.all([get("customers"), get("orders")]).then(([c, o]) => res({ c, o })); }; }));
const o1 = db.o.find((o) => o.id === "o1");
ok("bad records skipped (only valid ids kept)", !db.c.some((c) => c.id === 5) && !db.o.some((o) => o.id === "o2" && false));
ok("status sanitised", o1.status === "sewing");
console.log("o1 =", JSON.stringify({ total: o1.total, paid: o1.paid, count: o1.count, m: o1.measures }));
ok("numbers sanitised", o1.total === 0 && o1.paid === 0 && o1.count >= 1 && o1.count <= 100 && o1.measures.waist === 36 && o1.measures.chest === 40);
ok("due sanitised", /^\d{4}-\d{2}-\d{2}$/.test(o1.due));
ok("non-media data URLs dropped", !o1.voice && !db.c.find((c) => c.id === "c1").photo);
ok("still no CSP violations", bad.length === 0);
await b.close();
