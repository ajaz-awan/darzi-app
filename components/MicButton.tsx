"use client";
import Icon from "./Icon";
import { useDictation } from "@/lib/dictate";
import { useI18n } from "@/lib/i18n";

/** Mic next to a text box: tap, speak, the words are typed in. Hidden where the browser can't do it. */
export default function MicButton({ onText, toast }: { onText: (s: string) => void; toast: (m: string) => void }) {
  const { t } = useI18n();
  const { supported, listening, toggle } = useDictation(onText, (k) =>
    toast(t(k === "perm" ? "err.mic" : k === "net" ? "mic.net" : "mic.none")),
  );
  if (!supported) return null;
  return (
    <button type="button" className={`micbtn ${listening ? "on" : ""}`} aria-pressed={listening} aria-label={listening ? t("mic.stop") : t("mic.aria")} onClick={toggle}>
      <Icon n={listening ? "stop" : "mic"} />
    </button>
  );
}
