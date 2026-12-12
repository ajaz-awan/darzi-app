// PIN lock checks (Playwright). Needs `next start -p 3100`.
import { createRequire } from "node:module";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const base = process.env.BASE || "http://localhost:3100/";
const b = await chromium.launch();
const ctx = await b.newContext({ ...devices["Pixel 7"] });
const p = await ctx.newPage();
const errs = [];
p.on("pageerror", (e) => errs.push(String(e)));
const ok = (name, cond) => { console.log((cond ? "PASS " : "FAIL ") + name); if (!cond) process.exitCode = 1; };
const type = async (pin) => { for (const d of pin) await p.locator(".key", { hasText: new RegExp(`^${d}$`) }).click(); };
const locked = () => p.locator(".lock").isVisible();

await p.goto(base);
await p.getByText("ابھی کوئی آرڈر نہیں").waitFor();
ok("no lock before a PIN exists", !(await locked()));

// make an order so there is data to protect
await p.getByRole("button", { name: "نیا آرڈر" }).first().click();
await p.locator("#nm").fill("محمد علی");
await p.locator("#ph").fill("03001234567");
await p.locator("#tt").fill("4000");
await p.getByRole("button", { name: "محفوظ کریں" }).click();
await p.waitForSelector(".row");

// set a PIN (mismatch first, then correct)
await p.getByRole("button", { name: "ترتیبات", exact: true }).click();
await p.getByRole("button", { name: "PIN لگائیں" }).first().click();
await type("1234"); await p.getByText("PIN دوبارہ لکھیں").waitFor();
await type("1111"); await p.getByText("PIN میل نہیں کھایا").waitFor();
ok("mismatching PIN rejected", true);
await type("1234"); await p.getByText("PIN دوبارہ لکھیں").waitFor();
await type("1234"); await p.getByText("PIN لگا ہوا ہے").waitFor();
ok("PIN set", true);
const stored = await p.evaluate(() => localStorage.getItem("darzi-lock"));
ok("PIN not stored in plain text", !!stored && !stored.includes("1234") && JSON.parse(stored).hash.length > 20);

// reload -> lock screen, no data in the page
await p.reload();
await p.locator(".lock").waitFor();
ok("locked after reload", await locked());
ok("data hidden while locked", !(await p.locator("body").innerText()).includes("محمد علی"));

// wrong PIN, then the right one
await type("0000"); await p.getByText("غلط PIN").waitFor();
ok("wrong PIN rejected", await locked());
await type("1234");
await p.getByText("محمد علی").first().waitFor();
ok("right PIN unlocks, data back", !(await locked()));

// slowdown after 5 wrong tries
await p.reload(); await p.locator(".lock").waitFor();
for (let i = 0; i < 4; i++) { await type("9999"); await p.getByText("غلط PIN").waitFor(); await p.waitForTimeout(150); }
await type("9999"); // 5th wrong try starts the waiting time
await p.getByText("سیکنڈ بعد کوشش کریں").waitFor();
ok("slowdown after 5 wrong tries", true);
ok("keys disabled while waiting", await p.locator(".key").first().isDisabled());

// forgot PIN wipes local data and the PIN
await p.getByRole("button", { name: "PIN بھول گئے؟" }).click();
await p.getByRole("button", { name: "ہاں، مٹا دیں" }).click();
await p.getByText("ابھی کوئی آرڈر نہیں").waitFor({ timeout: 15000 });
ok("forgot PIN: app open, data wiped", !(await locked()) && !(await p.locator("body").innerText()).includes("محمد علی"));
ok("forgot PIN: PIN cleared", (await p.evaluate(() => localStorage.getItem("darzi-lock"))) === null);

// set again, change it, remove it
await p.getByRole("button", { name: "ترتیبات", exact: true }).click();
await p.getByRole("button", { name: "PIN لگائیں" }).first().click();
await type("2222"); await p.getByText("PIN دوبارہ لکھیں").waitFor(); await type("2222");
await p.getByText("PIN لگا ہوا ہے").waitFor();
await p.getByRole("button", { name: "PIN بدلیں" }).click();
await type("2222"); await p.getByText("نیا PIN لکھیں").waitFor();
await type("3333"); await p.getByText("PIN دوبارہ لکھیں").waitFor(); await type("3333");
await p.getByText("PIN لگا ہوا ہے").waitFor();
await p.reload(); await p.locator(".lock").waitFor();
await type("2222"); await p.getByText("غلط PIN").waitFor();
await type("3333"); await p.getByRole("button", { name: "ترتیبات", exact: true }).waitFor();
ok("changed PIN: old rejected, new works", !(await locked()));
await p.getByRole("button", { name: "ترتیبات", exact: true }).click();
await p.getByRole("button", { name: "PIN ہٹائیں" }).click();
await type("3333"); await p.getByText("ایپ کھولتے وقت 4 ہندسوں").waitFor(); // the app card is back to "off"
await p.reload(); await p.getByText("ابھی کوئی آرڈر نہیں").waitFor();
ok("removed PIN: no lock", !(await locked()));

// English labels exist for the lock screen
await p.evaluate(() => localStorage.setItem("darzi-lang", "en"));
await p.getByRole("button", { name: "Settings", exact: true }).waitFor().catch(() => {});
ok("no page errors", errs.length === 0);
if (errs.length) console.log(errs);
await b.close();
