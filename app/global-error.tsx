"use client";
import { useEffect } from "react";
import CrashScreen from "@/components/CrashScreen";

// Last resort: used if even the page layout breaks.
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <html lang="ur" dir="rtl">
      <body style={{ margin: 0, background: "#050403" }}>
        <CrashScreen />
      </body>
    </html>
  );
}
