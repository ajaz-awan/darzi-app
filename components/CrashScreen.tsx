"use client";
import { exportAll } from "@/lib/db";

// Shown if the app ever breaks. Plain inline styles on purpose: it must work even when nothing else does.
export default function CrashScreen({ onRetry }: { onRetry?: () => void }) {
  async function backup() {
    try {
      const blob = await exportAll();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `darzi-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    } catch {
      alert("Backup failed / بیک اپ نہیں بن سکا");
    }
  }
  const btn = { height: 56, borderRadius: 16, border: 0, fontSize: 19, fontWeight: 700, padding: "0 18px", width: "100%" } as const;
  return (
    <main style={{ minHeight: "100dvh", background: "#050403", color: "#F6E6BF", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, padding: 20, textAlign: "center", fontFamily: "system-ui, sans-serif" }}>
      <h1 style={{ margin: 0, fontSize: 26 }}>کچھ گڑبڑ ہو گئی<br />Something went wrong</h1>
      <p style={{ margin: 0, maxWidth: 340, lineHeight: 1.6, color: "#CDB88A" }}>
        آپ کا ریکارڈ فون میں محفوظ ہے۔ پہلے بیک اپ بنا لیں، پھر ایپ دوبارہ کھولیں۔
        <br />Your records are still on this phone. Save a backup first, then reload.
      </p>
      <button type="button" style={{ ...btn, maxWidth: 340, background: "linear-gradient(180deg,#EFD08A,#B98A32)", color: "#1A1207" }} onClick={backup}>بیک اپ فائل بنائیں · Save backup</button>
      <button type="button" style={{ ...btn, maxWidth: 340, background: "#1D1710", color: "#F3D98F", border: "1px solid #5B4521" }} onClick={() => (onRetry ? onRetry() : location.reload())}>دوبارہ کھولیں · Reload</button>
    </main>
  );
}
