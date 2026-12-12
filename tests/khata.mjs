// Accounts page (حساب): monthly figures, payments history, tile filter, separate PIN lock. Needs `next start -p 3100`.
import { createRequire } from "node:module";
import { seed } from "./seed.mjs";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const base = process.env.BASE || "http://localhost:3100/";
const b = await chromium.launch();
const ctx = await b.newContext({ ...devices["Pixel 7"] });
const p = await ctx.newPage();
const errs = [];
p.on("pageerror", (e) => errs.push(String(e)));
let asked = [];
p.on("dialog", (d) => { asked.push(d.message()); d.accept(); });
const ok = (name, cond) => { console.log((cond ? "PASS " : "FAIL ") + name); if (!cond) process.exitCode = 1; };
const type = async (pin) => { for (const d of pin) await p.locator(".key", { hasText: new RegExp(`^${d}$`) }).click(); };
const tile = (label) => p.locator(".tile", { hasText: label }).first().innerText();
const nav = (name) => p.getByRole("button", { name, exact: true }).first().click();

await p.goto(base);
await p.getByText("ابھی کوئی آرڈر نہیں").waitFor();
await seed(p); await p.reload(); await p.waitForSelector(".row");

// ---- Today: tiles filter the list ----
ok("today lists 5 open orders", (await p.locator(".row").count()) === 5);
await p.getByRole("button", { name: /تیار/ }).first().click();
ok("ready tile shows only ready orders", (await p.locator(".row").count()) === 1);
await p.getByRole("button", { name: /تیار/ }).first().click();
ok("tapping again clears the filter", (await p.locator(".row").count()) === 5);

// ---- Accounts: this month ----
await nav("حساب");
await p.locator(".kh-hero").waitFor();
const hero = await p.locator(".kh-hero").innerText();
ok("udhar total is right (13,500)", hero.includes("13,500"));
ok("open orders count is right (5)", (await p.locator(".kh-open b").innerText()) === "5");
ok("owed from 3 customers", hero.includes("3"));
ok("this month: suits 7", (await tile("سوٹ آئے")).includes("7"));
ok("this month: money received 23,500 (incl. old payment and a legacy order)", (await tile("پیسے ملے")).includes("23,500"));
ok("this month: billed 30,000", (await tile("کل بل")).includes("30,000"));

// ---- previous month ----
await p.getByRole("button", { name: "پچھلا مہینہ" }).click();
ok("previous month: suits 3", (await tile("سوٹ آئے")).includes("3"));
ok("previous month: received 5,000", (await tile("پیسے ملے")).includes("5,000"));
ok("previous month: billed 12,000", (await tile("کل بل")).includes("12,000"));
await p.getByRole("button", { name: "اگلا مہینہ" }).click();
ok("next month button stops at this month", await p.getByRole("button", { name: "اگلا مہینہ" }).isDisabled());

// ---- who owes: biggest first ----
const owes = await p.locator(".owe .nm").allInnerTexts();
ok("owing list sorted by amount", owes.join("|") === "اکرم بٹ|محمد علی|زبیر احمد");

// ---- a new payment shows up in this month's money ----
await p.locator(".owe .mid").first().click(); // customer sheet
await p.locator(".sheet .row").first().click();
await p.locator('.sheet input[inputmode="numeric"]').fill("500");
await p.getByRole("button", { name: "جمع", exact: true }).click();
await p.getByRole("button", { name: "بند کریں" }).click();
await p.waitForTimeout(300);
ok("recorded payment adds to money received", (await tile("پیسے ملے")).includes("24,000"));

// ---- new order with an advance counts too ----
await nav("نیا آرڈر");
await p.locator("#nm").fill("نیا گاہک"); await p.locator("#tt").fill("5000"); await p.locator("#ad").fill("2000").catch(() => {});
await p.getByRole("button", { name: "محفوظ کریں" }).click();
await p.waitForSelector(".row");
await nav("حساب");
ok("new order adds a suit and its advance", (await tile("سوٹ آئے")).includes("8") && (await tile("پیسے ملے")).includes("26,000"));

// ---- separate, optional PIN lock for the accounts page ----
ok("no PIN needed before one is set", (await p.locator(".kh-hero").count()) === 1);
await p.getByRole("button", { name: "ترتیبات", exact: true }).click();
const card = p.locator("section.card", { hasText: "حساب کا PIN" });
await card.getByRole("button", { name: "PIN لگائیں" }).click();
await type("4321"); await p.getByText("PIN دوبارہ لکھیں").waitFor();
await type("4321"); await p.getByText("حساب کا PIN لگا ہوا ہے").waitFor();
ok("accounts PIN set", true);
ok("app lock is separate and still off", (await p.evaluate(() => localStorage.getItem("darzi-lock"))) === null);
const stored = await p.evaluate(() => localStorage.getItem("darzi-lock-khata"));
ok("accounts PIN not stored in plain text", !!stored && !stored.includes("4321"));
await p.getByRole("button", { name: "بند کریں" }).first().click();

await nav("آج"); await nav("حساب");
await p.locator(".kl").waitFor();
ok("accounts page locks after leaving it", true);
ok("money hidden while locked", !(await p.locator("body").innerText()).includes("23,500") && (await p.locator(".kh-hero").count()) === 0);
ok("other pages are not locked", await p.getByRole("button", { name: "گاہک", exact: true }).first().isVisible());
await type("0000"); await p.getByText("غلط PIN").waitFor();
ok("wrong accounts PIN rejected", (await p.locator(".kh-hero").count()) === 0);
await type("4321"); await p.locator(".kh-hero").waitFor();
ok("right accounts PIN opens the page", true);
await p.reload(); await p.getByText("آج کی ڈیلیوری").first().waitFor();
ok("reload does not ask for the app PIN", (await p.locator(".lock").count()) === 0);
await nav("حساب"); await p.locator(".kl").waitFor();
ok("accounts page asks again after a reload", true);

// ---- forgot the accounts PIN (no cloud account): only by erasing this phone's records ----
await p.getByRole("button", { name: "PIN بھول گئے؟" }).click();
await p.getByText("کلاؤڈ اکاؤنٹ نہیں ہے").waitFor();
await p.getByRole("button", { name: "ریکارڈ مٹا کر PIN ہٹائیں" }).click();
await p.waitForLoadState("load"); await p.getByText("ابھی کوئی آرڈر نہیں").waitFor();
ok("records erased and the accounts PIN is gone", (await p.evaluate(() => localStorage.getItem("darzi-lock-khata"))) === null);

ok("no page errors", errs.length === 0);
if (errs.length) console.log(errs);
await b.close();
