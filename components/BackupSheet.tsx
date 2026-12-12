"use client";
import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import { Sheet } from "./parts";
import PinSetup from "./PinSetup";
import { dictationSetting, setDictation } from "@/lib/dictate";
import DeletedOrders from "./DeletedOrders";
import { exportAll, importAll, wipeLocal } from "@/lib/db";
import { cloudConfigured, currentUser, readSince, runSync, sendReset, signIn, signOut, signUp, storedUid } from "@/lib/cloud";
import { useI18n, type Lang } from "@/lib/i18n";
import { MIN_BACKUP_PW } from "@/lib/crypt";
import { MIN_PASSWORD, weakPassword } from "@/lib/password";
import { ymd } from "@/lib/util";

export const BACKUP_KEY = "darzi-last-backup";

interface Props {
  onClose: () => void;
  onRestored: () => void;
  onSync: (manual: boolean) => Promise<void>;
  syncing: boolean;
  shop: string;
  onShop: (name: string) => void;
  toast: (m: string) => void;
}

const LANGS: [Lang, string][] = [["ur", "اردو"], ["en", "English"]];

export default function BackupSheet({ onClose, onRestored, onSync, syncing, shop, onShop, toast }: Props) {
  const { t, lang, setLang, locale } = useI18n();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [user, setUser] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [name, setName] = useState(shop);
  const [askOut, setAskOut] = useState(false);
  const [bpw, setBpw] = useState("");
  const [, bump] = useState(0);
  const [dict, setDict] = useState<"on" | "off" | null>(null);
  useEffect(() => { setDict(dictationSetting()); }, []);

  useEffect(() => {
    currentUser().then((u) => setUser(u?.email ?? null)).catch(() => {});
  }, []);

  async function backup() {
    if (bpw && bpw.length < MIN_BACKUP_PW) return toast(t("s.bpw.short"));
    // a file without a password can be opened by anyone it is sent to: make that a conscious choice
    if (!bpw && !window.confirm(t("s.bpw.warn"))) return;
    setBusy(true);
    try {
      const blob = await exportAll(bpw || undefined);
      const file = new File([blob], `darzi-backup-${ymd(new Date())}.${bpw ? "darzi" : "json"}`, { type: bpw ? "application/octet-stream" : "application/json" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: t("s.share.title") });
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      }
      try { localStorage.setItem(BACKUP_KEY, String(Date.now())); } catch {}
      toast(t("s.backup.ok"));
      onClose();
    } catch (e) {
      if ((e as Error).name !== "AbortError") toast(t("s.backup.fail"));
    } finally {
      setBusy(false);
    }
  }

  async function restore(f?: File | null) {
    if (!f) return;
    setBusy(true);
    try {
      const n = await importAll(f, bpw || undefined);
      toast(t("s.restored", { n }));
      onRestored();
      onClose();
    } catch (e) {
      const m = (e as Error).message;
      toast(t(m === "password" ? "s.bpw.need" : m === "wrong password" ? "s.bpw.wrong" : "s.badfile"));
    } finally {
      setBusy(false);
    }
  }

  async function login(create: boolean) {
    if (!email.trim() || pw.length < 6) return toast(t("s.err.cred"));
    if (create && pw.length < MIN_PASSWORD) return toast(t("s.err.pw8"));
    if (create && weakPassword(pw)) return toast(t("s.err.weak"));
    setBusy(true);
    try {
      const { data, error } = create ? await signUp(email.trim(), pw) : await signIn(email.trim(), pw);
      if (error) throw error;
      if (!data.session) return toast(t("s.confirm.mail"));
      const old = storedUid();
      if (old && data.session.user.id !== old) {
        // this phone still holds another account's records: never mix them
        await signOut().catch(() => {});
        setPw("");
        return toast(t("s.err.otheracc"));
      }
      setUser(email.trim());
      setPw("");
      await onSync(true);
      bump((n) => n + 1);
    } catch {
      toast(t("s.err.login"));
    } finally {
      setBusy(false);
    }
  }

  async function forgot() {
    if (!email.trim()) return toast(t("s.err.cred"));
    // one email per minute, so nobody can use this button to flood an inbox
    const last = Number(sessionStorage.getItem("darzi-reset-at") ?? 0);
    if (Date.now() - last < 60_000) return toast(t("s.reset.wait"));
    sessionStorage.setItem("darzi-reset-at", String(Date.now()));
    setBusy(true);
    try {
      const { error } = await sendReset(email.trim());
      if (error) throw error;
      toast(t("s.reset.sent"));
    } catch {
      toast(t("s.reset.fail"));
    } finally {
      setBusy(false);
    }
  }

  async function logout(erase: boolean) {
    setBusy(true);
    try {
      if (erase) {
        // last sync first, so nothing that only lives on this phone is lost
        try { await runSync(); } catch { return toast(t("s.out.fail")); }
      }
      await signOut().catch(() => {});
      if (erase) {
        await wipeLocal();
        location.reload();
        return;
      }
      setUser(null);
      setAskOut(false);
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
  try { last = since ? new Date(since).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" }) : ""; } catch {}

  return (
    <Sheet onClose={onClose}>
      <div className="top">
        <h2>{t("settings")}</h2>
        <button type="button" className="hbtn" style={{ background: "var(--tint)", color: "var(--navy)" }} aria-label={t("close")} onClick={onClose}><Icon n="x" /></button>
      </div>

      <section className="card">
        <h2>{t("s.lang")}</h2>
        <div className="seg" role="group" aria-label={t("s.lang")}>
          {LANGS.map(([l, label]) => (
            <button type="button" key={l} className={`chip ${lang === l ? "on" : ""}`} aria-pressed={lang === l} onClick={() => setLang(l)}>{label}</button>
          ))}
        </div>
      </section>

      <PinSetup toast={toast} />
      <PinSetup toast={toast} scope="khata" />

      <section className="card">
        <h2>{t("s.dict.title")}</h2>
        <p className="hint">{t("s.dict.hint")}</p>
        <div className="seg" role="group" aria-label={t("s.dict.title")}>
          {(["on", "off"] as const).map((v) => (
            <button type="button" key={v} className={`chip ${(dict ?? "on") === v ? "on" : ""}`} aria-pressed={(dict ?? "on") === v} onClick={() => { setDictation(v); setDict(v); }}>
              {t(v === "on" ? "s.dict.on" : "s.dict.off")}
            </button>
          ))}
        </div>
      </section>

      <section className="card">
        <h2>{t("s.shop.title")}</h2>
        <p className="hint">{t("s.shop.hint")}</p>
        <div style={{ display: "flex", gap: 8 }}>
          <input className="inp" value={name} maxLength={40} placeholder={t("s.shop.ph")} aria-label={t("s.shop.aria")} onChange={(e) => setName(e.target.value)} />
          <button type="button" className="btn n sm" onClick={() => { onShop(name.trim()); toast(t("s.shop.saved")); }}>{t("s.save")}</button>
        </div>
      </section>

      {cloudConfigured && (
        <section className="card">
          <h2>{t("s.cloud")}</h2>
          {user ? (
            <>
              <div className="hint" dir="ltr">{user}</div>
              <div style={{ fontSize: 16 }}>{last ? t("s.last", { t: last }) : t("s.notsynced")}</div>
              <button type="button" className="btn g" disabled={busy || syncing} onClick={syncBtn}><Icon n="upload" />{syncing ? t("s.syncing") : t("s.sync")}</button>
              {askOut ? (
                <>
                  <p className="hint">{t("s.out.ask")}</p>
                  <button type="button" className="btn l" disabled={busy} onClick={() => logout(false)}>{t("s.out.keep")}</button>
                  <button type="button" className="btn r" disabled={busy} onClick={() => logout(true)}>{t("s.out.erase")}</button>
                  <p className="hint">{t("s.out.hint")}</p>
                  <button type="button" className="btn l sm" style={{ alignSelf: "flex-start" }} disabled={busy} onClick={() => setAskOut(false)}>{t("back")}</button>
                </>
              ) : (
                <button type="button" className="btn l sm" style={{ alignSelf: "flex-start" }} onClick={() => setAskOut(true)}>{t("s.logout")}</button>
              )}
            </>
          ) : (
            <>
              <p className="hint">{t("s.cloud.hint")}</p>
              <div><label className="lbl" htmlFor="em">{t("s.email")}</label><input id="em" className="inp" dir="ltr" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
              <div><label className="lbl" htmlFor="pw">{t("s.password")}</label><input id="pw" className="inp" dir="ltr" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} /></div>
              <p className="hint">{t("s.pw.hint")}</p>
              <button type="button" className="btn n" disabled={busy} onClick={() => login(false)}>{t("s.login")}</button>
              <button type="button" className="btn l sm" style={{ alignSelf: "flex-start" }} disabled={busy} onClick={() => login(true)}>{t("s.signup")}</button>
              <button type="button" className="btn l sm" style={{ alignSelf: "flex-start" }} disabled={busy} onClick={forgot}>{t("s.forgot")}</button>
            </>
          )}
        </section>
      )}

      <DeletedOrders onRestored={onRestored} toast={toast} />

      <section className="card">
        <h2>{t("s.file")}</h2>
        <p className="hint">{t("s.file.hint")}</p>
        <div>
          <label className="lbl" htmlFor="bkpw">{t("s.bpw")}</label>
          <input id="bkpw" className="inp" dir="ltr" type="password" autoComplete="off" value={bpw} onChange={(e) => setBpw(e.target.value)} />
          <p className="hint" style={{ marginTop: 6 }}>{t("s.bpw.hint")}</p>
        </div>
        <button type="button" className="btn o" disabled={busy} onClick={backup}><Icon n="upload" />{t("s.backup")}</button>
        <button type="button" className="btn l" disabled={busy} onClick={() => fileRef.current?.click()}><Icon n="download" />{t("s.restore")}</button>
        <input ref={fileRef} type="file" accept="application/json,application/octet-stream,.json,.darzi" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; restore(f); }} />
      </section>
    </Sheet>
  );
}
