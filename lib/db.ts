import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { Customer, Order } from "./types";
import { blobToDataUrl, dataUrlToBlob } from "./util";
import { decryptBackup, encryptBackup, isEncryptedBackup } from "./crypt";
import { MAX_BACKUP_BYTES, MAX_RECORDS, cleanCustomer, cleanOrder, isDataUrl } from "./validate";

export const SHOP_KEY = "darzi-shop-name";

interface DarziDB extends DBSchema {
  customers: { key: string; value: Customer };
  orders: { key: string; value: Order };
}

let dbp: Promise<IDBPDatabase<DarziDB>> | null = null;
const db = () =>
  (dbp ??= openDB<DarziDB>("darzi", 1, {
    upgrade(d) {
      d.createObjectStore("customers", { keyPath: "id" });
      d.createObjectStore("orders", { keyPath: "id" });
    },
  }));

// Older records may lack updatedAt; treat createdAt as that.
export const getCustomers = async () =>
  (await (await db()).getAll("customers")).map((c) => ({ ...c, updatedAt: c.updatedAt ?? c.createdAt }));
export const getOrders = async () =>
  (await (await db()).getAll("orders")).map((o) => ({ ...o, updatedAt: o.updatedAt ?? o.createdAt }));
export const putCustomer = async (c: Customer) => void (await db()).put("customers", c);
export const putOrder = async (o: Order) => void (await db()).put("orders", o);
export const removeOrder = async (id: string) => void (await db()).delete("orders", id);

/** Erases every record on this phone (used when the PIN is forgotten). Cloud copies are not touched. */
export async function wipeLocal() {
  try { (await dbp)?.close(); } catch {}
  dbp = null;
  await new Promise<void>((done) => {
    const r = indexedDB.deleteDatabase("darzi");
    r.onsuccess = r.onerror = r.onblocked = () => done();
  });
  try {
    for (const k of [SHOP_KEY, "darzi-sync-since", "darzi-last-backup", "darzi-uid"]) localStorage.removeItem(k);
  } catch {}
}

// ---- backup / restore (JSON file, photos + voice notes included) ----
interface BackupFile {
  app: "darzi";
  version: 1;
  at: number;
  shop?: string;
  customers: (Omit<Customer, "photo" | "updatedAt"> & { photo?: string; updatedAt?: number })[];
  orders: (Omit<Order, "voice" | "updatedAt"> & { voice?: string; updatedAt?: number })[];
}

/** With a password the file is locked (AES) and can only be restored with that password. */
export async function exportAll(password?: string): Promise<Blob> {
  const [customers, orders] = await Promise.all([getCustomers(), getOrders()]);
  const data: BackupFile = {
    app: "darzi",
    version: 1,
    at: Date.now(),
    shop: (() => { try { return localStorage.getItem(SHOP_KEY) ?? undefined; } catch { return undefined; } })(),
    customers: await Promise.all(
      customers.map(async (c) => ({
        ...c,
        photo: c.photo ? await blobToDataUrl(c.photo) : undefined,
      })),
    ),
    orders: await Promise.all(
      orders.map(async (o) => ({
        ...o,
        voice: o.voice ? await blobToDataUrl(o.voice) : undefined,
      })),
    ),
  };
  const json = new Blob([JSON.stringify(data)], { type: "application/json" });
  return password ? encryptBackup(json, password) : json;
}

export async function importAll(file: File, password?: string): Promise<number> {
  if (file.size > MAX_BACKUP_BYTES) throw new Error("too big");
  const text = (await isEncryptedBackup(file)) ? await decryptBackup(file, password) : await file.text();
  const data = JSON.parse(text) as BackupFile;
  if (data.app !== "darzi" || !Array.isArray(data.customers) || !Array.isArray(data.orders))
    throw new Error("bad backup");
  if (data.customers.length + data.orders.length > MAX_RECORDS) throw new Error("too many records");
  if (typeof data.shop === "string" && data.shop) {
    try { localStorage.setItem(SHOP_KEY, data.shop.slice(0, 40)); } catch {}
  }
  const d = await db();
  let n = 0;
  for (const raw of data.customers) {
    const c = cleanCustomer(raw);
    if (!c) continue;
    const p = (raw as { photo?: unknown }).photo;
    await d.put("customers", { ...c, photo: isDataUrl(p, "image") ? await dataUrlToBlob(p) : undefined });
  }
  for (const raw of data.orders) {
    const o = cleanOrder(raw);
    if (!o) continue;
    const v = (raw as { voice?: unknown }).voice;
    await d.put("orders", { ...o, voice: isDataUrl(v, "audio") ? await dataUrlToBlob(v) : undefined });
    n++;
  }
  return n;
}
