"use client";
import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";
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
  if (o.status === "delivered") return { cls: "", label: "ڈیلیور ہو گیا", icon: "check" as const };
  if (o.status === "ready") return { cls: "ok", label: "تیار", icon: "check" as const };
  if (o.due < todayStr()) return { cls: "bad", label: "لیٹ", icon: "clock" as const };
  return { cls: "warn", label: "سلائی جاری", icon: "scissors" as const };
}

export function StatusPill({ o }: { o: Order }) {
  const s = statusOf(o);
  return (
    <span className={`pill ${s.cls}`} style={s.cls ? undefined : { background: "#E4E9F5", color: "#1B2A4A" }}>
      <Icon n={s.icon} s={18} w={2.6} />
      {s.label}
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

export function useRecorder() {
  const [rec, setRec] = useState(false);
  const mr = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const done = useRef<((b: Blob) => void) | null>(null);

  async function start() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const m = new MediaRecorder(stream);
    chunks.current = [];
    m.ondataavailable = (e) => chunks.current.push(e.data);
    m.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      done.current?.(new Blob(chunks.current, { type: m.mimeType || "audio/webm" }));
    };
    m.start();
    mr.current = m;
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
