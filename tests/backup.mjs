// Password-protected backup in the browser (Playwright). Needs `next start -p 3100`.
import { createRequire } from "node:module";
import fs from "node:fs";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const base = process.env.BASE || "http://localhost:3100/";
const b = await chromium.launch();
const ctx = await b.newContext({ ...devices["Pixel 7"], acceptDownloads: true });
const p = await ctx.newPage();
const errs = [];
p.on("pageerror", (e) => errs.push(String(e)));
const ok = (name, cond) => { console.log((cond ? "PASS " : "FAIL ") + name); if (!cond) process.exitCode = 1; };
const settings = () => p.getByRole("button", { name: "ترتیبات", exact: true }).click();
const tmp = process.env.TMPDIR || "/tmp";

await p.goto(base);
await p.getByText("ابھی کوئی آرڈر نہیں").waitFor();
await p.getByRole("button", { name: "نیا آرڈر" }).first().click();
await p.locator("#nm").fill("محمد علی"); await p.locator("#ph").fill("03001234567"); await p.locator("#tt").fill("4000");
await p.getByRole("button", { name: "محفوظ کریں" }).click();
await p.waitForSelector(".row");

// too-short password refused
await settings();
await p.locator("#bkpw").fill("123");
await p.getByRole("button", { name: "بیک اپ بنائیں" }).click();
await p.getByText("کم از کم 6 حروف").waitFor();
ok("short file password refused", true);

// locked backup is a download that does not contain the name
await p.locator("#bkpw").fill("secret99");
const [dl] = await Promise.all([p.waitForEvent("download"), p.getByRole("button", { name: "بیک اپ بنائیں" }).click()]);
const locked = `${tmp}/locked.darzi`; await dl.saveAs(locked);
ok("locked file has .darzi name", dl.suggestedFilename().endsWith(".darzi"));
ok("locked file hides the records", !fs.readFileSync(locked).includes(Buffer.from("محمد")));

// plain backup for comparison
await settings();
await p.locator("#bkpw").fill("");
const [dl2] = await Promise.all([p.waitForEvent("download"), p.getByRole("button", { name: "بیک اپ بنائیں" }).click()]);
ok("plain backup stays .json and readable", dl2.suggestedFilename().endsWith(".json"));

// wipe the phone, then restore the locked file
await p.evaluate(async () => { await new Promise((r) => { const q = indexedDB.deleteDatabase("darzi"); q.onsuccess = q.onerror = q.onblocked = r; }); });
await p.reload(); await p.getByText("ابھی کوئی آرڈر نہیں").waitFor();
await settings();
await p.locator('input[type=file]').setInputFiles(locked);
await p.getByText("اس کا پاس ورڈ لکھیں").waitFor();
ok("locked file asks for its password", true);
await p.locator("#bkpw").fill("wrongwrong");
await p.locator('input[type=file]').setInputFiles(locked);
await p.getByText("فائل کا پاس ورڈ غلط ہے").waitFor();
ok("wrong password refused", true);
await p.locator("#bkpw").fill("secret99");
await p.locator('input[type=file]').setInputFiles(locked);
await p.getByText("1 آرڈر بحال ہو گئے").waitFor();
await p.getByText("محمد علی").first().waitFor();
ok("right password restores the records", true);

ok("no page errors", errs.length === 0);
if (errs.length) console.log(errs);
await b.close();
