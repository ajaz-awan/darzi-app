"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Icon from "./Icon";
import NewOrder from "./NewOrder";
import OrderSheet from "./OrderSheet";
import BackupSheet, { BACKUP_KEY } from "./BackupSheet";
import { Avatar, Sheet, StatusPill, statusOf } from "./parts";
import { getCustomers, getOrders, putCustomer, putOrder } from "@/lib/db";
import { runSync } from "@/lib/cloud";
import type { Customer, Order } from "@/lib/types";
import { dueLabel, money, todayStr, waLink } from "@/lib/util";

type Tab = "today" | "new" | "customers" | "pending";
const WEEK = 7 * 86400000;

export default function App() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<Tab>("today");
  const [orderId, setOrderId] = useState<string | null>(null);
  const [custId, setCustId] = useState<string | null>(null);
  const [presetId, setPresetId] = useState<string | undefined>();
  const [backup, setBackup] = useState(false);
  const [needBackup, setNeedBackup] = useState(false);
  const [msg, setMsg] = useState("");
  const [q, setQ] = useState("");

  const toast = useCallback((m: string) => {
    setMsg(m);
    setTimeout(() => setMsg(""), 2400);
  }, []);

  const refresh = useCallback(async () => {
    const [c, o] = await Promise.all([getCustomers(), getOrders()]);
    setCustomers(c);
    setOrders(o.filter((x) => !x.deleted));
    setReady(true);
    let last = 0;
    try { last = Number(localStorage.getItem(BACKUP_KEY)) || 0; } catch {}
    setNeedBackup(o.some((x) => !x.deleted) && Date.now() - last > WEEK);
  }, []);

  const [syncing, setSyncing] = useState(false);
  const doSync = useCallback(
    async (manual = false) => {
      setSyncing(true);
      try {
        const r = await runSync();
        if (r && r.pulled > 0) await refresh();
        if (manual) toast(r ? "کلاؤڈ سنک ہو گیا" : "پہلے لاگ ان کریں");
      } catch {
        if (manual) toast("سنک نہیں ہو سکا، انٹرنیٹ دیکھیں");
      } finally {
        setSyncing(false);
      }
    },
    [refresh, toast],
  );
  const syncTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const scheduleSync = useCallback(() => {
    clearTimeout(syncTimer.current);
    syncTimer.current = setTimeout(() => doSync(), 3000);
  }, [doSync]);

  useEffect(() => {
    refresh().then(() => doSync());
    const online = () => doSync();
    window.addEventListener("online", online);
    navigator.storage?.persist?.().catch(() => {});
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    return () => window.removeEventListener("online", online);
  }, [refresh, doSync]);

  const byId = useMemo(() => new Map(customers.map((c) => [c.id, c])), [customers]);

  async function saveOrder(c: Customer, o: Order, isNew: boolean) {
    if (isNew) await putCustomer(c);
    await putOrder(o);
    await refresh();
    scheduleSync();
    setPresetId(undefined);
    setTab("today");
    toast("محفوظ ہو گیا");
  }
  async function changeOrder(o: Order) {
    await putOrder({ ...o, updatedAt: Date.now() });
    await refresh();
    scheduleSync();
  }
  async function removeOrder(id: string) {
    const o = orders.find((x) => x.id === id);
    if (o) await putOrder({ ...o, deleted: true, updatedAt: Date.now() });
    setOrderId(null);
    await refresh();
    scheduleSync();
    toast("آرڈر مٹ گیا");
  }
  const go = (t: Tab) => {
    if (t === "new") setPresetId(undefined);
    setTab(t);
  };

  const today = todayStr();
  const active = orders.filter((o) => o.status !== "delivered").sort((a, b) => a.due.localeCompare(b.due));
  const nReady = active.filter((o) => o.status === "ready").length;
  const nLate = active.filter((o) => o.status === "sewing" && o.due < today).length;
  const nSewing = active.length - nReady - nLate;
  const owed = orders.filter((o) => o.total - o.paid > 0).sort((a, b) => a.createdAt - b.createdAt);
  const totalOwed = owed.reduce((s, o) => s + (o.total - o.paid), 0);
  const balanceOf = (id: string) => orders.filter((o) => o.customerId === id).reduce((s, o) => s + Math.max(0, o.total - o.paid), 0);

  const list = customers
    .filter((c) => !q.trim() || c.name.includes(q.trim()) || c.phone.replace(/\s/g, "").includes(q.replace(/\s/g, "")))
    .sort((a, b) => a.name.localeCompare(b.name, "ur"));

  const titles: Record<Tab, string> = { today: "آج کی ڈیلیوری", new: "نیا آرڈر", customers: "گاہک", pending: "باقی رقم" };
  const openOrder = orderId ? orders.find((o) => o.id === orderId) : undefined;
  const openCust = custId ? byId.get(custId) : undefined;

  return (
    <div className="app">
      <header className="hdr">
        {tab === "pending" ? (
          <h1><small>کل باقی رقم</small><span dir="ltr">{money(totalOwed)}</span> <small style={{ display: "inline" }}>روپے</small></h1>
        ) : (
          <h1>{titles[tab]}</h1>
        )}
        <button type="button" className="hbtn" aria-label="بیک اپ" onClick={() => setBackup(true)}><Icon n="save" /></button>
      </header>

      <main className="main">
        {!ready && <div className="empty">…</div>}

        {ready && tab === "today" && (
          <>
            {needBackup && (
              <button type="button" className="banner" style={{ border: 0, textAlign: "right" }} onClick={() => setBackup(true)}>
                <Icon n="save" />ریکارڈ کا بیک اپ بنا لیں (ایک ہفتے سے زیادہ ہو گیا)
              </button>
            )}
            <div className="stats">
              <div className="stat ok"><Icon n="check" s={24} w={2.6} /><b>{nReady}</b>تیار</div>
              <div className="stat warn"><Icon n="scissors" s={24} /><b>{nSewing}</b>سلائی جاری</div>
              <div className="stat bad"><Icon n="clock" s={24} /><b>{nLate}</b>لیٹ</div>
            </div>
            <h2 className="h2">ڈیلیوری کی فہرست</h2>
            {active.length === 0 && <div className="empty">ابھی کوئی آرڈر نہیں۔<br />نیچے "نیا آرڈر" دبائیں۔</div>}
            {active.map((o) => {
              const c = byId.get(o.customerId);
              return (
                <button type="button" key={o.id} className="row" onClick={() => setOrderId(o.id)}>
                  <Avatar blob={c?.photo} />
                  <div className="mid">
                    <span className="nm">{c?.name ?? "—"}</span>
                    <span className="sub">{o.count} جوڑے · {dueLabel(o.due)}</span>
                  </div>
                  <StatusPill o={o} />
                </button>
              );
            })}
          </>
        )}

        {ready && tab === "new" && (
          <NewOrder customers={customers} orders={orders} presetId={presetId} onSave={saveOrder} toast={toast} />
        )}

        {ready && tab === "customers" && (
          <>
            <input className="inp" placeholder="نام یا نمبر سے تلاش کریں" aria-label="تلاش" value={q} onChange={(e) => setQ(e.target.value)} />
            {list.length === 0 && <div className="empty">کوئی گاہک نہیں ملا۔</div>}
            {list.map((c) => {
              const bal = balanceOf(c.id);
              return (
                <button type="button" key={c.id} className="row" onClick={() => setCustId(c.id)}>
                  <Avatar blob={c.photo} />
                  <div className="mid">
                    <span className="nm">{c.name}</span>
                    <span className="sub" dir="ltr" style={{ textAlign: "right" }}>{c.phone || "—"}</span>
                  </div>
                  {bal > 0 ? <span className="pill warn">باقی {money(bal)}</span> : <span className="pill ok"><Icon n="check" s={16} w={3} />حساب صاف</span>}
                </button>
              );
            })}
          </>
        )}

        {ready && tab === "pending" && (
          <>
            {owed.length === 0 && <div className="empty">کوئی رقم باقی نہیں۔ الحمدللہ!</div>}
            {owed.map((o) => {
              const c = byId.get(o.customerId);
              const left = o.total - o.paid;
              return (
                <div key={o.id} className="row" style={{ flexWrap: "wrap" }}>
                  <button type="button" className="mid" style={{ border: 0, background: "none", textAlign: "right", padding: 0, minWidth: 120 }} onClick={() => setOrderId(o.id)}>
                    <span className="nm">{c?.name ?? "—"}</span>
                    <span className="sub">{dueLabel(o.due)}</span>
                  </button>
                  <b style={{ fontSize: 26, color: "var(--warn)" }}>{money(left)}</b>
                  {c?.phone && (
                    <a className="btn l sm" aria-label="واٹس ایپ یاددہانی" href={waLink(c.phone, `السلام علیکم ${c.name}، آپ کی ${money(left)} روپے رقم باقی ہے۔ شکریہ۔`)} target="_blank" rel="noreferrer"><Icon n="wa" s={22} /></a>
                  )}
                  <button type="button" className="btn g sm" onClick={() => changeOrder({ ...o, paid: o.total })}><Icon n="check" s={22} w={3} />رقم مل گئی</button>
                </div>
              );
            })}
          </>
        )}
      </main>

      <nav className="nav">
        <button type="button" className={tab === "today" ? "on" : ""} onClick={() => go("today")}><Icon n="cal" s={28} />آج</button>
        <button type="button" className={tab === "new" ? "on add" : "add"} onClick={() => go("new")}><Icon n="plus" s={28} />نیا آرڈر</button>
        <button type="button" className={tab === "customers" ? "on" : ""} onClick={() => go("customers")}><Icon n="users" s={28} />گاہک</button>
        <button type="button" className={tab === "pending" ? "on" : ""} onClick={() => go("pending")}><Icon n="wallet" s={28} />باقی رقم</button>
      </nav>

      {openOrder && (
        <OrderSheet order={openOrder} customer={byId.get(openOrder.customerId)} onClose={() => setOrderId(null)} onChange={changeOrder} onDelete={removeOrder} />
      )}

      {openCust && (
        <Sheet onClose={() => setCustId(null)}>
          <div className="top">
            <Avatar blob={openCust.photo} />
            <div style={{ flex: 1 }}>
              <h2 style={{ margin: 0 }}>{openCust.name}</h2>
              <span dir="ltr" className="sub">{openCust.phone}</span>
            </div>
            <button type="button" className="hbtn" style={{ background: "var(--tint)", color: "var(--navy)" }} aria-label="بند کریں" onClick={() => setCustId(null)}><Icon n="x" /></button>
          </div>
          <button type="button" className="btn o" onClick={() => { setPresetId(openCust.id); setCustId(null); setTab("new"); }}><Icon n="plus" />اس کا نیا آرڈر</button>
          {orders.filter((o) => o.customerId === openCust.id).sort((a, b) => b.createdAt - a.createdAt).map((o) => (
            <button type="button" key={o.id} className="row" onClick={() => { setCustId(null); setOrderId(o.id); }}>
              <div className="mid">
                <span className="nm">{o.count} جوڑے</span>
                <span className="sub">{statusOf(o).label} · {o.status === "delivered" ? "" : dueLabel(o.due)}{o.total - o.paid > 0 ? ` · باقی ${money(o.total - o.paid)}` : ""}</span>
              </div>
            </button>
          ))}
        </Sheet>
      )}

      {backup && <BackupSheet onClose={() => setBackup(false)} onRestored={() => refresh().then(() => scheduleSync())} onSync={doSync} syncing={syncing} toast={toast} />}
      {msg && <div className="toast" role="status">{msg}</div>}
    </div>
  );
}
