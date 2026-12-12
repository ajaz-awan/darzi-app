"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Icon from "./Icon";
import Logo from "./Logo";
import NewOrder from "./NewOrder";
import OrderSheet from "./OrderSheet";
import BackupSheet, { BACKUP_KEY } from "./BackupSheet";
import LockScreen from "./LockScreen";
import MicButton from "./MicButton";
import NewPassword from "./NewPassword";
import { Avatar, Sheet, StatusPill, statusOf } from "./parts";
import { SHOP_KEY, getCustomers, getOrders, putCustomer, putOrder } from "@/lib/db";
import { onRecovery, runPurge, runSync, signOut, storedUid } from "@/lib/cloud";
import { useI18n } from "@/lib/i18n";
import { LOCK_AFTER_MS, hasPin } from "@/lib/lock";
import type { Customer, Order } from "@/lib/types";
import { dueLabel, money, todayStr, waLink } from "@/lib/util";

type Tab = "today" | "new" | "customers" | "pending";
const WEEK = 7 * 86400000;

export default function App() {
  const { t, locale } = useI18n();
  const tRef = useRef(t);
  tRef.current = t;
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
  const [locked, setLocked] = useState(() => hasPin());
  const [recovering, setRecovering] = useState(false);
  useEffect(() => {
    let away = 0;
    const vis = () => {
      if (document.hidden) away = Date.now();
      else if (away && Date.now() - away >= LOCK_AFTER_MS && hasPin()) setLocked(true);
    };
    document.addEventListener("visibilitychange", vis);
    return () => document.removeEventListener("visibilitychange", vis);
  }, []);
  const [shop, setShopState] = useState("");
  const readShop = useCallback(() => {
    try { setShopState(localStorage.getItem(SHOP_KEY) ?? ""); } catch {}
  }, []);
  const saveShop = (name: string) => {
    setShopState(name);
    try { localStorage.setItem(SHOP_KEY, name); } catch {}
  };
  useEffect(() => { readShop(); }, [readShop]);
  useEffect(() => {
    // after Next has put its own <title> in place
    const id = setTimeout(() => { document.title = shop || t("app.name"); }, 0);
    return () => clearTimeout(id);
  }, [shop, t]);

  const toast = useCallback((m: string) => {
    setMsg(m);
    setTimeout(() => setMsg(""), 2400);
  }, []);

  useEffect(
    () =>
      onRecovery((uid) => {
        const own = storedUid();
        if (own && own !== uid) {
          // this phone holds another account's records: never mix them
          signOut().catch(() => {});
          toast(tRef.current("s.err.otheracc"));
          return;
        }
        setRecovering(true);
      }),
    [toast],
  );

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
        // best effort: old deleted orders are removed for good (a failure just retries next time)
        const purged = r ? await runPurge().catch(() => 0) : 0;
        if ((r && r.pulled > 0) || purged > 0) await refresh();
        if (manual) toast(tRef.current(r ? "toast.synced" : "toast.login"));
      } catch (e) {
        console.error("sync failed:", e);
        const why = e instanceof Error ? e.message.slice(0, 80) : "";
        if (manual) toast(tRef.current("toast.syncfail") + (why ? ` (${why})` : ""));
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
    // ask the browser not to clear the records when the phone runs low on space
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
    toast(t("toast.saved"));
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
    toast(t("toast.deleted"));
  }
  const go = (tb: Tab) => {
    if (tb === "new") setPresetId(undefined);
    setTab(tb);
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
    .sort((a, b) => a.name.localeCompare(b.name, locale));

  const titles: Record<Tab, string> = { today: t("title.today"), new: t("title.new"), customers: t("title.customers"), pending: t("title.pending") };
  const openOrder = orderId ? orders.find((o) => o.id === orderId) : undefined;
  const openCust = custId ? byId.get(custId) : undefined;

  if (locked) return <LockScreen onUnlock={() => setLocked(false)} />;

  return (
    <div className="app">
      <header className="hdr">
        <Logo size={40} />
        {tab === "pending" ? (
          <h1><small>{t("pending.total")}</small><span dir="ltr">{money(totalOwed)}</span> <small style={{ display: "inline" }}>{t("rs")}</small></h1>
        ) : tab === "today" && shop ? (
          <h1>{shop}<small>{titles.today}</small></h1>
        ) : (
          <h1>{titles[tab]}</h1>
        )}
        <button type="button" className="hbtn" aria-label={t("settings")} onClick={() => setBackup(true)}><Icon n="sliders" /></button>
      </header>

      <main className="main">
        {!ready && <div className="empty">…</div>}

        {ready && tab === "today" && (
          <>
            {!shop && (
              <button type="button" className="banner" style={{ border: 0, textAlign: "start" }} onClick={() => setBackup(true)}>
                <Icon n="sliders" />{t("banner.shop")}
              </button>
            )}
            {needBackup && (
              <button type="button" className="banner" style={{ border: 0, textAlign: "start" }} onClick={() => setBackup(true)}>
                <Icon n="save" />{t("banner.backup")}
              </button>
            )}
            <div className="stats">
              <div className="stat ok"><Icon n="check" s={24} w={2.6} /><b>{nReady}</b>{t("stat.ready")}</div>
              <div className="stat warn"><Icon n="scissors" s={24} /><b>{nSewing}</b>{t("stat.sewing")}</div>
              <div className="stat bad"><Icon n="clock" s={24} /><b>{nLate}</b>{t("stat.late")}</div>
            </div>
            <h2 className="h2">{t("list.title")}</h2>
            {active.length === 0 && <div className="empty">{t("empty.orders")}</div>}
            {active.map((o) => {
              const c = byId.get(o.customerId);
              return (
                <button type="button" key={o.id} className="row" onClick={() => setOrderId(o.id)}>
                  <Avatar blob={c?.photo} />
                  <div className="mid">
                    <span className="nm">{c?.name ?? "—"}</span>
                    <span className="sub">{t("pairs", { n: o.count })} · {dueLabel(o.due, t, locale)}</span>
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
            <div className="withmic">
              <input className="inp" placeholder={t("search.ph")} aria-label={t("search.aria")} value={q} onChange={(e) => setQ(e.target.value)} />
              <MicButton onText={setQ} toast={toast} />
            </div>
            {list.length === 0 && <div className="empty">{t("empty.customers")}</div>}
            {list.map((c) => {
              const bal = balanceOf(c.id);
              return (
                <button type="button" key={c.id} className="row" onClick={() => setCustId(c.id)}>
                  <Avatar blob={c.photo} />
                  <div className="mid">
                    <span className="nm">{c.name}</span>
                    <span className="sub"><bdi dir="ltr">{c.phone || "—"}</bdi></span>
                  </div>
                  {bal > 0 ? <span className="pill warn">{t("due.amount", { n: money(bal) })}</span> : <span className="pill ok"><Icon n="check" s={16} w={3} />{t("clear")}</span>}
                </button>
              );
            })}
          </>
        )}

        {ready && tab === "pending" && (
          <>
            {owed.length === 0 && <div className="empty">{t("empty.pending")}</div>}
            {owed.map((o) => {
              const c = byId.get(o.customerId);
              const left = o.total - o.paid;
              return (
                <div key={o.id} className="row" style={{ flexWrap: "wrap" }}>
                  <button type="button" className="mid" style={{ border: 0, background: "none", textAlign: "start", padding: 0, minWidth: 120 }} onClick={() => setOrderId(o.id)}>
                    <span className="nm">{c?.name ?? "—"}</span>
                    <span className="sub">{dueLabel(o.due, t, locale)}</span>
                  </button>
                  <b style={{ fontSize: 26, color: "var(--warn)" }}>{money(left)}</b>
                  {c?.phone && (
                    <a className="btn l sm" aria-label={t("remind.aria")} href={waLink(c.phone, t("remind.msg", { name: c.name, n: money(left) }))} target="_blank" rel="noreferrer"><Icon n="wa" s={22} /></a>
                  )}
                  <button type="button" className="btn g sm" onClick={() => changeOrder({ ...o, paid: o.total })}><Icon n="check" s={22} w={3} />{t("paid.btn")}</button>
                </div>
              );
            })}
          </>
        )}
      </main>

      <nav className="nav">
        <button type="button" className={tab === "today" ? "on" : ""} onClick={() => go("today")}><Icon n="cal" s={28} />{t("nav.today")}</button>
        <button type="button" className={tab === "new" ? "on add" : "add"} onClick={() => go("new")}><Icon n="plus" s={28} />{t("nav.new")}</button>
        <button type="button" className={tab === "customers" ? "on" : ""} onClick={() => go("customers")}><Icon n="users" s={28} />{t("nav.customers")}</button>
        <button type="button" className={tab === "pending" ? "on" : ""} onClick={() => go("pending")}><Icon n="wallet" s={28} />{t("nav.pending")}</button>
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
              <span className="sub"><bdi dir="ltr">{openCust.phone}</bdi></span>
            </div>
            <button type="button" className="hbtn" style={{ background: "var(--tint)", color: "var(--navy)" }} aria-label={t("close")} onClick={() => setCustId(null)}><Icon n="x" /></button>
          </div>
          <button type="button" className="btn o" onClick={() => { setPresetId(openCust.id); setCustId(null); setTab("new"); }}><Icon n="plus" />{t("cust.neworder")}</button>
          {orders.filter((o) => o.customerId === openCust.id).sort((a, b) => b.createdAt - a.createdAt).map((o) => (
            <button type="button" key={o.id} className="row" onClick={() => { setCustId(null); setOrderId(o.id); }}>
              <div className="mid">
                <span className="nm">{t("pairs", { n: o.count })}</span>
                <span className="sub">{t(statusOf(o).key)}{o.status === "delivered" ? "" : ` · ${dueLabel(o.due, t, locale)}`}{o.total - o.paid > 0 ? ` · ${t("due.amount", { n: money(o.total - o.paid) })}` : ""}</span>
              </div>
            </button>
          ))}
        </Sheet>
      )}

      {backup && <BackupSheet onClose={() => setBackup(false)} onRestored={() => { readShop(); refresh().then(() => scheduleSync()); }} onSync={doSync} syncing={syncing} shop={shop} onShop={saveShop} toast={toast} />}
      {recovering && <NewPassword toast={toast} onDone={() => { setRecovering(false); scheduleSync(); }} />}
      {msg && <div className="toast" role="status">{msg}</div>}
    </div>
  );
}
