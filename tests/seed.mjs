// Puts sample customers and orders into a phone's IndexedDB (used by the accounts-page test).
export async function seed(page) {
  await page.evaluate(async () => {
    const now = Date.now();
    const d = new Date();
    const prev = new Date(d.getFullYear(), d.getMonth() - 1, 15, 12).getTime(); // mid previous month
    const ymd = (t) => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
    const M = { length: 40, chest: 40, waist: 36, shoulder: 18, sleeve: 24, neck: 16, shalwar: 38, paincha: 8 };
    const cs = ["محمد علی", "اکرم بٹ", "زبیر احمد"].map((n, i) => ({ id: "c" + i, name: n, phone: "0300123456" + i, createdAt: prev, updatedAt: prev }));
    const mk = (id, ci, count, at, dueIn, total, paid, status, pays) => ({
      id, customerId: "c" + ci, count, measures: M, due: ymd(now + dueIn * 86400000), total, paid, status,
      createdAt: at, updatedAt: at, ...(pays ? { payments: pays.map(([t, amount]) => ({ at: t, amount })) } : {}),
    });
    const os = [
      mk("o1", 0, 2, now, 3, 9000, 4000, "sewing", [[now, 4000]]),
      mk("o2", 1, 1, now, -2, 4500, 1000, "sewing", [[now, 1000]]),
      mk("o3", 2, 3, now, 1, 13500, 13500, "ready", [[now, 13500]]),
      mk("o6", 0, 2, prev, -30, 8000, 8000, "delivered", [[prev, 5000], [now, 3000]]),
      mk("o7", 1, 1, prev, -20, 4000, 0, "sewing", []),
      mk("o8", 2, 1, now, 5, 3000, 2000, "sewing"), // made before payments had a history: paid counts on the day it was made
    ];
    const db = await new Promise((res, rej) => { const q = indexedDB.open("darzi", 1); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
    const tx = db.transaction(["customers", "orders"], "readwrite");
    cs.forEach((c) => tx.objectStore("customers").put(c));
    os.forEach((o) => tx.objectStore("orders").put(o));
    await new Promise((r) => (tx.oncomplete = r));
    db.close();
  });
}
