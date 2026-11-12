import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Plus, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AGE_GROUPS, DRUG_ACTIONS, OUTCOMES, ROUTES, SETTINGS, SOC, type AdrCase, type SuspectedDrug } from "@/lib/adr/types";
import { adrStore, newPatientCode, nextCaseNumber, uid, useAdr } from "@/lib/adr/store";
import { Card, PrivacyNote } from "./ui";
import { IDENTIFIER_PATTERNS } from "@/lib/adr/pvCapture";

const today = () => new Date().toISOString().slice(0, 10);
const emptyDrug = (): SuspectedDrug => ({ id: uid(), name: "", dose: "", route: "Oral", frequency: "", indication: "", startDate: "", stopDate: "", action: "Unknown" });


export function CaseForm({ initial }: { initial?: AdrCase }) {
  const { cases, workspace } = useAdr();
  const navigate = useNavigate();
  const [c, setC] = useState<AdrCase>(
    () =>
      initial ?? {
        id: uid(),
        caseNumber: workspace === "demo" ? `DEMO-${String(cases.length + 1).padStart(4, "0")}` : nextCaseNumber(cases),
        patientCode: (workspace === "demo" ? "DEMO-" : "") + newPatientCode(),
        ageGroup: "Not recorded",
        sex: "Not recorded",
        setting: "Inpatient",
        department: "",
        reportDate: today(),
        onsetDate: "",
        reaction: "",
        soc: "General / other",
        serious: false,
        outcome: "Unknown",
        drugs: [emptyDrug()],
        notes: "",
        concomitant: [],
        history: "",
        management: "",
        labFindings: "",
        assessments: {},
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
  );
  const set = <K extends keyof AdrCase>(k: K, v: AdrCase[K]) => setC((p) => ({ ...p, [k]: v }));
  const setCon = (id: string, patch: Partial<SuspectedDrug>) => set("concomitant", (c.concomitant ?? []).map((d) => (d.id === id ? { ...d, ...patch } : d)));
  const setDrug = (id: string, patch: Partial<SuspectedDrug>) => set("drugs", c.drugs.map((d) => (d.id === id ? { ...d, ...patch } : d)));

  const [saving, setSaving] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    const drugs = c.drugs.filter((d) => d.name.trim());
    if (!c.reaction.trim()) {
      toast.error("Describe the adverse reaction.");
      return;
    }
    if (!drugs.length) {
      toast.error("Add at least one suspected drug.");
      return;
    }
    if (c.onsetDate && c.onsetDate > today()) {
      toast.error("Onset date cannot be in the future.");
      return;
    }
    const textBlob = [c.reaction, c.notes, c.department, c.history ?? "", c.management ?? "", c.labFindings ?? ""].join(" ");
    if (IDENTIFIER_PATTERNS.some((r) => r.test(textBlob))) {
      toast.error("Free text looks like it may contain an identifier (long number, email, phone or title + name). Please remove it.");
      return;
    }
    const concomitant = (c.concomitant ?? []).filter((d) => d.name.trim());
    setSaving(true);
    try {
      await adrStore.upsert({ ...c, drugs, concomitant, updatedAt: new Date().toISOString() });
      toast.success(initial ? "Case updated" : "Case registered");
      void navigate({ to: "/cases/$id", params: { id: c.id } });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save the case.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <PrivacyNote />
      <Card title="Case & anonymized patient">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div><label className="label-sm">Case number</label><input className="field bg-muted" value={c.caseNumber} readOnly /></div>
          <div>
            <label className="label-sm">Patient code (random)</label>
            <div className="flex gap-2">
              <input className="field bg-muted font-mono" value={c.patientCode} readOnly />
              {!initial && (
                <button type="button" title="Regenerate" className="btn btn-ghost px-2" onClick={() => set("patientCode", (workspace === "demo" ? "DEMO-" : "") + newPatientCode())}>
                  <RefreshCw className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
          <div><label className="label-sm">Age group</label>
            <select className="field" value={c.ageGroup} onChange={(e) => set("ageGroup", e.target.value as AdrCase["ageGroup"])}>{AGE_GROUPS.map((a) => <option key={a}>{a}</option>)}</select></div>
          <div><label className="label-sm">Sex</label>
            <select className="field" value={c.sex} onChange={(e) => set("sex", e.target.value as AdrCase["sex"])}>{["Female", "Male", "Other", "Not recorded"].map((a) => <option key={a}>{a}</option>)}</select></div>
          <div><label className="label-sm">Setting</label>
            <select className="field" value={c.setting} onChange={(e) => set("setting", e.target.value)}>{SETTINGS.map((a) => <option key={a}>{a}</option>)}</select></div>
          <div><label className="label-sm">Department / ward</label><input className="field" value={c.department} onChange={(e) => set("department", e.target.value)} placeholder="e.g. Internal Medicine" maxLength={60} /></div>
          <div><label className="label-sm">Report date</label><input type="date" className="field" value={c.reportDate} max={today()} onChange={(e) => set("reportDate", e.target.value)} required /></div>
          <div><label className="label-sm">Reaction onset date</label><input type="date" className="field" value={c.onsetDate} max={today()} onChange={(e) => set("onsetDate", e.target.value)} /></div>
        </div>
      </Card>

      <Card title="Adverse reaction">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2"><label className="label-sm">Reaction description *</label>
            <textarea className="field min-h-20" value={c.reaction} onChange={(e) => set("reaction", e.target.value)} maxLength={500} placeholder="Clinical description, e.g. generalized maculopapular rash" /></div>
          <div><label className="label-sm">System organ class</label>
            <select className="field" value={c.soc} onChange={(e) => set("soc", e.target.value)}>{SOC.map((a) => <option key={a}>{a}</option>)}</select></div>
          <div><label className="label-sm">Outcome</label>
            <select className="field" value={c.outcome} onChange={(e) => set("outcome", e.target.value as AdrCase["outcome"])}>{OUTCOMES.map((a) => <option key={a}>{a}</option>)}</select></div>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" checked={c.serious} onChange={(e) => set("serious", e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />
            Initial serious flag (death, life-threatening, hospitalisation/prolongation, disability, congenital anomaly, or medically important) — the formal criteria are recorded in the Seriousness review on the case page
          </label>
        </div>
      </Card>

      <Card title={`Suspected drugs (${c.drugs.length})`} action={<button type="button" className="btn btn-ghost py-1.5 text-xs" onClick={() => set("drugs", [...c.drugs, emptyDrug()])}><Plus className="h-3.5 w-3.5" /> Add drug</button>}>
        <div className="space-y-3">
          {c.drugs.map((d, i) => (
            <div key={d.id} className="rounded-xl border bg-secondary/40 p-3">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-bold text-primary">Drug {i + 1}</p>
                {c.drugs.length > 1 && <button type="button" aria-label="Remove drug" className="text-destructive" onClick={() => set("drugs", c.drugs.filter((x) => x.id !== d.id))}><Trash2 className="h-4 w-4" /></button>}
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <div><label className="label-sm">Generic name *</label><input className="field" value={d.name} onChange={(e) => setDrug(d.id, { name: e.target.value })} maxLength={80} /></div>
                <div><label className="label-sm">Dose</label><input className="field" value={d.dose} onChange={(e) => setDrug(d.id, { dose: e.target.value })} placeholder="500 mg" maxLength={40} /></div>
                <div><label className="label-sm">Route</label><select className="field" value={d.route} onChange={(e) => setDrug(d.id, { route: e.target.value })}>{ROUTES.map((r) => <option key={r}>{r}</option>)}</select></div>
                <div><label className="label-sm">Frequency</label><input className="field" value={d.frequency} onChange={(e) => setDrug(d.id, { frequency: e.target.value })} placeholder="BID" maxLength={40} /></div>
                <div><label className="label-sm">Indication</label><input className="field" value={d.indication} onChange={(e) => setDrug(d.id, { indication: e.target.value })} maxLength={80} /></div>
                <div><label className="label-sm">Start date</label><input type="date" className="field" value={d.startDate} onChange={(e) => setDrug(d.id, { startDate: e.target.value })} /></div>
                <div><label className="label-sm">Stop date</label><input type="date" className="field" value={d.stopDate} onChange={(e) => setDrug(d.id, { stopDate: e.target.value })} /></div>
                <div><label className="label-sm">Action taken</label><select className="field" value={d.action} onChange={(e) => setDrug(d.id, { action: e.target.value as SuspectedDrug["action"] })}>{DRUG_ACTIONS.map((r) => <option key={r}>{r}</option>)}</select></div>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card title={`Concomitant medications (${(c.concomitant ?? []).length})`} action={<button type="button" className="btn btn-ghost py-1.5 text-xs" onClick={() => set("concomitant", [...(c.concomitant ?? []), emptyDrug()])}><Plus className="h-3.5 w-3.5" /> Add medication</button>}>
        {(c.concomitant ?? []).length === 0 ? <p className="text-xs text-muted-foreground">None recorded. Add other drugs the patient was taking that are not suspected.</p> : (
          <div className="space-y-2">
            {(c.concomitant ?? []).map((d) => (
              <div key={d.id} className="grid items-end gap-2 rounded-xl border bg-secondary/40 p-3 sm:grid-cols-2 lg:grid-cols-4">
                <div><label className="label-sm">Generic name</label><input className="field" value={d.name} onChange={(e) => setCon(d.id, { name: e.target.value })} maxLength={80} /></div>
                <div><label className="label-sm">Dose</label><input className="field" value={d.dose} onChange={(e) => setCon(d.id, { dose: e.target.value })} maxLength={40} /></div>
                <div><label className="label-sm">Route</label><select className="field" value={d.route} onChange={(e) => setCon(d.id, { route: e.target.value })}>{ROUTES.map((r) => <option key={r}>{r}</option>)}</select></div>
                <div><label className="label-sm">Frequency</label><input className="field" value={d.frequency} onChange={(e) => setCon(d.id, { frequency: e.target.value })} maxLength={40} /></div>
                <div><label className="label-sm">Brand name (if recorded)</label><input className="field" value={d.brandName ?? ""} onChange={(e) => setCon(d.id, { brandName: e.target.value })} maxLength={80} /></div>
                <div><label className="label-sm">Indication (if documented)</label><input className="field" value={d.indication} onChange={(e) => setCon(d.id, { indication: e.target.value })} maxLength={80} /></div>
                <div><label className="label-sm">Start date</label><input type="date" className="field" value={d.startDate} onChange={(e) => setCon(d.id, { startDate: e.target.value })} /></div>
                <div><label className="label-sm">Stop date</label><input type="date" className="field" value={d.stopDate} onChange={(e) => setCon(d.id, { stopDate: e.target.value })} /></div>
                <button type="button" aria-label="Remove medication" className="mb-2 justify-self-start text-destructive" onClick={() => set("concomitant", (c.concomitant ?? []).filter((x) => x.id !== d.id))}><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card title="Clinical details (no identifiers)">
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="label-sm">Relevant history / comorbidities</label>
            <textarea className="field min-h-20" value={c.history ?? ""} onChange={(e) => set("history", e.target.value)} maxLength={800} placeholder="e.g. Type 2 diabetes, CKD stage 3, known penicillin allergy" /></div>
          <div><label className="label-sm">Relevant laboratory findings</label>
            <textarea className="field min-h-20" value={c.labFindings ?? ""} onChange={(e) => set("labFindings", e.target.value)} maxLength={800} placeholder="e.g. Serum creatinine 2.1 mg/dL (baseline 1.0); eosinophils 9%" /></div>
          <div><label className="label-sm">Management of the reaction</label>
            <textarea className="field min-h-20" value={c.management ?? ""} onChange={(e) => set("management", e.target.value)} maxLength={800} placeholder="e.g. Drug withdrawn, oral antihistamine given, IV fluids" /></div>
          <div><label className="label-sm">Other notes</label>
            <textarea className="field min-h-20" value={c.notes} onChange={(e) => set("notes", e.target.value)} maxLength={1000} placeholder="Anything else relevant to the assessment" /></div>
        </div>
      </Card>

      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-ghost" onClick={() => history.back()}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Saving…" : initial ? "Save changes" : "Register case"}</button>
      </div>
    </form>
  );
}
