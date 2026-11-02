import { useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { download, type ExportFile } from "./export";

/** A generated file waiting for the user to save it (used on phones / embedded previews). */
export type ReadyFile = ExportFile & { url: string };

let ready: ReadyFile | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export const readyFileStore = {
  subscribe: (f: () => void) => (subs.add(f), () => subs.delete(f)),
  get: () => ready,
  set(file: ExportFile | null) {
    // Revoke the previous link only when it is replaced or the sheet is closed — never while it is on screen.
    if (ready) URL.revokeObjectURL(ready.url);
    ready = file ? { ...file, url: URL.createObjectURL(file.blob) } : null;
    emit();
  },
};

export function useReadyFile() {
  return useSyncExternalStore(readyFileStore.subscribe, readyFileStore.get, () => null);
}

/** Phones/tablets and embedded previews often block or swallow automatic downloads. */
export function needsManualSave() {
  if (typeof window === "undefined") return false;
  let framed = false;
  try { framed = window.self !== window.top; } catch { framed = true; }
  const mobile = matchMedia("(pointer: coarse)").matches || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  return framed || mobile;
}

/** Runs an export with a busy state; success is only shown after a non-empty file exists. */
export function useExport() {
  const [busy, setBusy] = useState<string | null>(null);
  const run = async (key: string, fn: () => ExportFile | Promise<ExportFile>) => {
    if (busy) return;
    setBusy(key);
    try {
      const file = await fn();
      if (!file.blob.size) throw new Error("The generated file was empty.");
      if (needsManualSave()) {
        // Generation took an await, so the original tap no longer counts as a user gesture.
        // Show a sheet whose buttons are fresh taps that save/open the finished file.
        readyFileStore.set(file);
      } else {
        download(file.blob, file.name);
        toast.success(`Downloaded ${file.name}`);
      }
    } catch (e) {
      console.error("Export failed", e);
      toast.error(`Could not create the file: ${e instanceof Error ? e.message : "unknown error"}`);
    } finally {
      setBusy(null);
    }
  };
  return { busy, run };
}
