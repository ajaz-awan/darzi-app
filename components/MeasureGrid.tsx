"use client";
import { useState } from "react";
import Icon from "./Icon";
import { useI18n } from "@/lib/i18n";
import { MEASURE_FIELDS, type MeasureKey, type Measures } from "@/lib/types";

const num = (s: string) => {
  const n = parseFloat(s.replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
};

/** Measurements go up and down in quarter inches (2, 2.25, 2.5, 2.75, 3 ...). */
export const STEP = 0.25;
const snap = (v: number) => Math.max(0, Math.round(v / STEP) * STEP);

/** The text box keeps what is being typed ("2." or "2.3") and snaps the value when you leave it. */
function Box({ v, label, onSet }: { v: number; label: string; onSet: (n: number) => void }) {
  const [txt, setTxt] = useState<string | null>(null);
  return (
    <input
      inputMode="decimal"
      dir="ltr"
      value={txt ?? String(v)}
      aria-label={label}
      onFocus={(e) => e.target.select()}
      onChange={(e) => { setTxt(e.target.value); onSet(num(e.target.value)); }}
      onBlur={() => setTxt(null)}
    />
  );
}

export default function MeasureGrid({ value, onChange }: { value: Measures; onChange: (m: Measures) => void }) {
  const { t } = useI18n();
  const set = (k: MeasureKey, v: number) => onChange({ ...value, [k]: snap(v) });
  return (
    <div className="two">
      {MEASURE_FIELDS.map((k) => {
        const label = t(`m.${k}` as const);
        return (
          <div className="meas" key={k}>
            <span>{label}</span>
            <div className="step-row">
              <button type="button" className="sb" aria-label={t("m.dec", { x: label })} onClick={() => set(k, value[k] - STEP)}><Icon n="minus" s={22} w={3} /></button>
              <Box v={value[k]} label={label} onSet={(n) => set(k, n)} />
              <button type="button" className="sb p" aria-label={t("m.inc", { x: label })} onClick={() => set(k, value[k] + STEP)}><Icon n="plus" s={22} w={3} /></button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
