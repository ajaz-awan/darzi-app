"use client";
import { useState } from "react";
import Icon from "./Icon";
import MeasureGrid from "./MeasureGrid";
import { Avatar, Sheet, StatusPill, VoicePlayer } from "./parts";
import { MEASURE_FIELDS, type Customer, type Measures, type Order, type Status } from "@/lib/types";
import { dueLabel, money, waLink } from "@/lib/util";

interface Props {
  order: Order;
  customer?: Customer;
  onClose: () => void;
  onChange: (o: Order) => void;
  onDelete: (id: string) => void;
}

const STATUSES: [Status, string][] = [
  ["sewing", "سلائی جاری"],
  ["ready", "تیار"],
  ["delivered", "ڈیلیور ہو گیا"],
];

export default function OrderSheet({ order: o, customer: c, onClose, onChange, onDelete }: Props) {
  const [pay, setPay] = useState("");
  const [editM, setEditM] = useState<Measures | null>(null);
  const left = Math.max(0, o.total - o.paid);

  function addPay() {
    const n = parseFloat(pay.replace(/,/g, ""));
    if (!Number.isFinite(n) || n <= 0) return;
    onChange({ ...o, paid: Math.min(o.total || n, o.paid + n) });
    setPay("");
  }

  return (
    <Sheet onClose={onClose}>
      <div className="top">
        <Avatar blob={c?.photo} />
        <h2>{c?.name ?? "—"}</h2>
        <button type="button" className="hbtn" style={{ background: "var(--tint)", color: "var(--navy)" }} aria-label="بند کریں" onClick={onClose}><Icon n="x" /></button>
      </div>

      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <StatusPill o={o} />
        <span className="pill" style={{ background: "#E4E9F5", color: "var(--navy)" }}>{o.count} جوڑے · {dueLabel(o.due)}</span>
      </div>

      {c?.phone && (
        <div style={{ display: "flex", gap: 8 }}>
          <a className="btn l sm" style={{ flex: 1 }} href={`tel:${c.phone}`}><Icon n="phone" s={22} />کال</a>
          <a className="btn l sm" style={{ flex: 1 }} href={waLink(c.phone, "السلام علیکم، آپ کا سوٹ تیار ہے۔")} target="_blank" rel="noreferrer"><Icon n="wa" s={22} />واٹس ایپ</a>
        </div>
      )}

      {editM ? (
        <section className="card">
          <h2>ناپ بدلیں (انچ)</h2>
          <MeasureGrid value={editM} onChange={setEditM} />
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="btn g" onClick={() => { onChange({ ...o, measures: editM }); setEditM(null); }}><Icon n="check" s={24} w={3} />ناپ محفوظ کریں</button>
            <button type="button" className="btn l sm" onClick={() => setEditM(null)}>رہنے دیں</button>
          </div>
        </section>
      ) : (
        <>
          <div className="kv">
            {MEASURE_FIELDS.map(([k, l]) => (
              <div key={k}>{l}<b dir="ltr">{o.measures[k]}</b></div>
            ))}
          </div>
          <button type="button" className="btn l sm" style={{ alignSelf: "flex-start" }} onClick={() => setEditM({ ...o.measures })}>ناپ بدلیں</button>
        </>
      )}

      {o.voice && <VoicePlayer blob={o.voice} />}

      <div className="chips">
        {STATUSES.map(([s, l]) => (
          <button type="button" key={s} className={`chip ${o.status === s ? "on" : ""}`} onClick={() => onChange({ ...o, status: s })}>{l}</button>
        ))}
      </div>

      <section className="card">
        <div className="three" style={{ textAlign: "center" }}>
          <div><span className="lbl">کل</span><b style={{ fontSize: 22 }}>{money(o.total)}</b></div>
          <div><span className="lbl">ملے</span><b style={{ fontSize: 22 }}>{money(o.paid)}</b></div>
          <div><span className="lbl">باقی</span><b style={{ fontSize: 22, color: left ? "var(--warn)" : "var(--ok)" }}>{money(left)}</b></div>
        </div>
        {left > 0 && (
          <>
            <div style={{ display: "flex", gap: 8 }}>
              <input className="inp num" dir="ltr" inputMode="numeric" placeholder="اتنی رقم ملی" aria-label="ملی ہوئی رقم" value={pay} onChange={(e) => setPay(e.target.value)} />
              <button type="button" className="btn n sm" onClick={addPay}>جمع</button>
            </div>
            <button type="button" className="btn g" onClick={() => onChange({ ...o, paid: o.total })}><Icon n="check" s={24} w={3} />پوری رقم مل گئی</button>
          </>
        )}
      </section>

      <button type="button" className="btn r sm" style={{ alignSelf: "flex-start" }} onClick={() => { if (confirm("یہ آرڈر مٹا دیں؟")) onDelete(o.id); }}>
        <Icon n="trash" s={20} />آرڈر مٹائیں
      </button>
    </Sheet>
  );
}
