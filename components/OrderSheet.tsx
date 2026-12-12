"use client";
import { useState } from "react";
import Icon from "./Icon";
import MeasureGrid from "./MeasureGrid";
import { Avatar, Sheet, StatusPill, VoicePlayer } from "./parts";
import { useI18n } from "@/lib/i18n";
import { withPayment } from "@/lib/ledger";
import { MEASURE_FIELDS, type Customer, type Measures, type Order, type Status } from "@/lib/types";
import { dueLabel, money, waLink } from "@/lib/util";

interface Props {
  order: Order;
  customer?: Customer;
  onClose: () => void;
  onChange: (o: Order) => void;
  onDelete: (id: string) => void;
}

const STATUSES: [Status, "status.sewing" | "status.ready" | "status.delivered"][] = [
  ["sewing", "status.sewing"],
  ["ready", "status.ready"],
  ["delivered", "status.delivered"],
];

export default function OrderSheet({ order: o, customer: c, onClose, onChange, onDelete }: Props) {
  const { t, locale } = useI18n();
  const [pay, setPay] = useState("");
  const [editM, setEditM] = useState<Measures | null>(null);
  const left = Math.max(0, o.total - o.paid);

  function addPay() {
    const n = parseFloat(pay.replace(/,/g, ""));
    if (!Number.isFinite(n) || n <= 0) return;
    onChange(withPayment(o, n));
    setPay("");
  }

  return (
    <Sheet onClose={onClose}>
      <div className="top">
        <Avatar blob={c?.photo} />
        <h2>{c?.name ?? "—"}</h2>
        <button type="button" className="hbtn" style={{ background: "var(--tint)", color: "var(--navy)" }} aria-label={t("close")} onClick={onClose}><Icon n="x" /></button>
      </div>

      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <StatusPill o={o} />
        <span className="pill plain">{t("pairs", { n: o.count })} · {dueLabel(o.due, t, locale)}</span>
      </div>

      {c?.phone && (
        <div style={{ display: "flex", gap: 8 }}>
          <a className="btn l sm" style={{ flex: 1 }} href={`tel:${c.phone}`}><Icon n="phone" s={22} />{t("o.call")}</a>
          <a className="btn l sm" style={{ flex: 1 }} href={waLink(c.phone, t("o.wa.msg"))} target="_blank" rel="noreferrer"><Icon n="wa" s={22} />{t("o.wa")}</a>
        </div>
      )}

      {editM ? (
        <section className="card">
          <h2>{t("o.editm.title")}</h2>
          <MeasureGrid value={editM} onChange={setEditM} />
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="btn g" onClick={() => { onChange({ ...o, measures: editM }); setEditM(null); }}><Icon n="check" s={24} w={3} />{t("o.savem")}</button>
            <button type="button" className="btn l sm" onClick={() => setEditM(null)}>{t("back")}</button>
          </div>
        </section>
      ) : (
        <>
          <div className="kv">
            {MEASURE_FIELDS.map((k) => (
              <div key={k}>{t(`m.${k}` as const)}<b dir="ltr">{o.measures[k]}</b></div>
            ))}
          </div>
          <button type="button" className="btn l sm" style={{ alignSelf: "flex-start" }} onClick={() => setEditM({ ...o.measures })}>{t("o.editm")}</button>
        </>
      )}

      {o.voice && <VoicePlayer blob={o.voice} />}

      <div className="chips">
        {STATUSES.map(([s, k]) => (
          <button type="button" key={s} className={`chip ${o.status === s ? "on" : ""}`} onClick={() => onChange({ ...o, status: s })}>{t(k)}</button>
        ))}
      </div>

      <section className="card">
        <div className="three" style={{ textAlign: "center" }}>
          <div><span className="lbl">{t("o.total")}</span><b style={{ fontSize: 22 }}>{money(o.total)}</b></div>
          <div><span className="lbl">{t("o.paid")}</span><b style={{ fontSize: 22 }}>{money(o.paid)}</b></div>
          <div><span className="lbl">{t("o.left")}</span><b style={{ fontSize: 22, color: left ? "var(--warn)" : "var(--ok)" }}>{money(left)}</b></div>
        </div>
        {left > 0 && (
          <>
            <div style={{ display: "flex", gap: 8 }}>
              <input className="inp num" dir="ltr" inputMode="numeric" placeholder={t("o.recv.ph")} aria-label={t("o.recv.aria")} value={pay} onChange={(e) => setPay(e.target.value)} />
              <button type="button" className="btn n sm" onClick={addPay}>{t("o.add")}</button>
            </div>
            <button type="button" className="btn g" onClick={() => onChange(withPayment(o, left))}><Icon n="check" s={24} w={3} />{t("o.full")}</button>
          </>
        )}
      </section>

      <button type="button" className="btn r sm" style={{ alignSelf: "flex-start" }} onClick={() => { if (confirm(t("o.confirm"))) onDelete(o.id); }}>
        <Icon n="trash" s={20} />{t("o.delete")}
      </button>
    </Sheet>
  );
}
