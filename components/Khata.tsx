"use client";
import { useMemo, useState } from "react";
import Icon from "./Icon";
import { useI18n } from "@/lib/i18n";
import { monthKey, monthOf, monthStats, overall, shiftMonth, type Month } from "@/lib/ledger";
import type { Customer, Order } from "@/lib/types";
import { money, waLink } from "@/lib/util";

const SHOWN = 6; // months in the chart
const short = (n: number) => (n >= 100000 ? `${(n / 100000).toFixed(n >= 1000000 ? 0 : 1)}L` : n >= 1000 ? `${Math.round(n / 1000)}k` : String(Math.round(n)));

/** The accounts page: this month's suits and money, what is open, and who owes what. */
export default function Khata({ orders, customers, onCustomer }: { orders: Order[]; customers: Customer[]; onCustomer: (id: string) => void }) {
  const { t, locale, lang } = useI18n();
  const prevIcon = lang === "ur" ? "chevr" : "chevl"; // previous is on the right in Urdu, on the left in English
  const nextIcon = lang === "ur" ? "chevl" : "chevr";
  const now = useMemo(() => monthOf(Date.now()), []);
  const [sel, setSel] = useState<Month>(now);

  const all = useMemo(() => overall(orders), [orders]);
  const stats = useMemo(() => monthStats(orders, sel), [orders, sel]);
  const series = useMemo(
    () => Array.from({ length: SHOWN }, (_, i) => { const k = shiftMonth(now, i - (SHOWN - 1)); return { k, ...monthStats(orders, k) }; }),
    [orders, now],
  );
  const top = Math.max(1, ...series.map((s) => s.earned));
  const monthName = (k: Month, style: "long" | "short") => {
    try { return new Date(k.y, k.m, 1).toLocaleDateString(locale, style === "long" ? { month: "long", year: "numeric" } : { month: "short" }); } catch { return `${k.y}-${k.m + 1}`; }
  };

  const owing = useMemo(() => {
    const by = new Map<string, { left: number; n: number }>();
    for (const o of orders) {
      const left = o.total - o.paid;
      if (left <= 0) continue;
      const e = by.get(o.customerId) ?? { left: 0, n: 0 };
      e.left += left; e.n++;
      by.set(o.customerId, e);
    }
    const names = new Map(customers.map((c) => [c.id, c]));
    return [...by.entries()].map(([id, e]) => ({ id, c: names.get(id), ...e })).sort((a, b) => b.left - a.left);
  }, [orders, customers]);

  const canNext = monthKey(sel) < monthKey(now);

  return (
    <>
      <section className="kh-hero" aria-label={t("k.owed")}>
        <div>
          <span className="kh-lbl">{t("k.owed")}</span>
          <b dir="ltr">{money(all.owed)}</b>
          <span className="kh-sub">{all.owingPeople > 0 ? t("k.owed.people", { n: all.owingPeople }) : t("empty.pending")}</span>
        </div>
        <div className="kh-open">
          <b>{all.open}</b>
          <span>{t("k.open")}</span>
        </div>
      </section>

      <div className="mnav">
        <button type="button" aria-label={t("k.prev")} onClick={() => setSel(shiftMonth(sel, -1))}><Icon n={prevIcon} /></button>
        <strong>{monthName(sel, "long")}</strong>
        <button type="button" aria-label={t("k.next")} disabled={!canNext} onClick={() => setSel(shiftMonth(sel, 1))}><Icon n={nextIcon} /></button>
      </div>

      <div className="tiles">
        <div className="tile"><span>{t("k.suits")}</span><b>{stats.suits}</b><small>{t("k.orders", { n: stats.orders })}</small></div>
        <div className="tile gold"><span>{t("k.earned")}</span><b dir="ltr">{money(stats.earned)}</b><small>{t("rs")}</small></div>
        <div className="tile wide"><span>{t("k.billed")}</span><b dir="ltr">{money(stats.billed)}</b><small>{t("rs")}</small></div>
      </div>

      <section className="card">
        <h2>{t("k.chart")}</h2>
        <div className="bars" dir="ltr">
          {series.map((s) => (
            <button type="button" key={monthKey(s.k)} className={`bar ${monthKey(s.k) === monthKey(sel) ? "on" : ""}`} aria-label={`${monthName(s.k, "long")}: ${money(s.earned)}`} onClick={() => setSel(s.k)}>
              <em>{s.earned > 0 ? short(s.earned) : ""}</em>
              <i style={{ height: `${Math.max(4, Math.round((s.earned / top) * 84))}px` }} />
              <span>{monthName(s.k, "short")}</span>
            </button>
          ))}
        </div>
      </section>

      <h2 className="h2">{t("k.list")}</h2>
      {owing.length === 0 && <div className="empty">{t("empty.pending")}</div>}
      {owing.map(({ id, c, left, n }) => (
        <div key={id} className="owe">
          <button type="button" className="mid" onClick={() => onCustomer(id)}>
            <span className="nm">{c?.name ?? "—"}</span>
            <span className="sub">{t("k.cust.orders", { n })}</span>
          </button>
          <b className="amt" dir="ltr">{money(left)}</b>
          {c?.phone && (
            <a className="btn l sm" aria-label={t("remind.aria")} href={waLink(c.phone, t("remind.msg", { name: c.name, n: money(left) }))} target="_blank" rel="noreferrer"><Icon n="wa" s={22} /></a>
          )}
        </div>
      ))}
    </>
  );
}
