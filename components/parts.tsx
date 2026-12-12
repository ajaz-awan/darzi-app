"use client";
import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import { useI18n } from "@/lib/i18n";
import type { Order } from "@/lib/types";
import { todayStr } from "@/lib/util";

export function useBlobUrl(b?: Blob) {
  const [u, setU] = useState<string>();
  useEffect(() => {
    if (!b) return setU(undefined);
    const x = URL.createObjectURL(b);
    setU(x);
    return () => URL.revokeObjectURL(x);
  }, [b]);
  return u;
}

export function Avatar({ blob }: { blob?: Blob }) {
  const url = useBlobUrl(blob);
  return (
    <div className="avatar">
      {url ? <img src={url} alt="" /> : <Icon n="user" s={28} w={2} />}
    </div>
  );
}

export function statusOf(o: Order) {
  if (o.status === "delivered") return { cls: "plain", key: "status.delivered" as const, icon: "check" as const };
  if (o.status === "ready") return { cls: "ok", key: "status.ready" as const, icon: "check" as const };
  if (o.due < todayStr()) return { cls: "bad", key: "status.late" as const, icon: "clock" as const };
  return { cls: "warn", key: "status.sewing" as const, icon: "scissors" as const };
}

export function StatusPill({ o }: { o: Order }) {
  const { t } = useI18n();
  const s = statusOf(o);
  return (
    <span className={`pill ${s.cls}`}>
      <Icon n={s.icon} s={18} w={2.6} />
      {t(s.key)}
    </span>
  );
}

export function Sheet({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="over" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}

/** A voice note stops by itself after this many seconds. */
export const MAX_VOICE_SECONDS = 90;

export function useRecorder(onAutoStop?: (b: Blob) => void) {
  const [rec, setRec] = useState(false);
  const mr = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const done = useRef<((b: Blob) => void) | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const auto = useRef(onAutoStop);
  auto.current = onAutoStop;

  async function start() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const m = new MediaRecorder(stream);
    chunks.current = [];
    m.ondataavailable = (e) => chunks.current.push(e.data);
    m.onstop = () => {
      if (timer.current) clearTimeout(timer.current);
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(chunks.current, { type: m.mimeType || "audio/webm" });
      if (done.current) done.current(blob);
      else auto.current?.(blob); // stopped by the time limit, nobody pressed stop
      done.current = null;
      setRec(false);
    };
    m.start();
    mr.current = m;
    timer.current = setTimeout(() => m.state === "recording" && m.stop(), MAX_VOICE_SECONDS * 1000);
    setRec(true);
  }
  function stop() {
    return new Promise<Blob>((res) => {
      done.current = res;
      mr.current?.stop();
      setRec(false);
    });
  }
  return { rec, start, stop };
}

export function VoicePlayer({ blob }: { blob: Blob }) {
  const url = useBlobUrl(blob);
  return url ? <audio controls src={url} /> : null;
}
