"use client";
import { useEffect, useState } from "react";
import Logo from "./Logo";
import PinPad from "./PinPad";
import { cloudConfigured, signOut } from "@/lib/cloud";
import { wipeLocal } from "@/lib/db";
import { PIN_LEN, clearPin, verifyPin, waitSeconds } from "@/lib/lock";
import { useI18n } from "@/lib/i18n";

export default function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const { t } = useI18n();
  const [pin, setPin] = useState("");
  const [wrong, setWrong] = useState(false);
  const [wait, setWait] = useState(() => waitSeconds());
  const [forgot, setForgot] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (wait <= 0) return;
    const id = setInterval(() => setWait(waitSeconds()), 1000);
    return () => clearInterval(id);
  }, [wait]);

  async function change(v: string) {
    setPin(v);
    setWrong(false);
    if (v.length < PIN_LEN) return;
    setBusy(true);
    const ok = await verifyPin(v);
    setBusy(false);
    if (ok) return onUnlock();
    setPin("");
    setWrong(true);
    setWait(waitSeconds());
  }

  async function erase() {
    setBusy(true);
    // sign out first, otherwise the cloud copy would flow straight back in without a PIN
    if (cloudConfigured) await signOut().catch(() => {});
    await wipeLocal();
    clearPin();
    location.reload();
  }

  return (
    <main className="lock">
      <Logo size={220} full />
      {forgot ? (
        <>
          <p className="hint" style={{ maxWidth: 320, textAlign: "center" }}>{t("lock.forgot.warn")}</p>
          <button type="button" className="btn r" style={{ maxWidth: 320 }} disabled={busy} onClick={erase}>{t("lock.forgot.yes")}</button>
          <button type="button" className="btn l" style={{ maxWidth: 320 }} disabled={busy} onClick={() => setForgot(false)}>{t("back")}</button>
        </>
      ) : (
        <>
          <h1 style={{ margin: 0 }}>{t("lock.title")}</h1>
          <p className="hint" role="status" style={{ minHeight: 24, color: wrong || wait > 0 ? "var(--bad)" : undefined }}>
            {wait > 0 ? t("lock.wait", { n: wait }) : wrong ? t("lock.wrong") : ""}
          </p>
          <PinPad value={pin} onChange={change} disabled={busy || wait > 0} />
          <button type="button" className="btn l sm" onClick={() => setForgot(true)}>{t("lock.forgot")}</button>
        </>
      )}
    </main>
  );
}
