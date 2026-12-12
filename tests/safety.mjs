// Safety nets: restore deleted order, crash screen with backup, weak password, voice time limit.
// Needs `next start -p 3100` (normal build).
import { createRequire } from "node:module";
import fs from "node:fs";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const base = process.env.BASE || "http://localhost:3100/";
const b = await chromium.launch();
const ok = (name, cond) => { console.log((cond ? "PASS " : "FAIL ") + name); if (!cond) process.exitCode = 1; };
const ctx = await b.newContext({ ...devices["Pixel 7"], acceptDownloads: true, permissions: ["microphone"] });
const p = await ctx.newPage();
const errs = [];
p.on("pageerror", (e) => errs.push(String(e)));
p.on("dialog", (d) => d.accept());
const settings = () => p.getByRole("button", { name: "ترتیبات", exact: true }).click();

await p.goto(base);
await p.getByText("ابھی کوئی آرڈر نہیں").waitFor();
await p.getByRole("button", { name: "نیا آرڈر" }).first().click();
await p.locator("#nm").fill("بلال احمد"); await p.locator("#ph").fill("03001234567"); await p.locator("#tt").fill("5000");
await p.getByRole("button", { name: "محفوظ کریں" }).click();
await p.waitForSelector(".row");

// --- delete an order, then bring it back from Settings ---
await p.locator(".row").first().click();
await p.waitForSelector(".sheet");
await p.getByRole("button", { name: "آرڈر مٹائیں" }).click();
await p.getByText("ابھی کوئی آرڈر نہیں").waitFor();
ok("order deleted from the list", true);
await settings();
await p.getByText("بلال احمد").waitFor();
ok("deleted order shows in Recently deleted", true);
await p.getByRole("button", { name: "واپس لائیں" }).click();
await p.getByText("آرڈر واپس آ گیا").waitFor();
await p.getByRole("button", { name: "بند کریں" }).click();
await p.waitForSelector(".row");
ok("restored order is back in the list", (await p.locator(".row").first().innerText()).includes("بلال احمد"));

// --- weak password refused before any request ---
await settings();
if (await p.locator("#em").count()) {
  await p.locator("#em").fill("x@example.com"); await p.locator("#pw").fill("12345678");
  await p.getByRole("button", { name: "نیا اکاؤنٹ بنائیں" }).click();
  await p.getByText("بہت آسان ہے").waitFor();
  ok("weak password refused", true);
} else console.log("SKIP weak password (cloud not configured in this build)");
await p.getByRole("button", { name: "بند کریں" }).click();

// --- corrupt record -> crash screen -> backup still downloads ---
await p.evaluate(() => new Promise((res, rej) => {
  const r = indexedDB.open("darzi");
  r.onsuccess = () => {
    const db = r.result; const tx = db.transaction("customers", "readwrite"); const st = tx.objectStore("customers");
    st.getAll().onsuccess = (e) => { for (const c of e.target.result) st.put({ ...c, name: { oops: 1 } }); }; // a name that is not text
    tx.oncomplete = () => { db.close(); res(); }; tx.onerror = () => rej(tx.error);
  };
}));
await p.reload();
await p.getByText("Something went wrong").waitFor({ timeout: 15000 });
ok("crash screen instead of a blank page", true);
const [dl] = await Promise.all([p.waitForEvent("download"), p.getByRole("button", { name: /Save backup/ }).click()]);
const json = JSON.parse(fs.readFileSync(await dl.path(), "utf8"));
ok("backup can still be saved from the crash screen", json.app === "darzi" && json.orders.some((o) => !o.deleted));

// --- voice note stops by itself at the time limit ---
const p2 = await (await b.newContext({ ...devices["Pixel 7"], permissions: ["microphone"], launchOptions: undefined })).newPage();
await p2.addInitScript(() => {
  // fast fake recorder; the time limit is shortened to 1 s through the exported constant's timer
  const real = window.setTimeout;
  window.setTimeout = (fn, ms, ...a) => real(fn, ms === 90000 ? 1000 : ms, ...a);
  navigator.mediaDevices.getUserMedia = async () => ({ getTracks: () => [{ stop() {} }] });
  window.MediaRecorder = class {
    constructor() { this.state = "inactive"; this.mimeType = "audio/webm"; }
    start() { this.state = "recording"; }
    stop() { if (this.state !== "recording") return; this.state = "inactive"; this.ondataavailable?.({ data: new Blob(["x"], { type: "audio/webm" }) }); this.onstop?.(); }
  };
});
await p2.goto(base);
await p2.getByText("ابھی کوئی آرڈر نہیں").waitFor();
await p2.getByRole("button", { name: "نیا آرڈر" }).first().click();
await p2.locator(".rec").click({ force: true });
await p2.locator("audio").waitFor({ timeout: 6000 });
ok("voice note ends by itself at the limit and is kept", true);

ok("no page errors (besides the forced crash)", errs.every((e) => /Objects are not valid|oops/.test(e)));
await b.close();
