import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getCustomers, getOrders, putCustomer, putOrder, removeOrder } from "./db";
import { purgeDeleted, syncNow, type CustomerRow, type OrderRow, type Remote, type Store } from "./sync";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const cloudConfigured = !!(URL && KEY);

let client: SupabaseClient | null = null;
export const sb = () => (client ??= createClient(URL!, KEY!, { auth: { persistSession: true, autoRefreshToken: true } }));

export async function currentUser() {
  if (!cloudConfigured) return null;
  const { data } = await sb().auth.getSession();
  return data.session?.user ?? null;
}
export const signIn = (email: string, password: string) => sb().auth.signInWithPassword({ email, password });
export const signUp = (email: string, password: string) => sb().auth.signUp({ email, password });
export const signOut = () => sb().auth.signOut();
/** Sends a "set a new password" email. The link brings the person back to this app. */
export const sendReset = (email: string) => sb().auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
export const setNewPassword = (password: string) => sb().auth.updateUser({ password });
/**
 * Calls `cb` when the person opens the link from the reset email (the browser is then logged in
 * for a moment so a new password can be set). Returns an unsubscribe function.
 */
export function onRecovery(cb: (userId: string) => void) {
  if (!cloudConfigured) return () => {};
  const { data } = sb().auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY" && session) cb(session.user.id);
  });
  return () => data.subscription.unsubscribe();
}

// ---- row mapping (camelCase <-> snake_case) ----
const cOut = (uid: string, r: CustomerRow) => ({
  user_id: uid, id: r.id, name: r.name, phone: r.phone, photo_path: r.photoPath ?? null,
  created_at: r.createdAt, updated_at: r.updatedAt,
});
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const cIn = (r: any): CustomerRow => ({
  id: r.id, name: r.name, phone: r.phone ?? "", photoPath: r.photo_path ?? undefined,
  createdAt: Number(r.created_at), updatedAt: Number(r.updated_at),
});
const oOut = (uid: string, r: OrderRow) => ({
  user_id: uid, id: r.id, customer_id: r.customerId, count: r.count, measures: r.measures,
  voice_path: r.voicePath ?? null, due: r.due, total: r.total, paid: r.paid, payments: r.payments ?? [], status: r.status,
  deleted: !!r.deleted, created_at: r.createdAt, updated_at: r.updatedAt,
});
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const oIn = (r: any): OrderRow => ({
  id: r.id, customerId: r.customer_id, count: r.count, measures: r.measures,
  voicePath: r.voice_path ?? undefined, due: r.due, total: Number(r.total), paid: Number(r.paid),
  payments: Array.isArray(r.payments) && r.payments.length ? r.payments : undefined,
  status: r.status, deleted: !!r.deleted, createdAt: Number(r.created_at), updatedAt: Number(r.updated_at),
});

const PAGE = 1000; // Supabase returns at most 1000 rows per request, so read in pages

function remoteFor(uid: string): Remote {
  const c = sb();
  const fail = (e: { message: string } | null) => {
    if (e) throw new Error(e.message);
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async function pullAll(table: "customers" | "orders", since: number): Promise<any[]> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const out: any[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await c.from(table).select("*").gt("updated_at", since)
        .order("updated_at", { ascending: true }).order("id", { ascending: true }).range(from, from + PAGE - 1);
      fail(error);
      const rows = data ?? [];
      out.push(...rows);
      if (rows.length < PAGE) return out;
    }
  }
  return {
    async pullCustomers(since) {
      return (await pullAll("customers", since)).map(cIn);
    },
    async pullOrders(since) {
      return (await pullAll("orders", since)).map(oIn);
    },
    async upsertCustomer(r) {
      fail((await c.from("customers").upsert(cOut(uid, r), { onConflict: "user_id,id" })).error);
    },
    async upsertOrder(r) {
      fail((await c.from("orders").upsert(oOut(uid, r), { onConflict: "user_id,id" })).error);
    },
    async upload(path, blob) {
      fail((await c.storage.from("media").upload(path, blob, { upsert: true, contentType: (blob.type || "").split(";")[0] || undefined })).error);
    },
    async download(path) {
      const { data, error } = await c.storage.from("media").download(path);
      fail(error);
      return data!;
    },
    async purgeDeletedOrders(before) {
      const { data, error } = await c.from("orders").select("id,voice_path").eq("deleted", true).lt("updated_at", before);
      fail(error);
      const rows = data ?? [];
      if (!rows.length) return [];
      const files = rows.map((r) => r.voice_path as string | null).filter((x): x is string => !!x);
      // files first: if this fails nothing is deleted and the next sync retries
      if (files.length) fail((await c.storage.from("media").remove(files)).error);
      const ids = rows.map((r) => r.id as string);
      fail((await c.from("orders").delete().in("id", ids)).error);
      return ids;
    },
  };
}

const store: Store = { customers: getCustomers, orders: getOrders, putCustomer, putOrder, removeOrder };

export const SINCE_KEY = "darzi-sync-since";
/** The account this phone's records belong to (set after a sync). Stops two accounts mixing on one phone. */
export const UID_KEY = "darzi-uid";
export const storedUid = () => { try { return localStorage.getItem(UID_KEY); } catch { return null; } };
export const readSince = () => {
  try { return Number(localStorage.getItem(SINCE_KEY)) || 0; } catch { return 0; }
};

let running = false;
/** Returns null if skipped (not configured / not logged in / already running). */
export async function runSync() {
  if (running || !cloudConfigured) return null;
  const user = await currentUser();
  if (!user) return null;
  running = true;
  try {
    const r = await syncNow(store, remoteFor(user.id), readSince(), user.id);
    try { localStorage.setItem(SINCE_KEY, String(r.since)); localStorage.setItem(UID_KEY, user.id); } catch {}
    return r;
  } finally {
    running = false;
  }
}

/**
 * Removes old soft-deleted orders for good. Logged in: cloud + this phone. Not using the cloud
 * (or not logged in): this phone only. Logged in but offline is skipped by the caller catching errors.
 * Returns how many orders were removed from this phone.
 */
export async function runPurge() {
  const user = cloudConfigured ? await currentUser() : null;
  return purgeDeleted(store, user ? remoteFor(user.id) : null);
}
