import { DEFAULT_MEASURES, MEASURE_FIELDS, type Customer, type Measures, type Order, type Status } from "./types";
import { todayStr } from "./util";

// Backup files come from outside the app, so never trust their shape.
const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const num = (v: unknown, def: number, max = 1e9) =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= max ? v : def;
const okId = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 64;
const STATUSES: Status[] = ["sewing", "ready", "delivered"];

export const MAX_BACKUP_BYTES = 300 * 1024 * 1024;
export const MAX_RECORDS = 20000;

export const isDataUrl = (v: unknown, kind: "image" | "audio"): v is string =>
  typeof v === "string" && v.startsWith(`data:${kind}/`);

export function cleanCustomer(x: unknown): Omit<Customer, "photo"> | null {
  const r = x as Record<string, unknown> | null;
  if (!r || typeof r !== "object" || !okId(r.id)) return null;
  return {
    id: r.id,
    name: str(r.name, 100).trim() || "—",
    phone: str(r.phone, 30),
    createdAt: num(r.createdAt, Date.now(), 4e12),
    updatedAt: Date.now(), // stamped so the restored data syncs to the cloud
  };
}

function cleanPayments(v: unknown): Order["payments"] {
  if (!Array.isArray(v)) return undefined;
  const out: NonNullable<Order["payments"]> = [];
  for (const x of v.slice(0, 200)) {
    const r = x as Record<string, unknown> | null;
    if (!r || typeof r !== "object") continue;
    const amount = num(r.amount, 0, 1e8);
    if (amount > 0) out.push({ at: num(r.at, 0, 4e12), amount });
  }
  return out;
}

export function cleanOrder(x: unknown): Omit<Order, "voice"> | null {
  const r = x as Record<string, unknown> | null;
  if (!r || typeof r !== "object" || !okId(r.id) || !okId(r.customerId)) return null;
  const m = (r.measures && typeof r.measures === "object" ? r.measures : {}) as Record<string, unknown>;
  const measures = { ...DEFAULT_MEASURES } as Measures;
  for (const k of MEASURE_FIELDS) measures[k] = num(m[k], DEFAULT_MEASURES[k], 200);
  const due = typeof r.due === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.due) ? r.due : todayStr();
  return {
    id: r.id,
    customerId: r.customerId,
    count: Math.max(1, Math.min(100, Math.round(num(r.count, 1, 100)))),
    measures,
    due,
    total: num(r.total, 0),
    paid: num(r.paid, 0),
    payments: cleanPayments(r.payments),
    status: STATUSES.includes(r.status as Status) ? (r.status as Status) : "sewing",
    deleted: r.deleted === true,
    createdAt: num(r.createdAt, Date.now(), 4e12),
    updatedAt: Date.now(),
  };
}
