"use client";
import { useEffect, useState } from "react";
import Icon from "./Icon";
import { withPayment } from "@/lib/ledger";
import MicButton from "./MicButton";
import MeasureGrid from "./MeasureGrid";
import { VoicePlayer, useBlobUrl, useRecorder } from "./parts";
import { useI18n } from "@/lib/i18n";
import { DEFAULT_MEASURES, type Customer, type Measures, type Order } from "@/lib/types";
import { addDays, money, resizeImage, uid } from "@/lib/util";

interface Props {
  customers: Customer[];
  orders: Order[];
  presetId?: string;
  onSave: (c: Customer, o: Order, isNewCustomer: boolean) => void;
  toast: (m: string) => void;
}

const DUE = [
  ["due.tomorrow", 1],
  ["due.in2", 2],
  ["due.week", 7],
] as const;

const num = (s: string) => {
  const n = parseFloat(s.replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
};

export default function NewOrder({ customers, orders, presetId, onSave, toast }: Props) {
  const { t, lang } = useI18n();
  const [custId, setCustId] = useState(presetId ?? "");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [photo, setPhoto] = useState<Blob>();
  const [m, setM] = useState<Measures>({ ...DEFAULT_MEASURES });
  const [voice, setVoice] = useState<Blob>();
  const [dueSel, setDueSel] = useState<number>(7);
  const [dueDate, setDueDate] = useState(addDays(7));
  const [count, setCount] = useState(1);
  const [total, setTotal] = useState("");
  const [adv, setAdv] = useState("");
  const rec = useRecorder(setVoice);
  const photoUrl = useBlobUrl(photo);

  const existing = customers.find((c) => c.id === custId);

  // Existing customer: reuse their last measurements.
  useEffect(() => {
    if (!custId) return;
    const last = orders.filter((o) => o.customerId === custId).sort((a, b) => b.createdAt - a.createdAt)[0];
    if (last) setM({ ...DEFAULT_MEASURES, ...last.measures });
  }, [custId, orders]);

  const pickDue = (days: number) => {
    setDueSel(days);
    if (days > 0) setDueDate(addDays(days));
  };
  const remaining = Math.max(0, num(total) - num(adv));

  async function onPhoto(f?: File | null) {
    if (!f) return;
    try {
      setPhoto(await resizeImage(f));
    } catch {
      toast(t("err.photo"));
    }
  }

  async function toggleRec() {
    try {
      if (rec.rec) setVoice(await rec.stop());
      else await rec.start();
    } catch {
      toast(t("err.mic"));
    }
  }

  function save() {
    if (!existing && !name.trim()) return toast(t("err.name"));
    const customer: Customer = existing ?? {
      id: uid(),
      name: name.trim(),
      phone: phone.trim(),
      photo,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    const base: Order = {
      id: uid(),
      customerId: customer.id,
      count,
      measures: m,
      voice,
      due: dueDate,
      total: num(total),
      paid: 0,
      status: "sewing",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    // the advance is the first payment, recorded on the day the order is made
    const order = withPayment(base, Math.min(num(adv), num(total) || num(adv)));
    onSave(customer, order, !existing);
  }

  return (
    <div className="form">
      <section className="card">
        <h2><span className="step">1</span>{t("f.customer")}</h2>
        {customers.length > 0 && (
          <select className="inp" value={custId} onChange={(e) => setCustId(e.target.value)} aria-label={t("f.choose")}>
            <option value="">{t("f.newcust")}</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        )}
        {!existing && (
          <div style={{ display: "flex", gap: 12, alignItems: "stretch" }}>
            <label className="photo" aria-label={t("f.photo.aria")}>
              {photoUrl ? <img src={photoUrl} alt="" /> : (<><Icon n="camera" s={32} w={2} />{t("f.photo")}</>)}
              <input type="file" accept="image/*" capture="user" hidden onChange={(e) => onPhoto(e.target.files?.[0])} />
            </label>
            <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 10 }}>
              <div>
                <label className="lbl" htmlFor="nm">{t("f.name")}</label>
                <div className="withmic">
                  <input id="nm" className="inp" value={name} onChange={(e) => setName(e.target.value)} placeholder={t("f.name.ph")} />
                  <MicButton onText={setName} toast={toast} />
                </div>
              </div>
              <div>
                <label className="lbl" htmlFor="ph">{t("f.phone")}</label>
                <input id="ph" className="inp" dir="ltr" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="03XX XXXXXXX" style={{ textAlign: lang === "ur" ? "right" : "left" }} />
              </div>
            </div>
          </div>
        )}
      </section>

      <section className="card">
        <h2><span className="step">2</span>{t("f.meas")}</h2>
        <MeasureGrid value={m} onChange={setM} />
        <div>
          <span className="lbl">{t("f.count")}</span>
          <div className="step-row" style={{ gap: 10 }}>
            <button type="button" className="sb" style={{ width: 56 }} aria-label={t("f.less")} onClick={() => setCount(Math.max(1, count - 1))}><Icon n="minus" s={22} w={3} /></button>
            <b style={{ fontSize: 28, minWidth: 40, textAlign: "center" }}>{count}</b>
            <button type="button" className="sb p" style={{ width: 56 }} aria-label={t("f.more")} onClick={() => setCount(count + 1)}><Icon n="plus" s={22} w={3} /></button>
          </div>
        </div>
      </section>

      <section className="card">
        <h2><span className="step">3</span>{t("f.voice.title")}</h2>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <button type="button" className={`rec ${rec.rec ? "live" : ""}`} aria-label={rec.rec ? t("f.rec.stop") : t("f.rec.start")} onClick={toggleRec}>
            <Icon n={rec.rec ? "stop" : "mic"} s={38} w={2} />
          </button>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 19, fontWeight: 700 }}>{rec.rec ? t("f.rec.live") : t("f.rec.idle")}</div>
            <div style={{ fontSize: 15, color: "var(--muted)" }}>{t("f.rec.hint")}</div>
          </div>
        </div>
        {voice && (
          <>
            <VoicePlayer blob={voice} />
            <button type="button" className="btn r sm" onClick={() => setVoice(undefined)}><Icon n="trash" s={20} />{t("f.voice.remove")}</button>
          </>
        )}
      </section>

      <section className="card">
        <h2><span className="step">4</span>{t("f.delivery")}</h2>
        <div className="chips">
          {DUE.map(([k, d]) => (
            <button type="button" key={d} className={`chip ${dueSel === d ? "on" : ""}`} onClick={() => pickDue(d)}>{t(k)}</button>
          ))}
          <button type="button" className={`chip ${dueSel === 0 ? "on" : ""}`} onClick={() => pickDue(0)}>{t("due.pick")}</button>
        </div>
        {dueSel === 0 && <input type="date" className="inp" dir="ltr" value={dueDate} min={addDays(0)} onChange={(e) => setDueDate(e.target.value)} aria-label={t("f.date")} />}
      </section>

      <section className="card">
        <h2><span className="step">5</span>{t("f.amount")}</h2>
        <div className="three">
          <div>
            <label className="lbl" htmlFor="tt">{t("f.total")}</label>
            <input id="tt" className="inp num" dir="ltr" inputMode="numeric" value={total} onChange={(e) => setTotal(e.target.value)} placeholder="0" />
          </div>
          <div>
            <label className="lbl" htmlFor="ad">{t("f.advance")}</label>
            <input id="ad" className="inp num" dir="ltr" inputMode="numeric" value={adv} onChange={(e) => setAdv(e.target.value)} placeholder="0" />
          </div>
          <div>
            <span className="lbl">{t("f.balance")}</span>
            <div className="inp num ro" dir="ltr" style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>{money(remaining)}</div>
          </div>
        </div>
      </section>

      <button type="button" className="btn g" style={{ height: 64, fontSize: 24 }} onClick={save}>
        <Icon n="check" s={30} w={3} />{t("f.save")}
      </button>
    </div>
  );
}
