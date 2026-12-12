import type { Customer, Order } from "./types";

// Local-first sync, last-write-wins on updatedAt. Pure logic so it can be tested
// without a browser or a real Supabase project.

export type CustomerRow = Omit<Customer, "photo">;
export type OrderRow = Omit<Order, "voice">;

export interface Store {
  customers(): Promise<Customer[]>;
  orders(): Promise<Order[]>;
  putCustomer(c: Customer): Promise<void>;
  putOrder(o: Order): Promise<void>;
  removeOrder(id: string): Promise<void>; // hard delete (only used by purge)
}

export interface Remote {
  pullCustomers(since: number): Promise<CustomerRow[]>;
  pullOrders(since: number): Promise<OrderRow[]>;
  upsertCustomer(r: CustomerRow): Promise<void>;
  upsertOrder(r: OrderRow): Promise<void>;
  upload(path: string, blob: Blob): Promise<void>;
  download(path: string): Promise<Blob>;
  /** Hard-deletes orders flagged deleted and last changed before `before` (and their voice files). Returns their ids. */
  purgeDeletedOrders(before: number): Promise<string[]>;
}

export interface SyncResult {
  pulled: number;
  pushed: number;
  /** orders dropped from this phone because they were deleted and purged elsewhere while it was away */
  removed: number;
  since: number; // store and pass to the next sync
}

const SKEW_MS = 60_000; // re-look a little into the past to tolerate clock differences
// Deleted orders vanish from the cloud after PURGE_DAYS (see below). A phone that stayed offline
// almost that long may never have heard about a deletion, so it does a full comparison instead.
const STALE_MS = 25 * 86_400_000;

const strip = <T extends { photo?: Blob; voice?: Blob }>(x: T) => {
  const { photo: _p, voice: _v, ...row } = x as T & { photo?: Blob; voice?: Blob };
  return row;
};

export async function syncNow(store: Store, remote: Remote, since: number, uid: string): Promise<SyncResult> {
  const started = Date.now();
  const stale = since > 0 && started - since > STALE_MS;
  const win = stale ? 0 : Math.max(0, since - SKEW_MS);
  let pulled = 0;
  let pushed = 0;
  let removed = 0;

  const [rc, ro] = await Promise.all([remote.pullCustomers(win), remote.pullOrders(win)]);
  const lc = new Map((await store.customers()).map((c) => [c.id, c]));
  const lo = new Map((await store.orders()).map((o) => [o.id, o]));
  const fresh = new Set<string>(); // just pulled: don't echo straight back

  for (const r of rc) {
    const l = lc.get(r.id);
    if (l && r.updatedAt <= l.updatedAt) continue;
    const photo = r.photoPath
      ? l?.photo && l.photoPath === r.photoPath
        ? l.photo
        : await remote.download(r.photoPath)
      : undefined;
    const merged: Customer = { ...r, photo };
    await store.putCustomer(merged);
    lc.set(r.id, merged);
    fresh.add("c" + r.id);
    pulled++;
  }
  for (const r of ro) {
    const l = lo.get(r.id);
    if (l && r.updatedAt <= l.updatedAt) continue;
    const voice = r.voicePath
      ? l?.voice && l.voicePath === r.voicePath
        ? l.voice
        : await remote.download(r.voicePath)
      : undefined;
    const merged: Order = { ...r, voice };
    await store.putOrder(merged);
    lo.set(r.id, merged);
    fresh.add("o" + r.id);
    pulled++;
  }

  if (stale) {
    // Everything the cloud still has was just pulled. A local order that is missing from it and has
    // not been edited since the last sync was purged elsewhere: drop it, don't push it back.
    const inCloud = new Set(ro.map((r) => r.id));
    for (const o of [...lo.values()]) {
      if (inCloud.has(o.id) || o.updatedAt >= since - SKEW_MS) continue;
      await store.removeOrder(o.id);
      lo.delete(o.id);
      removed++;
    }
  }

  for (const c of lc.values()) {
    const needsMedia = !!c.photo && !c.photoPath;
    if (fresh.has("c" + c.id) && !needsMedia) continue;
    if (c.updatedAt < since && !needsMedia) continue;
    let next = c;
    if (c.photo && !c.photoPath) {
      const path = `${uid}/customers/${c.id}`;
      await remote.upload(path, c.photo);
      next = { ...c, photoPath: path };
      await store.putCustomer(next);
    }
    await remote.upsertCustomer(strip(next));
    pushed++;
  }
  for (const o of lo.values()) {
    const needsMedia = !!o.voice && !o.voicePath;
    if (fresh.has("o" + o.id) && !needsMedia) continue;
    if (o.updatedAt < since && !needsMedia) continue;
    let next = o;
    if (o.voice && !o.voicePath) {
      const path = `${uid}/orders/${o.id}`;
      await remote.upload(path, o.voice);
      next = { ...o, voicePath: path };
      await store.putOrder(next);
    }
    await remote.upsertOrder(strip(next));
    pushed++;
  }

  return { pulled, pushed, removed, since: started };
}

// ---- purge: soft-deleted orders are really removed after a while ----
// Soft delete exists so other phones learn about a deletion. After PURGE_DAYS every
// phone has had time to hear about it, so the order (and its voice note) can go for good.
export const PURGE_DAYS = 30;
export const PURGE_MS = PURGE_DAYS * 86_400_000;

/**
 * remote given  -> cloud rows are purged first; locally only orders the cloud confirmed are removed
 *                  (an old delete that was never uploaded must not vanish before others hear of it).
 * remote null   -> local-only use: remove old deleted orders from this phone.
 * Returns how many orders were removed locally.
 */
export async function purgeDeleted(store: Store, remote: Remote | null, now = Date.now()): Promise<number> {
  const before = now - PURGE_MS;
  const confirmed = remote ? new Set(await remote.purgeDeletedOrders(before)) : null;
  let n = 0;
  for (const o of await store.orders()) {
    if (!o.deleted) continue;
    const ok = confirmed ? confirmed.has(o.id) : o.updatedAt < before;
    if (!ok) continue;
    await store.removeOrder(o.id);
    n++;
  }
  return n;
}
