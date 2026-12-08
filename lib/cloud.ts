import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getCustomers, getOrders, putCustomer, putOrder } from "./db";
import { syncNow, type CustomerRow, type OrderRow, type Remote, type Store } from "./sync";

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
  voice_path: r.voicePath ?? null, due: r.due, total: r.total, paid: r.paid, status: r.status,
  deleted: !!r.deleted, created_at: r.createdAt, updated_at: r.updatedAt,
});
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const oIn = (r: any): OrderRow => ({
  id: r.id, customerId: r.customer_id, count: r.count, measures: r.measures,
  voicePath: r.voice_path ?? undefined, due: r.due, total: Number(r.total), paid: Number(r.paid),
  status: r.status, deleted: !!r.deleted, createdAt: Number(r.created_at), updatedAt: Number(r.updated_at),
});

function remoteFor(uid: string): Remote {
  const c = sb();
  const fail = (e: { message: string } | null) => {
    if (e) throw new Error(e.message);
  };
  return {
    async pullCustomers(since) {
      const { data, error } = await c.from("customers").select("*").gt("updated_at", since);
      fail(error);
      return (data ?? []).map(cIn);
    },
    async pullOrders(since) {
      const { data, error } = await c.from("orders").select("*").gt("updated_at", since);
      fail(error);
      return (data ?? []).map(oIn);
    },
    async upsertCustomer(r) {
      fail((await c.from("customers").upsert(cOut(uid, r), { onConflict: "user_id,id" })).error);
    },
    async upsertOrder(r) {
      fail((await c.from("orders").upsert(oOut(uid, r), { onConflict: "user_id,id" })).error);
    },
    async upload(path, blob) {
      fail((await c.storage.from("media").upload(path, blob, { upsert: true, contentType: blob.type || undefined })).error);
    },
    async download(path) {
      const { data, error } = await c.storage.from("media").download(path);
      fail(error);
      return data!;
    },
  };
}

const store: Store = { customers: getCustomers, orders: getOrders, putCustomer, putOrder };

export const SINCE_KEY = "darzi-sync-since";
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
    try { localStorage.setItem(SINCE_KEY, String(r.since)); } catch {}
    return r;
  } finally {
    running = false;
  }
}
