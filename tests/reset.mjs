// Forgot-password flow against a FAKE Supabase. Build with:
// NEXT_PUBLIC_SUPABASE_URL=https://fake.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=x npx next build
import { createRequire } from "node:module";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const base = process.env.BASE || "http://localhost:3100/";
const b = await chromium.launch();
const ok = (name, cond) => { console.log((cond ? "PASS " : "FAIL ") + name); if (!cond) process.exitCode = 1; };
const errs = [];
const UID = "11111111-1111-1111-1111-111111111111";
const user = (id = UID) => ({ id, aud: "authenticated", email: "t@example.com", app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() });

async function phone() {
  const ctx = await b.newContext({ ...devices["Pixel 7"] });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errs.push(String(e)));
  const seen = { recover: [], put: [], logout: 0 };
  const json = (route, body) => route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
  await ctx.route("https://fake.supabase.co/**", async (route) => {
    const req = route.request(); const u = req.url();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } });
    if (u.includes("/auth/v1/recover")) { seen.recover.push({ url: u, body: req.postData() }); return json(route, {}); }
    if (u.includes("/auth/v1/logout")) { seen.logout++; return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*" } }); }
    if (u.includes("/auth/v1/user")) { if (req.method() === "PUT") seen.put.push(req.postData()); return json(route, user()); }
    if (u.includes("/rest/v1/")) return json(route, []);
    return json(route, {});
  });
  return { ctx, p, seen };
}
const link = `${base}#access_token=a.b.c&expires_in=3600&refresh_token=r&token_type=bearer&type=recovery`;

// 1. ask for the email
{
  const { p, seen } = await phone();
  await p.goto(base);
  await p.getByText("ابھی کوئی آرڈر نہیں").waitFor();
  await p.getByRole("button", { name: "ترتیبات", exact: true }).click();
  await p.getByRole("button", { name: "پاس ورڈ بھول گئے؟" }).click();
  ok("no request without an email", seen.recover.length === 0);
  await p.locator("#em").fill("t@example.com");
  await p.getByRole("button", { name: "پاس ورڈ بھول گئے؟" }).click();
  await p.getByText("ای میل بھیج دی گئی ہے").waitFor();
  ok("reset email requested for that address", seen.recover.length === 1 && seen.recover[0].body.includes("t@example.com"));
  await p.getByRole("button", { name: "پاس ورڈ بھول گئے؟" }).click();
  await p.getByText("ایک منٹ بعد دوبارہ کوشش کریں").waitFor();
  ok("second reset email within a minute is blocked", seen.recover.length === 1);
  ok("link comes back to this app", decodeURIComponent(seen.recover[0].url).includes("redirect_to=" + new URL(base).origin));
}

// 2. open the link from the email -> set a new password (works on a fresh device)
{
  const { p, seen } = await phone();
  await p.goto(link);
  await p.getByRole("heading", { name: "نیا پاس ورڈ" }).waitFor({ timeout: 15000 });
  ok("reset link opens the new-password screen", true);
  await p.locator("#npw").fill("short");
  await p.getByRole("button", { name: "محفوظ", exact: true }).click();
  await p.getByText("کم از کم 8 حروف").first().waitFor();
  ok("short new password refused", seen.put.length === 0);
  await p.locator("#npw").fill("longenough1");
  await p.getByRole("button", { name: "محفوظ", exact: true }).click();
  await p.getByText("پاس ورڈ بدل گیا").waitFor();
  ok("new password saved", seen.put.length === 1 && seen.put[0].includes("longenough1"));
  ok("screen closes afterwards", (await p.getByRole("heading", { name: "نیا پاس ورڈ" }).count()) === 0);
}

// 3. a phone that still holds another account's records must not accept the link
{
  const { ctx, p, seen } = await phone();
  await ctx.addInitScript(() => { if (!localStorage.getItem("darzi-uid")) localStorage.setItem("darzi-uid", "22222222-2222-2222-2222-222222222222"); });
  await p.goto(link);
  await p.getByText("کسی اور اکاؤنٹ کا ہے").waitFor({ timeout: 15000 });
  ok("link refused on a phone holding another account's records", (await p.getByRole("heading", { name: "نیا پاس ورڈ" }).count()) === 0);
  await p.waitForTimeout(500);
  ok("and it logs that session out again", seen.logout >= 1);
}

ok("no page errors", errs.length === 0);
if (errs.length) console.log(errs);
await b.close();
