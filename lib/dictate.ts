"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useI18n } from "./i18n";

// Voice typing with the browser's own speech recognition (Chrome on Android has it).
// It needs internet, and the browser asks for the microphone itself.

interface Rec {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type Ctor = new () => Rec;

const ctor = (): Ctor | undefined => {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as { SpeechRecognition?: Ctor; webkitSpeechRecognition?: Ctor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};

export type DictateError = "perm" | "net" | "none";

// Speech goes to the browser's speech service, so the person decides: ask once, and a switch in Settings.
export const DICT_KEY = "darzi-dictate"; // "on" | "off" | unset (not asked yet)
const DICT_EVENT = "darzi-dictate-change";
export const dictationSetting = (): "on" | "off" | null => {
  try { const v = localStorage.getItem(DICT_KEY); return v === "on" || v === "off" ? v : null; } catch { return null; }
};
export function setDictation(v: "on" | "off") {
  try { localStorage.setItem(DICT_KEY, v); } catch {}
  window.dispatchEvent(new Event(DICT_EVENT));
}

export function useDictation(onText: (text: string) => void, onError: (kind: DictateError) => void) {
  const { lang, t } = useI18n();
  const [supported, setSupported] = useState(false);
  const [off, setOff] = useState(false);
  const [listening, setListening] = useState(false);
  const rec = useRef<Rec | null>(null);
  const cb = useRef({ onText, onError });
  cb.current = { onText, onError };

  useEffect(() => {
    setSupported(!!ctor());
    const sync = () => setOff(dictationSetting() === "off");
    sync();
    window.addEventListener(DICT_EVENT, sync);
    return () => { window.removeEventListener(DICT_EVENT, sync); rec.current?.abort(); };
  }, []);

  const toggle = useCallback(() => {
    if (rec.current) return rec.current.stop();
    const C = ctor();
    if (!C) return;
    if (dictationSetting() === null) {
      if (!window.confirm(t("mic.consent"))) return;
      setDictation("on");
    }
    const r = new C();
    r.lang = lang === "ur" ? "ur-PK" : "en-US";
    r.interimResults = false;
    r.continuous = false;
    r.maxAlternatives = 1;
    let heard = false;
    let failed = false;
    r.onresult = (e) => {
      const text = Array.from(e.results).map((x) => x[0]?.transcript ?? "").join(" ").trim();
      if (text) { heard = true; cb.current.onText(text); }
    };
    r.onerror = (e) => {
      failed = true;
      const k = e.error;
      if (k === "not-allowed" || k === "service-not-allowed") cb.current.onError("perm");
      else if (k === "network") cb.current.onError("net");
      else if (k !== "aborted") cb.current.onError("none");
    };
    r.onend = () => {
      rec.current = null;
      setListening(false);
      if (!heard && !failed) cb.current.onError("none");
    };
    rec.current = r;
    setListening(true);
    try { r.start(); } catch { rec.current = null; setListening(false); }
  }, [lang, t]);

  return { supported: supported && !off, listening, toggle };
}
