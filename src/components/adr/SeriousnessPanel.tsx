import { useState } from "react";
import { toast } from "sonner";
import { adrStore, useAdr } from "@/lib/adr/store";
import type { AdrCase } from "@/lib/adr/types";
import { SERIOUS_CRITERIA, seriousnessState, validateSeriousness, type SeriousCriterion, type SeriousnessReview } from "@/lib/adr/pvCapture";
import { Card, Pill } from "./ui";

const today = () => new Date().toISOString().slice(0, 10);
const toneOf = (s: string) => (s === "Serious" ? "danger" : s === "Not serious" ? "success" : s === "Needs criteria review" ? "warning" : "muted");

export function SeriousnessPanel({ c, readOnly = false }: { c: AdrCase; readOnly?: boolean }) {
  const { user } = useAdr();
  const st = seriousnessState(c.seriousness, c.serious);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [f, setF] = useState<SeriousnessReview>(() => c.seriousness ?? { criteria: [], notSerious: false, evidence: "", reviewer: user?.displayName ?? "", reviewDate: today() });
  const toggle = (k: SeriousCriterion) => setF((p) => ({ ...p, notSerious: false, criteria: p.criteria.includes(k) ? p.criteria.filter((x) => x !== k) : [...p.criteria, k] }));

  async function save() {
    const errs = validateSeriousness(f);
    if (errs.length) { toast.error(errs[0]); return; }
    setSaving(true);
    try { await adrStore.saveSeriousness(c.id, { ...f, criteria: SERIOUS_CRITERIA.map((x) => x.key).filter((k) => f.criteria.includes(k)) }); toast.success("Seriousness review saved"); setEditing(false); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Could not save the seriousness review."); }
    finally { setSaving(false); }
  }

  return (
    <Card title="Seriousness review" action={!readOnly && !editing && <button type="button" className="btn btn-ghost py-1.5 text-xs" onClick={() => setEditing(true)}>{c.seriousness ? "Revise" : "Review"}</button>}>
      <p className="mb-2 text-xs text-muted-foreground">Regulatory seriousness criteria. Separate from Hartwig–Siegel severity and never filled in automatically.</p>
      <div className="mb-2"><Pill tone={toneOf(st)}>{st}</Pill></div>
      {st === "Needs criteria review" && <p className="mb-2 text-xs">This case has the initial “serious” flag but no criteria have been reviewed yet.</p>}
      {!editing && c.seriousness && (
        <div className="space-y-1 text-sm">
          {c.seriousness.criteria.length > 0 && <ul className="list-disc pl-5">{c.seriousness.criteria.map((k) => <li key={k}>{SERIOUS_CRITERIA.find((x) => x.key === k)?.label}</li>)}</ul>}
          {c.seriousness.evidence && <p className="whitespace-pre-wrap text-xs"><span className="text-muted-foreground">Evidence: </span>{c.seriousness.evidence}</p>}
          <p className="text-xs text-muted-foreground">Reviewed by {c.seriousness.reviewer || "—"} on {c.seriousness.reviewDate || "—"}</p>
        </div>
      )}
      {editing && !readOnly && (
        <div className="space-y-2">
          {SERIOUS_CRITERIA.map((x) => (
            <label key={x.key} className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-[var(--primary)]" checked={f.criteria.includes(x.key)} onChange={() => toggle(x.key)} />{x.label}</label>
          ))}
          <label className="flex items-center gap-2 border-t pt-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-[var(--primary)]" checked={f.notSerious} onChange={(e) => setF((p) => ({ ...p, notSerious: e.target.checked, criteria: e.target.checked ? [] : p.criteria }))} />Reviewed: not serious</label>
          <div><label htmlFor="ser-evidence" className="label-sm">Evidence / notes</label><textarea id="ser-evidence" className="field min-h-16" maxLength={1000} value={f.evidence} onChange={(e) => setF((p) => ({ ...p, evidence: e.target.value }))} /></div>
          <div className="grid gap-2 sm:grid-cols-2">
            <div><label htmlFor="ser-reviewer" className="label-sm">Reviewer</label><input id="ser-reviewer" className="field" maxLength={80} value={f.reviewer} onChange={(e) => setF((p) => ({ ...p, reviewer: e.target.value }))} /></div>
            <div><label htmlFor="ser-date" className="label-sm">Review date</label><input id="ser-date" type="date" className="field" value={f.reviewDate} onChange={(e) => setF((p) => ({ ...p, reviewDate: e.target.value }))} /></div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => { setEditing(false); setF(c.seriousness ?? { criteria: [], notSerious: false, evidence: "", reviewer: user?.displayName ?? "", reviewDate: today() }); }}>Cancel</button>
            <button type="button" className="btn btn-primary" disabled={saving} onClick={save}>{saving ? "Saving…" : "Save review"}</button>
          </div>
        </div>
      )}
    </Card>
  );
}
