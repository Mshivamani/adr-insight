import { useState } from "react";
import { toast } from "sonner";
import { adrStore } from "@/lib/adr/store";
import type { AdrCase } from "@/lib/adr/types";
import { FOLLOWUP_STATUSES, sortFollowUps, validateFollowUp, type FollowUpStatus } from "@/lib/adr/pvCapture";
import { Card, Pill } from "./ui";

const blank = () => ({ date: new Date().toISOString().slice(0, 10), status: "" as FollowUpStatus | "", treatmentChange: "", note: "" });

export function FollowUps({ c, readOnly = false }: { c: AdrCase; readOnly?: boolean }) {
  const list = sortFollowUps(c.followUps ?? []);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [f, setF] = useState(blank);

  async function add() {
    const entry = { ...f, status: f.status as FollowUpStatus };
    const errs = validateFollowUp(entry);
    if (errs.length) { toast.error(errs[0]); return; }
    setSaving(true);
    try { await adrStore.addFollowUp(c.id, entry); toast.success("Follow-up added"); setF(blank()); setOpen(false); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Could not add the follow-up."); }
    finally { setSaving(false); }
  }

  return (
    <Card title={`Follow-up (${list.length})`} action={!readOnly && !open && <button type="button" className="btn btn-ghost py-1.5 text-xs" onClick={() => setOpen(true)}>Add follow-up</button>}>
      <p className="mb-2 text-xs text-muted-foreground">Each entry is kept; earlier follow-ups are never overwritten. The case outcome above is not changed automatically.</p>
      {open && !readOnly && (
        <div className="mb-3 space-y-2 rounded-xl border bg-secondary/40 p-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <div><label htmlFor="fu-date" className="label-sm">Follow-up date *</label><input id="fu-date" type="date" className="field" value={f.date} onChange={(e) => setF((p) => ({ ...p, date: e.target.value }))} /></div>
            <div><label htmlFor="fu-status" className="label-sm">Status *</label>
              <select id="fu-status" className="field" value={f.status} onChange={(e) => setF((p) => ({ ...p, status: e.target.value as FollowUpStatus }))}>
                <option value="">Select…</option>{FOLLOWUP_STATUSES.map((s) => <option key={s}>{s}</option>)}
              </select></div>
          </div>
          <div><label htmlFor="fu-tx" className="label-sm">Treatment change (optional)</label><input id="fu-tx" className="field" maxLength={500} value={f.treatmentChange} onChange={(e) => setF((p) => ({ ...p, treatmentChange: e.target.value }))} /></div>
          <div><label htmlFor="fu-note" className="label-sm">Note (optional)</label><textarea id="fu-note" className="field min-h-16" maxLength={1000} value={f.note} onChange={(e) => setF((p) => ({ ...p, note: e.target.value }))} /></div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => { setOpen(false); setF(blank()); }}>Cancel</button>
            <button type="button" className="btn btn-primary" disabled={saving} onClick={add}>{saving ? "Saving…" : "Save follow-up"}</button>
          </div>
        </div>
      )}
      {list.length === 0 ? <p className="text-xs text-muted-foreground">No follow-up recorded yet.</p> : (
        <ul className="space-y-2">
          {list.map((x) => (
            <li key={x.id} className="rounded-lg bg-secondary/50 p-2 text-sm">
              <div className="flex flex-wrap items-center gap-2"><span className="font-semibold">{x.date}</span><Pill tone={x.status === "Worsened" ? "danger" : x.status === "Recovered" || x.status === "Improved" ? "success" : "muted"}>{x.status}</Pill></div>
              {x.treatmentChange && <p className="text-xs"><span className="text-muted-foreground">Treatment change: </span>{x.treatmentChange}</p>}
              {x.note && <p className="whitespace-pre-wrap text-xs">{x.note}</p>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
