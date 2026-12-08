import assert from "node:assert/strict";
import { syncNow, type CustomerRow, type OrderRow, type Remote, type Store } from "../lib/sync";
import { DEFAULT_MEASURES, type Customer, type Order } from "../lib/types";

// In-memory "cloud" shared by two fake phones.
function makeCloud() {
  const c = new Map<string, CustomerRow>();
  const o = new Map<string, OrderRow>();
  const files = new Map<string, Blob>();
  const remote: Remote = {
    async pullCustomers(s) { return [...c.values()].filter((r) => r.updatedAt > s); },
    async pullOrders(s) { return [...o.values()].filter((r) => r.updatedAt > s); },
    async upsertCustomer(r) { c.set(r.id, { ...r }); },
    async upsertOrder(r) { o.set(r.id, { ...r }); },
    async upload(p, b) { files.set(p, b); },
    async download(p) { const f = files.get(p); if (!f) throw new Error("missing " + p); return f; },
  };
  return { remote, c, o, files };
}
function makePhone() {
  const c = new Map<string, Customer>();
  const o = new Map<string, Order>();
  const store: Store = {
    async customers() { return [...c.values()]; },
    async orders() { return [...o.values()]; },
    async putCustomer(x) { c.set(x.id, x); },
    async putOrder(x) { o.set(x.id, x); },
  };
  return { store, c, o, since: 0 };
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
type Phone = ReturnType<typeof makePhone>;
async function sync(p: Phone, r: Remote) {
  const res = await syncNow(p.store, r, p.since, "u1");
  p.since = res.since;
  return res;
}

const cust = (id: string, name: string, photo?: Blob): Customer => ({ id, name, phone: "0300", photo, createdAt: Date.now(), updatedAt: Date.now() });
const order = (id: string, customerId: string, voice?: Blob): Order => ({
  id, customerId, count: 1, measures: { ...DEFAULT_MEASURES }, voice, due: "2026-12-20",
  total: 4000, paid: 1500, status: "sewing", createdAt: Date.now(), updatedAt: Date.now(),
});

(async () => {
  const cloud = makeCloud();
  const A = makePhone();
  const B = makePhone();

  // 1. A creates data with media; first sync uploads everything.
  A.c.set("c1", cust("c1", "Ali", new Blob(["photo-bytes"], { type: "image/jpeg" })));
  A.o.set("o1", order("o1", "c1", new Blob(["voice-bytes"], { type: "audio/webm" })));
  await sleep(5); // avoid same-millisecond edge (harmless extra upsert in real life)
  let r = await sync(A, cloud.remote);
  assert.equal(r.pushed, 2);
  assert.equal(cloud.files.size, 2, "photo + voice uploaded");
  assert.ok(A.c.get("c1")!.photoPath && A.o.get("o1")!.voicePath, "paths stored locally");

  // 2. New phone B (lost phone / restore) pulls everything including media.
  r = await sync(B, cloud.remote);
  assert.equal(r.pulled, 2);
  assert.equal(B.c.get("c1")!.name, "Ali");
  assert.equal(await B.o.get("o1")!.voice!.text(), "voice-bytes");
  assert.equal(await B.c.get("c1")!.photo!.text(), "photo-bytes");

  // 3. Nothing changed -> nothing sent, nothing pulled (no echo loops).
  r = await sync(A, cloud.remote);
  assert.deepEqual([r.pulled, r.pushed], [0, 0]);
  r = await sync(B, cloud.remote);
  assert.deepEqual([r.pulled, r.pushed], [0, 0]);

  // 4. B marks the order ready; A receives it.
  await sleep(5);
  B.o.set("o1", { ...B.o.get("o1")!, status: "ready", updatedAt: Date.now() });
  r = await sync(B, cloud.remote);
  assert.equal(r.pushed, 1);
  r = await sync(A, cloud.remote);
  assert.equal(r.pulled, 1);
  assert.equal(A.o.get("o1")!.status, "ready");
  assert.ok(A.o.get("o1")!.voice, "voice kept after pulling an update");

  // 5. Concurrent edits: the later one wins on both phones.
  await sleep(5);
  A.o.set("o1", { ...A.o.get("o1")!, paid: 2000, updatedAt: Date.now() });
  await sleep(5);
  B.o.set("o1", { ...B.o.get("o1")!, paid: 4000, updatedAt: Date.now() });
  await sync(A, cloud.remote);
  await sync(B, cloud.remote);
  await sync(A, cloud.remote);
  assert.equal(A.o.get("o1")!.paid, 4000);
  assert.equal(B.o.get("o1")!.paid, 4000);

  // 6. Soft delete propagates.
  await sleep(5);
  A.o.set("o1", { ...A.o.get("o1")!, deleted: true, updatedAt: Date.now() });
  await sync(A, cloud.remote);
  await sync(B, cloud.remote);
  assert.equal(B.o.get("o1")!.deleted, true);

  // 7. Offline work then sync later: new order made while offline is pushed.
  A.o.set("o2", order("o2", "c1"));
  await sleep(5);
  await sync(A, cloud.remote);
  await sync(B, cloud.remote);
  assert.ok(B.o.has("o2"));

  console.log("sync tests: all passed");
})().catch((e) => { console.error(e); process.exit(1); });
