import type { Order, Payment } from "./types";

// Money bookkeeping. `paid` stays the running total; `payments` says when each part came in,
// which is what the monthly "earned" figure is made from.

export const MAX_PAYMENTS = 200;

/** Payments of an order. Orders made before the history existed count as one payment on the day they were made. */
export function paymentsOf(o: Order): Payment[] {
  if (o.payments && o.payments.length) return o.payments;
  return o.paid > 0 ? [{ at: o.createdAt, amount: o.paid }] : [];
}

/** The order after receiving `amount` (never more than what is still due when a total is set). */
export function withPayment(o: Order, amount: number, now = Date.now()): Order {
  const room = o.total > 0 ? Math.max(0, o.total - o.paid) : amount;
  const add = Math.min(amount, room);
  if (!(add > 0)) return o;
  const list = [...paymentsOf(o), { at: now, amount: add }];
  return { ...o, paid: o.paid + add, payments: list.slice(-MAX_PAYMENTS) };
}

export interface Month { y: number; m: number } // m: 0-11

export const monthOf = (t: number): Month => { const d = new Date(t); return { y: d.getFullYear(), m: d.getMonth() }; };
export const sameMonth = (t: number, k: Month) => { const d = new Date(t); return d.getFullYear() === k.y && d.getMonth() === k.m; };
export const shiftMonth = (k: Month, by: number): Month => {
  const i = k.y * 12 + k.m + by;
  return { y: Math.floor(i / 12), m: ((i % 12) + 12) % 12 };
};
export const monthKey = (k: Month) => k.y * 12 + k.m;

export interface MonthStats {
  suits: number;   // suits taken in this month
  orders: number;  // orders taken in this month
  billed: number;  // total price of the orders taken in this month
  earned: number;  // money received in this month (for any order)
}

/** Figures for one month. `orders` must already exclude deleted ones. */
export function monthStats(orders: Order[], k: Month): MonthStats {
  let suits = 0, count = 0, billed = 0, earned = 0;
  for (const o of orders) {
    if (sameMonth(o.createdAt, k)) { suits += o.count; count++; billed += o.total; }
    for (const p of paymentsOf(o)) if (sameMonth(p.at, k)) earned += p.amount;
  }
  return { suits, orders: count, billed, earned };
}

export interface Overall {
  open: number;      // orders not delivered yet
  owed: number;      // money still to receive, all orders
  owingPeople: number;
}

export function overall(orders: Order[]): Overall {
  let open = 0, owed = 0;
  const who = new Set<string>();
  for (const o of orders) {
    if (o.status !== "delivered") open++;
    const left = o.total - o.paid;
    if (left > 0) { owed += left; who.add(o.customerId); }
  }
  return { open, owed, owingPeople: who.size };
}
