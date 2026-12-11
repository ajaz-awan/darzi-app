"use client";
import Icon from "./Icon";
import { PIN_LEN } from "@/lib/lock";
import { useI18n } from "@/lib/i18n";

/** Big number keypad. Always left-to-right so it looks like a phone keypad. */
export default function PinPad({ value, onChange, disabled }: { value: string; onChange: (v: string) => void; disabled?: boolean }) {
  const { t } = useI18n();
  const add = (d: string) => value.length < PIN_LEN && onChange(value + d);
  return (
    <div dir="ltr" className="pinpad">
      <div className="dots" aria-hidden="true">
        {Array.from({ length: PIN_LEN }, (_, i) => <span key={i} className={i < value.length ? "on" : ""} />)}
      </div>
      <div className="keys">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <button type="button" key={d} className="key" disabled={disabled} onClick={() => add(d)}>{d}</button>
        ))}
        <span />
        <button type="button" className="key" disabled={disabled} onClick={() => add("0")}>0</button>
        <button type="button" className="key" disabled={disabled} aria-label={t("pin.del")} onClick={() => onChange(value.slice(0, -1))}><Icon n="x" /></button>
      </div>
    </div>
  );
}
