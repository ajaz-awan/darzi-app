"use client";
import { useState } from "react";
import PinPad from "./PinPad";
import { PIN_LEN, clearPin, hasPin, lockSupported, setPin, verifyPin, waitSeconds } from "@/lib/lock";
import { useI18n, type Key } from "@/lib/i18n";

type Flow = "set" | "change" | "remove";
type Step = "cur" | "new" | "again";
const STEPS: Record<Flow, Step[]> = { set: ["new", "again"], change: ["cur", "new", "again"], remove: ["cur"] };
const TITLE: Record<Step, Key> = { cur: "pin.cur", new: "pin.new", again: "pin.again" };

/** Settings card: turn the PIN on, change it, or remove it. */
export default function PinSetup({ toast }: { toast: (m: string) => void }) {
  const { t } = useI18n();
  const [on, setOn] = useState(() => hasPin());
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
      if (waitSeconds() > 0) { setPinState(""); return setErr(t("lock.wait", { n: waitSeconds() })); }
      if (!(await verifyPin(v))) { setPinState(""); return setErr(t("lock.wrong")); }
      if (flow === "remove") { clearPin(); setOn(false); stop(); return toast(t("pin.removed")); }
    } else if (step === "new") {
      setNext(v);
    } else {
      if (v !== next) { setPinState(""); setNext(""); setI(STEPS[flow].indexOf("new")); return setErr(t("pin.mismatch")); }
      try { await setPin(v); } catch { stop(); return toast(t("pin.nocrypto")); }
      setOn(true); stop();
      return toast(t("pin.done"));
    }
    setPinState("");
    setI(i + 1);
  }

  return (
    <section className="card">
      <h2>{t("s.pin.title")}</h2>
      {flow ? (
        <>
          <p className="hint" role="status" style={{ textAlign: "center", color: err ? "var(--bad)" : undefined }}>{err || t(TITLE[STEPS[flow][i]])}</p>
          <PinPad value={pin} onChange={change} />
          <button type="button" className="btn l sm" onClick={stop}>{t("back")}</button>
        </>
      ) : (
        <>
          <p className="hint">{on ? t("s.pin.on") : t("s.pin.hint")}</p>
          <p className="hint">{t("s.pin.note")}</p>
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
