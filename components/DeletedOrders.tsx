"use client";
import { useCallback, useEffect, useState } from "react";
import { getCustomers, getOrders, putOrder } from "@/lib/db";
import { useI18n } from "@/lib/i18n";
import { money } from "@/lib/util";
import type { Order } from "@/lib/types";

/** Orders deleted by mistake can be brought back for 30 days (after that they are removed for good). */
export default function DeletedOrders({ onRestored, toast }: { onRestored: () => void; toast: (m: string) => void }) {
  const { t, locale } = useI18n();
  const [items, setItems] = useState<{ o: Order; name: string }[]>([]);

  const load = useCallback(async () => {
    const [os, cs] = await Promise.all([getOrders(), getCustomers()]);
    const names = new Map(cs.map((c) => [c.id, c.name]));
    setItems(
      os.filter((o) => o.deleted).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 8)
        .map((o) => ({ o, name: names.get(o.customerId) ?? "" })),
    );
  }, []);
  useEffect(() => { load(); }, [load]);

  async function restore(o: Order) {
    await putOrder({ ...o, deleted: false, updatedAt: Date.now() });
    toast(t("s.del.restored"));
    await load();
    onRestored();
  }

  return (
    <section className="card">
      <h2>{t("s.del.title")}</h2>
      <p className="hint">{items.length ? t("s.del.hint") : t("s.del.none")}</p>
      {items.map(({ o, name }) => (
        <div key={o.id} className="row" style={{ minHeight: 64 }}>
          <div className="mid">
            <span className="nm" style={{ fontSize: 18 }}>{name}</span>
            <span className="sub" dir="ltr">{new Date(o.due + "T00:00").toLocaleDateString(locale, { day: "numeric", month: "short" })} · {money(o.total)}</span>
          </div>
          <button type="button" className="btn l sm" onClick={() => restore(o)}>{t("s.del.restore")}</button>
        </div>
      ))}
    </section>
  );
}
