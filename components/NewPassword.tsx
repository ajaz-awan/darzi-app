"use client";
import { useState } from "react";
import { Sheet } from "./parts";
import { setNewPassword, signOut } from "@/lib/cloud";
import { useI18n } from "@/lib/i18n";
import { MIN_PASSWORD, weakPassword } from "@/lib/password";

/** Shown after the person opens the reset link from their email. */
export default function NewPassword({ onDone, toast }: { onDone: () => void; toast: (m: string) => void }) {
  const { t } = useI18n();
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);

  async function save() {
    if (pw.length < MIN_PASSWORD) return toast(t("s.err.pw8"));
    if (weakPassword(pw)) return toast(t("s.err.weak"));
    setBusy(true);
    try {
      const { error } = await setNewPassword(pw);
      if (error) throw error;
      toast(t("s.pw.changed"));
      onDone();
    } catch {
      toast(t("s.pw.fail"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet onClose={() => {}}>
      <div className="top"><h2>{t("s.pw.new")}</h2></div>
      <p className="hint">{t("s.pw.new.hint")}</p>
      <div>
        <label className="lbl" htmlFor="npw">{t("s.password")}</label>
        <input id="npw" className="inp" dir="ltr" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
      </div>
      <button type="button" className="btn g" disabled={busy} onClick={save}>{t("s.save")}</button>
      <button type="button" className="btn l sm" style={{ alignSelf: "flex-start" }} disabled={busy} onClick={async () => { await signOut().catch(() => {}); onDone(); }}>{t("back")}</button>
    </Sheet>
  );
}
