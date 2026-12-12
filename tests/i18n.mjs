// Language checks (Playwright).
import { createRequire } from "node:module";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const base = process.env.BASE || "http://localhost:3100/";
const S = process.env.SHOTS || "/tmp/";
const b = await chromium.launch();
const ctx = await b.newContext({ ...devices["Pixel 7"] });
const p = await ctx.newPage();
const errs = [];
p.on("pageerror", (e) => errs.push(String(e)));
const ok = (name, cond) => { console.log((cond ? "PASS " : "FAIL ") + name); if (!cond) process.exitCode = 1; };
const attr = (a) => p.evaluate((x) => document.documentElement.getAttribute(x), a);
const bg = () => p.evaluate(() => getComputedStyle(document.body).backgroundColor);

await p.goto(base);
await p.getByText("ابھی کوئی آرڈر نہیں").waitFor();
ok("default Urdu + rtl", (await attr("lang")) === "ur" && (await attr("dir")) === "rtl");
ok("one fixed theme: no theme setting, no data-theme", (await attr("data-theme")) === null);
const creamBg = await bg();
ok("cream page background", creamBg === "rgb(248, 235, 211)");

// create one order in Urdu first
await p.getByRole("button", { name: "نیا آرڈر" }).first().click();
await p.locator("#nm").fill("محمد علی");
await p.locator("#ph").fill("03001234567");
await p.locator("#tt").fill("4000");
await p.locator("#ad").fill("1500");
await p.getByRole("button", { name: "محفوظ کریں" }).click();
await p.waitForSelector(".row");

// switch to English
await p.getByRole("button", { name: "ترتیبات", exact: true }).click();
await p.getByRole("button", { name: "English" }).click();
ok("English sets lang=en dir=ltr", (await attr("lang")) === "en" && (await attr("dir")) === "ltr");
ok("no theme buttons in settings", (await p.getByRole("button", { name: /^(Dark|Light|Auto)$/ }).count()) === 0);
await p.getByRole("button", { name: "Close" }).click();
await p.screenshot({ path: S + "en-today.png" });
ok("English header", (await p.locator(".hdr h1").innerText()).includes("Today's Deliveries"));
ok("English stats", (await p.locator(".stats").innerText()).includes("Sewing"));
ok("English nav", (await p.locator(".nav").innerText()).includes("Customers"));
ok("row sub English", (await p.locator(".row .sub").first().innerText()).includes("suit"));

// persistence across reload
await p.reload();
await p.waitForSelector(".row");
ok("English persists", (await attr("lang")) === "en" && (await attr("dir")) === "ltr");

// English flows
await p.getByRole("button", { name: "New order" }).first().click();
await p.screenshot({ path: S + "en-new.png" });
ok("form labels English", (await p.locator(".form").innerText()).includes("Measurements (inches)"));
await p.getByRole("button", { name: "Customers" }).first().click();
await p.screenshot({ path: S + "en-customers.png" });
await p.getByRole("button", { name: "Accounts" }).first().click();
ok("accounts English", (await p.locator(".main").innerText()).includes("Total owed") && (await p.locator(".hdr").innerText()).includes("Accounts"));
await p.screenshot({ path: S + "en-pending.png" });
await p.getByRole("button", { name: "Today" }).first().click();
await p.locator(".row").first().click();
await p.waitForSelector(".sheet");
ok("order sheet English", (await p.locator(".sheet").innerText()).includes("Edit measurements"));
await p.screenshot({ path: S + "en-sheet.png" });
await p.getByRole("button", { name: "Close" }).click();

// back to Urdu
await p.getByRole("button", { name: "Settings", exact: true }).click();
await p.getByRole("button", { name: "اردو" }).click();
ok("back to Urdu rtl", (await attr("lang")) === "ur" && (await attr("dir")) === "rtl");
await p.screenshot({ path: S + "ur-settings.png" });
ok("no page errors", errs.length === 0);
if (errs.length) console.log(errs);
await b.close();
