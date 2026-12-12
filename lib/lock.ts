// PIN lock: a screen lock for the app, not encryption of the data on the phone.
// The PIN is stored only as a salted PBKDF2 hash. Wrong guesses are slowed down.

// Two independent locks: "app" (the whole app) and "khata" (only the accounts page). Each is optional.
export type Scope = "app" | "khata";
const KEYS: Record<Scope, { rec: string; fails: string }> = {
  app: { rec: "darzi-lock", fails: "darzi-lock-fails" },
  khata: { rec: "darzi-lock-khata", fails: "darzi-lock-fails-khata" },
};
const ITER = 150_000;
export const PIN_LEN = 4;
/** Lock again when the app comes back after being away at least this long. */
export const LOCK_AFTER_MS = 30_000;

interface Rec { salt: string; hash: string; it: number }
interface Fails { n: number; until: number }

const toB64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b instanceof Uint8Array ? b : new Uint8Array(b))));
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function derive(pin: string, salt: Uint8Array, it: number) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations: it }, key, 256);
  return toB64(bits);
}

const read = (scope: Scope): Rec | null => {
  try {
    const r = JSON.parse(localStorage.getItem(KEYS[scope].rec) ?? "null");
    return r && typeof r.salt === "string" && typeof r.hash === "string" ? r : null;
  } catch { return null; }
};

export const hasPin = (scope: Scope = "app") => read(scope) !== null;
export const validPin = (p: string) => /^\d{4}$/.test(p);
export const lockSupported = () => typeof crypto !== "undefined" && !!crypto.subtle;

export async function setPin(pin: string, scope: Scope = "app") {
  if (!validPin(pin)) throw new Error("bad pin");
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const rec: Rec = { salt: toB64(salt), hash: await derive(pin, salt, ITER), it: ITER };
  localStorage.setItem(KEYS[scope].rec, JSON.stringify(rec));
  resetFails(scope);
}

export function clearPin(scope: Scope = "app") {
  try { localStorage.removeItem(KEYS[scope].rec); localStorage.removeItem(KEYS[scope].fails); } catch {}
}

// ---- wrong-guess slowdown ----
const readFails = (scope: Scope): Fails => {
  try {
    const f = JSON.parse(localStorage.getItem(KEYS[scope].fails) ?? "null");
    return f && Number.isFinite(f.n) && Number.isFinite(f.until) ? f : { n: 0, until: 0 };
  } catch { return { n: 0, until: 0 }; }
};
const resetFails = (scope: Scope) => { try { localStorage.removeItem(KEYS[scope].fails); } catch {} };
/** Seconds left before another guess is allowed (0 = allowed now). */
export const waitSeconds = (now = Date.now(), scope: Scope = "app") => Math.max(0, Math.ceil((readFails(scope).until - now) / 1000));
function recordFail(scope: Scope, now = Date.now()) {
  const n = readFails(scope).n + 1;
  // 5 free tries, then 30 s, 60 s, 120 s ... up to an hour
  const until = n >= 5 ? now + Math.min(3600, 30 * 2 ** (n - 5)) * 1000 : 0;
  try { localStorage.setItem(KEYS[scope].fails, JSON.stringify({ n, until })); } catch {}
}

/** true = correct PIN. A wrong PIN is counted; while waiting, always false without counting. */
export async function verifyPin(pin: string, scope: Scope = "app"): Promise<boolean> {
  const rec = read(scope);
  if (!rec) return true;
  if (waitSeconds(Date.now(), scope) > 0 || !validPin(pin)) return false;
  const h = await derive(pin, fromB64(rec.salt), rec.it || ITER);
  let diff = h.length ^ rec.hash.length;
  for (let i = 0; i < h.length; i++) diff |= h.charCodeAt(i) ^ (rec.hash.charCodeAt(i) || 0);
  if (diff === 0) { resetFails(scope); return true; }
  recordFail(scope);
  return false;
}
