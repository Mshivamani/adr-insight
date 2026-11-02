import { useState } from "react";
import { toast } from "sonner";

/** Runs an export, shows a busy state, and only reports success after a file was actually produced. */
export function useExport() {
  const [busy, setBusy] = useState<string | null>(null);
  const run = async (key: string, fn: () => string | Promise<string>) => {
    if (busy) return;
    setBusy(key);
    try {
      const name = await fn();
      toast.success(`Downloaded ${name}`);
    } catch (e) {
      console.error("Export failed", e);
      toast.error(`Could not create the file: ${e instanceof Error ? e.message : "unknown error"}`);
    } finally {
      setBusy(null);
    }
  };
  return { busy, run };
}
