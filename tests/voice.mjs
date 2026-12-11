// Voice typing checks (Playwright) with a FAKE speech recognizer. Needs `next start -p 3100`.
import { createRequire } from "node:module";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const base = process.env.BASE || "http://localhost:3100/";
const b = await chromium.launch();
const ok = (name, cond) => { console.log((cond ? "PASS " : "FAIL ") + name); if (!cond) process.exitCode = 1; };
const errs = [];

async function page(fake) {
  const ctx = await b.newContext({ ...devices["Pixel 7"] });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errs.push(String(e)));
  await p.addInitScript((mode) => {
    window.__lang = null;
    if (mode === "none") { window.webkitSpeechRecognition = undefined; window.SpeechRecognition = undefined; return; }
    const Fake = class {
      start() {
        window.__lang = this.lang;
        setTimeout(() => {
          if (mode === "say") { this.onresult?.({ results: [[{ transcript: window.__say ?? "محمد اکرم" }]] }); }
          else if (mode === "deny") { this.onerror?.({ error: "not-allowed" }); }
          this.onend?.();
        }, 60);
      }
      stop() { this.onend?.(); }
      abort() {}
    };
    window.webkitSpeechRecognition = Fake;
    window.SpeechRecognition = Fake;
  }, fake);
  await p.goto(base);
  await p.getByText("ابھی کوئی آرڈر نہیں").waitFor();
  return p;
}

// speaks a name into the new-customer form
let p = await page("say");
await p.getByRole("button", { name: "نیا آرڈر" }).first().click();
await p.locator("#nm").waitFor();
await p.getByRole("button", { name: "آواز سے لکھیں" }).click();
await p.waitForFunction(() => document.querySelector("#nm").value === "محمد اکرم");
ok("spoken name typed into the name box", true);
ok("Urdu recognition language used", (await p.evaluate(() => window.__lang)) === "ur-PK");

// save, then search by voice
await p.locator("#ph").fill("03001234567"); await p.locator("#tt").fill("3000");
await p.getByRole("button", { name: "محفوظ کریں" }).click();
await p.waitForSelector(".row");
await p.getByRole("button", { name: "گاہک", exact: true }).first().click();
await p.evaluate(() => { window.__say = "اکرم"; });
await p.getByRole("button", { name: "آواز سے لکھیں" }).click();
await p.waitForFunction(() => document.querySelector(".withmic .inp").value === "اکرم");
ok("spoken search fills the search box", true);
await p.getByText("محمد اکرم").first().waitFor();
await p.evaluate(() => { window.__say = "زبیر"; });
await p.getByRole("button", { name: "آواز سے لکھیں" }).click();
await p.getByText("کوئی گاہک نہیں ملا").waitFor();
ok("search by voice filters the list", true);

// English UI -> English recognition language
await p.evaluate(() => localStorage.setItem("darzi-lang", "en")); await p.reload();
await p.getByRole("button", { name: "Customers", exact: true }).first().click();
await p.getByRole("button", { name: "Speak to type" }).click();
await p.waitForFunction(() => window.__lang === "en-US");
ok("English UI uses en-US", true);

// permission denied -> a toast, no crash
p = await page("deny");
await p.getByRole("button", { name: "نیا آرڈر" }).first().click();
await p.getByRole("button", { name: "آواز سے لکھیں" }).click();
await p.getByText("مائیک کی اجازت دیں").waitFor();
ok("mic denied shows a message", true);

// browsers without speech recognition: no mic button, form still works
p = await page("none");
await p.getByRole("button", { name: "نیا آرڈر" }).first().click();
await p.locator("#nm").waitFor();
ok("no mic button when unsupported", (await p.getByRole("button", { name: "آواز سے لکھیں" }).count()) === 0);
await p.locator("#nm").fill("علی");
ok("typing still works", (await p.locator("#nm").inputValue()) === "علی");

ok("no page errors", errs.length === 0);
if (errs.length) console.log(errs);
await b.close();
