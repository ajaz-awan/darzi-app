import assert from "node:assert/strict";
import { PURGE_MS, purgeDeleted, syncNow, type CustomerRow, type OrderRow, type Remote, type Store } from "../lib/sync";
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
    async purgeDeletedOrders(before) {
      const gone = [...o.values()].filter((r) => r.deleted && r.updatedAt < before);
      for (const r of gone) {
        if (r.voicePath) files.delete(r.voicePath);
        o.delete(r.id);
      }
      return gone.map((r) => r.id);
    },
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
    async removeOrder(id) { o.delete(id); },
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

  // purge: soft-deleted orders disappear for good after PURGE_MS, everything else stays
  {
    const cl = makeCloud();
    const P = makePhone();
    const old = Date.now() - PURGE_MS - 1000;
    const voice = new Blob(["v"], { type: "audio/webm" });
    P.c.set("c9", cust("c9", "Zed"));
    P.o.set("keep", order("keep", "c9"));
    P.o.set("freshDel", { ...order("freshDel", "c9"), deleted: true });
    P.o.set("oldDel", { ...order("oldDel", "c9", voice), deleted: true, updatedAt: old });
    await sleep(5);
    // never uploaded + cloud purge: must not vanish locally before the cloud has heard of it
    assert.equal(await purgeDeleted(P.store, cl.remote), 0);
    assert.ok(P.o.has("oldDel"), "unconfirmed old delete is kept locally");
    // simulate it reached the cloud with its old timestamp
    const { voice: _v, ...row } = P.o.get("oldDel")!;
    cl.o.set("oldDel", { ...row, voicePath: "u1/orders/oldDel" });
    cl.files.set("u1/orders/oldDel", voice);
    assert.equal(await purgeDeleted(P.store, cl.remote), 1);
    assert.ok(!P.o.has("oldDel") && !cl.o.has("oldDel") && !cl.files.has("u1/orders/oldDel"), "old delete + voice removed everywhere");
    assert.ok(P.o.has("keep") && P.o.has("freshDel"), "live and recent deletes stay");
    // local-only mode (no cloud account)
    P.o.set("oldDel2", { ...order("oldDel2", "c9"), deleted: true, updatedAt: old });
    assert.equal(await purgeDeleted(P.store, null), 1);
    assert.ok(!P.o.has("oldDel2") && P.o.has("freshDel") && P.o.has("keep"));
  }

  // a phone that was offline for ~a month must not bring back an order deleted and purged meanwhile
  {
    const DAY = 86_400_000;
    const cl = makeCloud();
    const A2 = makePhone();
    const B2 = makePhone();
    const t0 = Date.now() - 40 * DAY;
    A2.c.set("c1", { ...cust("c1", "Ali"), createdAt: t0, updatedAt: t0 });
    A2.o.set("gone", { ...order("gone", "c1"), createdAt: t0, updatedAt: t0 });
    A2.o.set("stay", { ...order("stay", "c1"), createdAt: t0, updatedAt: t0 });
    await sync(A2, cl.remote);
    await sync(B2, cl.remote);
    assert.ok(B2.o.has("gone") && B2.o.has("stay"));
    // B goes offline; its last sync was 31 days ago
    B2.since = Date.now() - 31 * DAY;
    for (const k of ["gone", "stay"]) B2.o.set(k, { ...B2.o.get(k)!, updatedAt: B2.since - DAY });
    // meanwhile A deletes "gone" and the cloud purges it
    A2.o.set("gone", { ...A2.o.get("gone")!, deleted: true, updatedAt: Date.now() - 35 * DAY });
    cl.o.set("gone", { ...A2.o.get("gone")!, updatedAt: Date.now() - 35 * DAY });
    assert.equal((await cl.remote.purgeDeletedOrders(Date.now() - PURGE_MS)).length, 1);
    assert.ok(!cl.o.has("gone"));
    // B also made a brand-new order while offline
    B2.o.set("fresh", order("fresh", "c1"));
    await sleep(5);
    const res = await sync(B2, cl.remote);
    assert.equal(res.removed, 1, "stale phone drops the order purged elsewhere");
    assert.ok(!B2.o.has("gone") && !cl.o.has("gone"), "deleted order not resurrected");
    assert.ok(B2.o.has("stay") && cl.o.has("stay"), "untouched order stays");
    assert.ok(cl.o.has("fresh"), "order made offline is still uploaded");
    // a phone that synced recently takes the normal path and removes nothing
    const C2 = makePhone();
    await sync(C2, cl.remote);
    assert.equal((await sync(C2, cl.remote)).removed, 0);
    // an edit made offline to an order the cloud no longer has is kept and uploaded
    B2.since = Date.now() - 31 * DAY;
    B2.o.set("stay2", { ...order("stay2", "c1"), updatedAt: Date.now() });
    assert.equal((await sync(B2, cl.remote)).removed, 0);
    assert.ok(cl.o.has("stay2"));
  }

  console.log("sync tests: all passed");
})().catch((e) => { console.error(e); process.exit(1); });
