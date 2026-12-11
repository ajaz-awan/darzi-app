"use client";
import Icon from "./Icon";
import { useI18n } from "@/lib/i18n";
import { MEASURE_FIELDS, type MeasureKey, type Measures } from "@/lib/types";

const num = (s: string) => {
  const n = parseFloat(s.replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
};

export default function MeasureGrid({ value, onChange }: { value: Measures; onChange: (m: Measures) => void }) {
  const { t } = useI18n();
  const set = (k: MeasureKey, v: number) => onChange({ ...value, [k]: Math.max(0, Math.round(v * 2) / 2) });
  return (
    <div className="two">
      {MEASURE_FIELDS.map((k) => {
        const label = t(`m.${k}` as const);
        return (
          <div className="meas" key={k}>
            <span>{label}</span>
            <div className="step-row">
              <button type="button" className="sb" aria-label={t("m.dec", { x: label })} onClick={() => set(k, value[k] - 0.5)}><Icon n="minus" s={22} w={3} /></button>
              <input inputMode="decimal" dir="ltr" value={value[k]} aria-label={label} onChange={(e) => set(k, num(e.target.value))} />
              <button type="button" className="sb p" aria-label={t("m.inc", { x: label })} onClick={() => set(k, value[k] + 0.5)}><Icon n="plus" s={22} w={3} /></button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
