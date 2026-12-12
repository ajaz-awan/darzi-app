// Cloud-login flow against a FAKE Supabase (all network calls are intercepted).
// Build with: NEXT_PUBLIC_SUPABASE_URL=https://fake.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=x npx next build
import { createRequire } from "node:module";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const base = process.env.BASE || "http://localhost:3100/";
const b = await chromium.launch();
const ctx = await b.newContext({ ...devices["Pixel 7"] });
const p = await ctx.newPage();
const errs = [];
p.on("pageerror", (e) => errs.push(String(e)));
const ok = (name, cond) => { console.log((cond ? "PASS " : "FAIL ") + name); if (!cond) process.exitCode = 1; };

let uid = "11111111-1111-1111-1111-111111111111";
const sent = { customers: 0, orders: 0, lastOrder: null };
const session = () => ({
  access_token: "a.b.c", token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600,
  refresh_token: "r", user: { id: uid, aud: "authenticated", email: "t@example.com", app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() },
});
const json = (route, body, status = 200) => route.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
await ctx.route("https://fake.supabase.co/**", async (route) => {
  const req = route.request(); const u = req.url();
  if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } });
  if (u.includes("/auth/v1/token")) return json(route, session());
  if (u.includes("/auth/v1/logout")) return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*" } });
  if (u.includes("/rest/v1/customers") || u.includes("/rest/v1/orders")) {
    const t = u.includes("customers") ? "customers" : "orders";
    if (req.method() === "POST") { sent[t]++; if (t === "orders") sent.lastOrder = req.postDataJSON(); return route.fulfill({ status: 201, headers: { "access-control-allow-origin": "*" } }); }
    return json(route, []);
  }
  return json(route, {});
});

const settings = () => p.getByRole("button", { name: "ترتیبات", exact: true }).click();
await p.goto(base);
await p.getByText("ابھی کوئی آرڈر نہیں").waitFor();
await p.getByRole("button", { name: "نیا آرڈر" }).first().click();
await p.locator("#nm").fill("محمد علی"); await p.locator("#ph").fill("03001234567"); await p.locator("#tt").fill("4000");
await p.getByRole("button", { name: "محفوظ کریں" }).click();
await p.waitForSelector(".row");

// signup needs 8+ chars, login does not
await settings();
await p.locator("#em").fill("t@example.com"); await p.locator("#pw").fill("abc123");
await p.getByRole("button", { name: "نیا اکاؤنٹ بنائیں" }).click();
await p.getByText("کم از کم 8 حروف کا رکھیں").waitFor();
await p.locator("#pw").fill("12345678");
await p.getByRole("button", { name: "نیا اکاؤنٹ بنائیں" }).click();
await p.getByText("بہت آسان ہے").waitFor();
ok("easy password refused on signup", true);
ok("signup rejects short password", true);

// login -> sync uploads the order
await p.getByRole("button", { name: "لاگ ان", exact: true }).click();
await p.getByRole("button", { name: "لاگ آؤٹ", exact: true }).waitFor();
await p.waitForFunction(() => !!localStorage.getItem("darzi-uid"));
ok("logged in, synced, account remembered", sent.orders >= 1 && sent.customers >= 1);
ok("order upload carries the payments history", Array.isArray(sent.lastOrder?.payments));

// log out but keep records
await p.getByRole("button", { name: "لاگ آؤٹ", exact: true }).click();
await p.getByRole("button", { name: "لاگ آؤٹ، ریکارڈ فون پر رہے" }).click();
await p.getByRole("button", { name: "لاگ ان", exact: true }).waitFor();
ok("logout keeps records", (await p.evaluate(() => localStorage.getItem("darzi-uid"))) !== null);

// another account tries to log in on this phone -> refused
uid = "22222222-2222-2222-2222-222222222222";
await p.locator("#em").fill("other@example.com"); await p.locator("#pw").fill("abc123");
const before = { ...sent };
await p.getByRole("button", { name: "لاگ ان", exact: true }).click();
await p.getByText("کسی اور اکاؤنٹ کا ہے").waitFor();
ok("other account refused, nothing uploaded to it", sent.orders === before.orders && sent.customers === before.customers);
await p.getByRole("button", { name: "لاگ ان", exact: true }).waitFor();

// same account again -> fine; then logout + erase
uid = "11111111-1111-1111-1111-111111111111";
await p.locator("#em").fill("t@example.com"); await p.locator("#pw").fill("abc123");
await p.getByRole("button", { name: "لاگ ان", exact: true }).click();
await p.getByRole("button", { name: "لاگ آؤٹ", exact: true }).waitFor();
await p.getByRole("button", { name: "لاگ آؤٹ", exact: true }).click();
await p.getByRole("button", { name: "لاگ آؤٹ اور اس فون سے ریکارڈ مٹائیں" }).click();
await p.getByText("ابھی کوئی آرڈر نہیں").waitFor({ timeout: 15000 });
ok("logout+erase empties the phone", !(await p.locator("body").innerText()).includes("محمد علی"));
ok("account marker cleared", (await p.evaluate(() => localStorage.getItem("darzi-uid"))) === null);

// after erase another account can log in
uid = "22222222-2222-2222-2222-222222222222";
await settings();
await p.locator("#em").fill("other@example.com"); await p.locator("#pw").fill("abc123");
await p.getByRole("button", { name: "لاگ ان", exact: true }).click();
await p.getByRole("button", { name: "لاگ آؤٹ", exact: true }).waitFor();
ok("other account can log in after erase", true);

// forgot the accounts PIN while logged in: the account password removes it
await p.locator(".sheet .hbtn").first().click().catch(() => {});
await p.keyboard.press("Escape");
await settings();
const kcard = p.locator("section.card", { hasText: "حساب کا PIN" });
const type = async (pin) => { for (const d of pin) await p.locator(".key", { hasText: new RegExp(`^${d}$`) }).click(); };
await kcard.getByRole("button", { name: "PIN لگائیں" }).click();
await type("2468"); await p.getByText("PIN دوبارہ لکھیں").waitFor();
await type("2468"); await p.getByText("حساب کا PIN لگا ہوا ہے").waitFor();
await p.getByRole("button", { name: "بند کریں" }).first().click();
await p.getByRole("button", { name: "حساب", exact: true }).first().click();
await p.locator(".kl").waitFor();
await p.getByRole("button", { name: "PIN بھول گئے؟" }).click();
await p.getByText("اپنے اکاؤنٹ کا پاس ورڈ لکھیں").waitFor();
ok("logged in: forgot offers the account password", true);
await p.locator(".kl input[type=password]").fill("x");
await p.getByRole("button", { name: "PIN ہٹائیں" }).click();
await p.locator(".kh-hero").waitFor();
ok("account password removes the accounts PIN and opens the page", (await p.evaluate(() => localStorage.getItem("darzi-lock-khata"))) === null);
ok("no page errors", errs.length === 0);
if (errs.length) console.log(errs);
await b.close();
