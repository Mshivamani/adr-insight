import { Download, ExternalLink, Share2, X } from "lucide-react";
import { toast } from "sonner";
import { readyFileStore, useReadyFile } from "@/lib/adr/useExport";

export function FileReadySheet() {
  const file = useReadyFile();
  if (!file) return null;
  const kb = Math.max(1, Math.round(file.blob.size / 1024));
  const isPdf = file.blob.type === "application/pdf";
  const f = typeof File !== "undefined" ? new File([file.blob], file.name, { type: file.blob.type }) : null;
  const canShare = !!f && typeof navigator !== "undefined" && !!navigator.canShare?.({ files: [f] });

  const share = async () => {
    if (!f) return;
    try { await navigator.share({ files: [f], title: file.name }); }
    catch (e) { if ((e as DOMException).name !== "AbortError") toast.error("Sharing isn't available here — use Download or Open instead."); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/30 p-3 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="file-ready-title">
      <div className="card-surface w-full max-w-md space-y-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 id="file-ready-title" className="font-semibold">Your file is ready</h2>
            <p className="break-all text-xs text-muted-foreground">{file.name} · {kb} KB</p>
          </div>
          <button className="btn btn-ghost px-2" aria-label="Close" onClick={() => readyFileStore.set(null)}><X className="h-4 w-4" /></button>
        </div>
        <div className="grid gap-2">
          <a className="btn btn-primary justify-center" href={file.url} download={file.name}><Download className="h-4 w-4" /> Download</a>
          {canShare && <button className="btn btn-ghost justify-center" onClick={share}><Share2 className="h-4 w-4" /> Save or share…</button>}
          {isPdf && <a className="btn btn-ghost justify-center" href={file.url} target="_blank" rel="noopener"><ExternalLink className="h-4 w-4" /> Open PDF</a>}
        </div>
        <div className="rounded-lg bg-secondary/60 p-2 text-xs">
          <p className="font-semibold">If nothing happens on your phone</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            <li>You may be inside an app or editor preview that blocks downloads. Open the published app in Chrome (⋮ menu → “Open in Chrome”) and try again.</li>
            <li>{isPdf ? "Tap “Open PDF”, then in Chrome tap ⋮ → Download." : "Tap “Save or share…” and choose Files or Drive."}</li>
            <li>Saved files appear in Chrome ⋮ → Downloads or your phone's Files app.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
