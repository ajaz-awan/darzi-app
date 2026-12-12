"use client";
import { useEffect } from "react";
import CrashScreen from "@/components/CrashScreen";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return <CrashScreen onRetry={() => location.reload()} />;
}
