import assert from "node:assert/strict";
import { monthStats, overall, paymentsOf, shiftMonth, withPayment } from "../lib/ledger";
import { cleanOrder } from "../lib/validate";
import { DEFAULT_MEASURES, type Order } from "../lib/types";

const t = (y: number, m: number, d: number) => new Date(y, m, d, 12).getTime();
const order = (o: Partial<Order>): Order => ({
  id: "o", customerId: "c", count: 1, measures: { ...DEFAULT_MEASURES }, due: "2026-12-20", total: 1000, paid: 0,
  status: "sewing", createdAt: t(2026, 11, 3), updatedAt: t(2026, 11, 3), ...o,
});

// legacy order (no history) = one payment on the day it was made
assert.deepEqual(paymentsOf(order({ paid: 400 })), [{ at: t(2026, 11, 3), amount: 400 }]);
assert.deepEqual(paymentsOf(order({ paid: 0 })), []);

// receiving money keeps the old advance as its own entry and never goes past the total
let o = order({ paid: 400 });
o = withPayment(o, 300, t(2026, 11, 9));
assert.equal(o.paid, 700);
assert.deepEqual(o.payments, [{ at: t(2026, 11, 3), amount: 400 }, { at: t(2026, 11, 9), amount: 300 }]);
o = withPayment(o, 999, t(2026, 11, 10));
assert.equal(o.paid, 1000, "capped at the total");
assert.equal(o.payments!.at(-1)!.amount, 300, "only what was still due is recorded");
assert.equal(withPayment(o, 50), o, "nothing due: unchanged");
assert.equal(withPayment(order({ total: 0 }), 200).paid, 200, "no total set: any amount");

// month figures: suits/billed by the day the order was taken, money by the day it came in
const dec = { y: 2026, m: 11 }, nov = shiftMonth(dec, -1);
assert.deepEqual(nov, { y: 2026, m: 10 });
assert.deepEqual(shiftMonth({ y: 2026, m: 0 }, -1), { y: 2025, m: 11 });
assert.deepEqual(shiftMonth({ y: 2026, m: 11 }, 1), { y: 2027, m: 0 });
const list = [
  order({ id: "a", count: 2, total: 5000, createdAt: t(2026, 10, 20), payments: [{ at: t(2026, 10, 20), amount: 2000 }, { at: t(2026, 11, 5), amount: 1000 }], paid: 3000 }),
  order({ id: "b", count: 3, total: 9000, createdAt: t(2026, 11, 2), payments: [{ at: t(2026, 11, 2), amount: 9000 }], paid: 9000, status: "delivered" }),
];
assert.deepEqual(monthStats(list, dec), { suits: 3, orders: 1, billed: 9000, earned: 10000 });
assert.deepEqual(monthStats(list, nov), { suits: 2, orders: 1, billed: 5000, earned: 2000 });
assert.deepEqual(overall(list), { open: 1, owed: 2000, owingPeople: 1 });

// backup files are untrusted: payments are cleaned
const raw = { id: "x", customerId: "c", payments: [{ at: 5, amount: 10 }, { at: "no", amount: 7 }, { at: 1, amount: -3 }, { at: 2, amount: NaN }, null, "junk"] };
assert.deepEqual(cleanOrder(raw)!.payments, [{ at: 5, amount: 10 }, { at: 0, amount: 7 }]);
assert.equal(cleanOrder({ id: "x", customerId: "c" })!.payments, undefined, "no history stays legacy");
assert.equal(cleanOrder({ id: "x", customerId: "c", payments: Array.from({ length: 500 }, () => ({ at: 1, amount: 1 })) })!.payments!.length, 200);
console.log("ledger tests: all passed");
