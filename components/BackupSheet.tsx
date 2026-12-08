"use client";
import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import { Sheet } from "./parts";
import { exportAll, importAll } from "@/lib/db";
import { cloudConfigured, currentUser, readSince, signIn, signOut, signUp } from "@/lib/cloud";
import { ymd } from "@/lib/util";

export const BACKUP_KEY = "darzi-last-backup";

interface Props {
  onClose: () => void;
  onRestored: () => void;
  onSync: (manual: boolean) => Promise<void>;
  syncing: boolean;
  toast: (m: string) => void;
}

export default function BackupSheet({ onClose, onRestored, onSync, syncing, toast }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [user, setUser] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [, bump] = useState(0);

  useEffect(() => {
    currentUser().then((u) => setUser(u?.email ?? null)).catch(() => {});
  }, []);

  async function backup() {
    setBusy(true);
    try {
      const blob = await exportAll();
      const file = new File([blob], `darzi-backup-${ymd(new Date())}.json`, { type: "application/json" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: "درزی بیک اپ" });
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      }
      try { localStorage.setItem(BACKUP_KEY, String(Date.now())); } catch {}
      toast("بیک اپ بن گیا");
      onClose();
    } catch (e) {
      if ((e as Error).name !== "AbortError") toast("بیک اپ نہیں بن سکا");
    } finally {
      setBusy(false);
    }
  }

  async function restore(f?: File | null) {
    if (!f) return;
    setBusy(true);
    try {
      const n = await importAll(f);
      toast(`${n} آرڈر بحال ہو گئے`);
      onRestored();
      onClose();
    } catch {
      toast("یہ بیک اپ فائل درست نہیں");
    } finally {
      setBusy(false);
    }
  }

  async function login(create: boolean) {
    if (!email.trim() || pw.length < 6) return toast("ای میل اور 6 حرف کا پاس ورڈ لکھیں");
    setBusy(true);
    try {
      const { data, error } = create ? await signUp(email.trim(), pw) : await signIn(email.trim(), pw);
      if (error) throw error;
      if (!data.session) return toast("ای میل پر آیا لنک کھولیں، پھر لاگ ان کریں");
      setUser(email.trim());
      setPw("");
      await onSync(true);
      bump((n) => n + 1);
    } catch {
      toast("لاگ ان نہیں ہو سکا");
    } finally {
      setBusy(false);
    }
  }

  async function syncBtn() {
    await onSync(true);
    bump((n) => n + 1);
  }

  const since = readSince();
  let last = "";
  try { last = since ? new Date(since).toLocaleString("ur-PK-u-nu-latn", { dateStyle: "medium", timeStyle: "short" }) : ""; } catch {}

  return (
    <Sheet onClose={onClose}>
      <div className="top">
        <h2>بیک اپ</h2>
        <button type="button" className="hbtn" style={{ background: "var(--tint)", color: "var(--navy)" }} aria-label="بند کریں" onClick={onClose}><Icon n="x" /></button>
      </div>

      {cloudConfigured && (
        <section className="card">
          <h2>کلاؤڈ بیک اپ (خودکار)</h2>
          {user ? (
            <>
              <div style={{ color: "var(--muted)", fontSize: 16 }} dir="ltr">{user}</div>
              <div style={{ fontSize: 16 }}>{last ? `آخری سنک: ${last}` : "ابھی سنک نہیں ہوا"}</div>
              <button type="button" className="btn g" disabled={busy || syncing} onClick={syncBtn}><Icon n="upload" />{syncing ? "سنک ہو رہا ہے…" : "ابھی سنک کریں"}</button>
              <button type="button" className="btn l sm" style={{ alignSelf: "flex-start" }} onClick={async () => { await signOut(); setUser(null); }}>لاگ آؤٹ</button>
            </>
          ) : (
            <>
              <p style={{ margin: 0, color: "var(--muted)", fontSize: 16 }}>ایک بار لاگ ان کریں۔ اس کے بعد ہر تبدیلی انٹرنیٹ ملتے ہی خود محفوظ ہو جائے گی اور فون بدلنے پر سب واپس آ جائے گا۔</p>
              <div><label className="lbl" htmlFor="em">ای میل</label><input id="em" className="inp" dir="ltr" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
              <div><label className="lbl" htmlFor="pw">پاس ورڈ</label><input id="pw" className="inp" dir="ltr" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} /></div>
              <button type="button" className="btn n" disabled={busy} onClick={() => login(false)}>لاگ ان</button>
              <button type="button" className="btn l sm" style={{ alignSelf: "flex-start" }} disabled={busy} onClick={() => login(true)}>نیا اکاؤنٹ بنائیں</button>
            </>
          )}
        </section>
      )}

      <section className="card">
        <h2>فائل بیک اپ</h2>
        <p style={{ margin: 0, color: "var(--muted)", fontSize: 16 }}>
          سارا ریکارڈ (تصویریں اور آوازیں بھی) ایک فائل میں محفوظ ہو جاتا ہے۔ اسے واٹس ایپ یا گوگل ڈرائیو پر بھیج دیں۔
        </p>
        <button type="button" className="btn o" disabled={busy} onClick={backup}><Icon n="upload" />بیک اپ بنائیں</button>
        <button type="button" className="btn l" disabled={busy} onClick={() => fileRef.current?.click()}><Icon n="download" />بیک اپ سے بحال کریں</button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => restore(e.target.files?.[0])} />
      </section>
    </Sheet>
  );
}
