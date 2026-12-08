import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { Customer, Order } from "./types";
import { blobToDataUrl, dataUrlToBlob } from "./util";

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

// ---- backup / restore (JSON file, photos + voice notes included) ----
interface BackupFile {
  app: "darzi";
  version: 1;
  at: number;
  customers: (Omit<Customer, "photo" | "updatedAt"> & { photo?: string; updatedAt?: number })[];
  orders: (Omit<Order, "voice" | "updatedAt"> & { voice?: string; updatedAt?: number })[];
}

export async function exportAll(): Promise<Blob> {
  const [customers, orders] = await Promise.all([getCustomers(), getOrders()]);
  const data: BackupFile = {
    app: "darzi",
    version: 1,
    at: Date.now(),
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
  return new Blob([JSON.stringify(data)], { type: "application/json" });
}

export async function importAll(file: File): Promise<number> {
  const data = JSON.parse(await file.text()) as BackupFile;
  if (data.app !== "darzi" || !Array.isArray(data.customers) || !Array.isArray(data.orders))
    throw new Error("bad backup");
  const d = await db();
  for (const c of data.customers) {
    await d.put("customers", {
      ...c,
      updatedAt: Date.now(),
      photo: c.photo ? await dataUrlToBlob(c.photo) : undefined,
    });
  }
  for (const o of data.orders) {
    await d.put("orders", {
      ...o,
      updatedAt: Date.now(),
      voice: o.voice ? await dataUrlToBlob(o.voice) : undefined,
    });
  }
  return data.orders.length;
}
