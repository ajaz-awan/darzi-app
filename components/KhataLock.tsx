"use client";
import { useEffect, useState } from "react";
import Icon from "./Icon";
import PinPad from "./PinPad";
import { cloudConfigured, currentUser, signIn } from "@/lib/cloud";
import { wipeLocal } from "@/lib/db";
import { PIN_LEN, clearPin, verifyPin, waitSeconds } from "@/lib/lock";
import { useI18n } from "@/lib/i18n";

/** Shown instead of the accounts page while its PIN has not been typed. */
export default function KhataLock({ onUnlock }: { onUnlock: () => void }) {
  const { t } = useI18n();
  const [pin, setPin] = useState("");
  const [wrong, setWrong] = useState(false);
  const [wait, setWait] = useState(() => waitSeconds(Date.now(), "khata"));
  const [forgot, setForgot] = useState(false);
  const [email, setEmail] = useState<string | null>(null);
  const [pw, setPw] = useState("");
  const [bad, setBad] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (wait <= 0) return;
    const id = setInterval(() => setWait(waitSeconds(Date.now(), "khata")), 1000);
    return () => clearInterval(id);
  }, [wait]);

  useEffect(() => {
    if (!forgot || !cloudConfigured) return;
    currentUser().then((u) => setEmail(u?.email ?? null)).catch(() => {});
  }, [forgot]);

  async function change(v: string) {
    setPin(v);
    setWrong(false);
    if (v.length < PIN_LEN) return;
    setBusy(true);
    const ok = await verifyPin(v, "khata");
    setBusy(false);
    if (ok) return onUnlock();
    setPin("");
    setWrong(true);
    setWait(waitSeconds(Date.now(), "khata"));
  }

  // forgot: prove it is the owner with the cloud password, or (no cloud account) erase this phone's records
  async function removeWithPassword() {
    if (!email || !pw) return;
    setBusy(true);
    setBad(false);
    try {
      const { error } = await signIn(email, pw);
      if (error) throw error;
      clearPin("khata");
      onUnlock();
    } catch {
      setBad(true);
      setPw("");
    } finally {
      setBusy(false);
    }
  }
  async function removeByWiping() {
    setBusy(true);
    await wipeLocal();
    clearPin("khata");
    location.reload();
  }

  return (
    <section className="card kl" aria-label={t("kl.locked")}>
      <div className="kl-ic"><Icon n="lock" s={34} /></div>
      <h2 style={{ justifyContent: "center" }}>{t("kl.locked")}</h2>
      {forgot ? (
        <>
          {cloudConfigured && email ? (
            <>
              <p className="hint">{t("kl.forgot.cloud")}</p>
              <input className="inp" dir="ltr" type="password" autoComplete="current-password" aria-label={t("s.password")} value={pw} onChange={(e) => setPw(e.target.value)} />
              {bad && <p className="hint" role="status" style={{ color: "var(--bad)" }}>{t("kl.forgot.bad")}</p>}
              <button type="button" className="btn n" disabled={busy || !pw} onClick={removeWithPassword}>{t("kl.forgot.ok")}</button>
            </>
          ) : (
            <>
              <p className="hint">{t("kl.forgot.local")}</p>
              <button type="button" className="btn r" disabled={busy} onClick={removeByWiping}>{t("kl.forgot.wipe")}</button>
            </>
          )}
          <button type="button" className="btn l sm" disabled={busy} onClick={() => setForgot(false)}>{t("back")}</button>
        </>
      ) : (
        <>
          <p className="hint" role="status" style={{ minHeight: 24, textAlign: "center", color: wrong || wait > 0 ? "var(--bad)" : undefined }}>
            {wait > 0 ? t("lock.wait", { n: wait }) : wrong ? t("lock.wrong") : t("lock.title")}
          </p>
          <PinPad value={pin} onChange={change} disabled={busy || wait > 0} />
          <button type="button" className="btn l sm" onClick={() => setForgot(true)}>{t("kl.forgot")}</button>
        </>
      )}
    </section>
  );
}
