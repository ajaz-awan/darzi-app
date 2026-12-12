"use client";
import { useState } from "react";
import PinPad from "./PinPad";
import { PIN_LEN, clearPin, hasPin, lockSupported, setPin, verifyPin, waitSeconds, type Scope } from "@/lib/lock";
import { useI18n, type Key } from "@/lib/i18n";

type Flow = "set" | "change" | "remove";
type Step = "cur" | "new" | "again";
const STEPS: Record<Flow, Step[]> = { set: ["new", "again"], change: ["cur", "new", "again"], remove: ["cur"] };
const TITLE: Record<Step, Key> = { cur: "pin.cur", new: "pin.new", again: "pin.again" };

/** Settings card: turn a PIN on, change it, or remove it. `scope` picks the whole-app lock or the accounts-page lock. */
export default function PinSetup({ toast, scope = "app" }: { toast: (m: string) => void; scope?: Scope }) {
  const { t } = useI18n();
  const khata = scope === "khata";
  const [on, setOn] = useState(() => hasPin(scope));
  const [flow, setFlow] = useState<Flow | null>(null);
  const [i, setI] = useState(0);
  const [pin, setPinState] = useState("");
  const [next, setNext] = useState("");
  const [err, setErr] = useState("");

  const stop = () => { setFlow(null); setI(0); setPinState(""); setNext(""); setErr(""); };
  const start = (f: Flow) => {
    if (!lockSupported()) return toast(t("pin.nocrypto"));
    setFlow(f); setI(0); setPinState(""); setNext(""); setErr("");
  };

  async function change(v: string) {
    setPinState(v);
    setErr("");
    if (!flow || v.length < PIN_LEN) return;
    const step = STEPS[flow][i];
    if (step === "cur") {
      if (waitSeconds(Date.now(), scope) > 0) { setPinState(""); return setErr(t("lock.wait", { n: waitSeconds(Date.now(), scope) })); }
      if (!(await verifyPin(v, scope))) { setPinState(""); return setErr(t("lock.wrong")); }
      if (flow === "remove") { clearPin(scope); setOn(false); stop(); return toast(t("pin.removed")); }
    } else if (step === "new") {
      setNext(v);
    } else {
      if (v !== next) { setPinState(""); setNext(""); setI(STEPS[flow].indexOf("new")); return setErr(t("pin.mismatch")); }
      try { await setPin(v, scope); } catch { stop(); return toast(t("pin.nocrypto")); }
      setOn(true); stop();
      return toast(t("pin.done"));
    }
    setPinState("");
    setI(i + 1);
  }

  return (
    <section className="card">
      <h2>{t(khata ? "s.kpin.title" : "s.pin.title")}</h2>
      {flow ? (
        <>
          <p className="hint" role="status" style={{ textAlign: "center", color: err ? "var(--bad)" : undefined }}>{err || t(TITLE[STEPS[flow][i]])}</p>
          <PinPad value={pin} onChange={change} />
          <button type="button" className="btn l sm" onClick={stop}>{t("back")}</button>
        </>
      ) : (
        <>
          <p className="hint">{on ? t(khata ? "s.kpin.on" : "s.pin.on") : t(khata ? "s.kpin.hint" : "s.pin.hint")}</p>
          {!khata && <p className="hint">{t("s.pin.note")}</p>}
          {on ? (
            <div className="seg">
              <button type="button" className="chip" onClick={() => start("change")}>{t("s.pin.change")}</button>
              <button type="button" className="chip" onClick={() => start("remove")}>{t("s.pin.remove")}</button>
            </div>
          ) : (
            <button type="button" className="btn n sm" onClick={() => start("set")}>{t("s.pin.set")}</button>
          )}
        </>
      )}
    </section>
  );
}
