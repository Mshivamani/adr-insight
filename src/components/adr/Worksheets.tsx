import { useState } from "react";
import { toast } from "sonner";
import type { AdrCase } from "@/lib/adr/types";
import { adrStore } from "@/lib/adr/store";
import {
  NARANJO_QUESTIONS, SCHUMOCK_A, SCHUMOCK_B, emptyHartwig, emptyNaranjo, emptySchumock, emptyWho,
  hartwigLevel, hartwigSeverity, naranjoCategory, naranjoScore, schumockCategory, whoUmcCategory,
  type HartwigInput, type NaranjoAnswers, type SchumockInput, type WhoUmcInput, type YNU,
} from "@/lib/adr/assessments";
import { Pill, toneFor } from "./ui";
import { cn } from "@/lib/utils";

type Tab = "who" | "naranjo" | "hartwig" | "schumock";
const TABS: { id: Tab; label: string }[] = [
  { id: "who", label: "WHO-UMC" },
  { id: "naranjo", label: "Naranjo" },
  { id: "hartwig", label: "Hartwig–Siegel" },
  { id: "schumock", label: "Schumock–Thornton" },
];

function YnuPicker({ value, onChange }: { value: YNU; onChange: (v: YNU) => void }) {
  return (
    <div className="inline-flex shrink-0 rounded-lg border bg-secondary/50 p-0.5">
      {(["yes", "no", "unknown"] as YNU[]).map((v) => (
        <button key={v} type="button" onClick={() => onChange(v)}
          className={cn("rounded-md px-2.5 py-1 text-xs font-semibold capitalize", value === v ? "bg-card text-primary shadow-sm" : "text-muted-foreground")}>
          {v === "unknown" ? "Don't know" : v}
        </button>
      ))}
    </div>
  );
}

function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex items-start gap-2.5 rounded-lg p-2 text-sm hover:bg-secondary/50">
      <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[var(--primary)]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{children}</span>
    </label>
  );
}

function Result({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl bg-primary-soft p-3">
      <span className="text-xs font-semibold text-muted-foreground">{label}</span>
      <Pill tone={toneFor(value)}>{value}</Pill>
      {detail && <span className="text-xs text-muted-foreground">{detail}</span>}
    </div>
  );
}

export function Worksheets({ c }: { c: AdrCase }) {
  const [tab, setTab] = useState<Tab>("who");
  const [who, setWho] = useState<WhoUmcInput>(c.assessments.who ?? emptyWho());
  const [nar, setNar] = useState<NaranjoAnswers>(c.assessments.naranjo ?? emptyNaranjo());
  const [hs, setHs] = useState<HartwigInput>(c.assessments.hartwig ?? emptyHartwig());
  const [st, setSt] = useState<SchumockInput>(c.assessments.schumock ?? emptySchumock());

  const [confirmed, setConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const persist = async (assessments: AdrCase["assessments"], msg: string) => {
    setSaving(true);
    try {
      await adrStore.upsert({ ...c, assessments, updatedAt: new Date().toISOString() });
      toast.success(msg);
      setConfirmed(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save the assessment.");
    } finally { setSaving(false); }
  };
  const save = (patch: Partial<AdrCase["assessments"]>) => persist({ ...c.assessments, ...patch }, "Assessment saved");
  const clear = (k: Tab) => {
    if (!confirm("Clear this saved assessment?")) return;
    const a = { ...c.assessments };
    delete a[k];
    void persist(a, "Assessment cleared");
  };
  const saved = (k: Tab) => Boolean(c.assessments[k]);

  const score = naranjoScore(nar);
  const level = hartwigLevel(hs);

  return (
    <div>
      <div className="mb-4 flex gap-1 overflow-x-auto rounded-xl bg-secondary/60 p-1">
        {TABS.map((t) => (
          <button key={t.id} onClick={() => { setTab(t.id); setConfirmed(false); }}
            className={cn("flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold", tab === t.id ? "bg-card text-primary shadow-sm" : "text-muted-foreground")}>
            {t.label}{saved(t.id) && <span className="h-1.5 w-1.5 rounded-full bg-success" />}
          </button>
        ))}
      </div>

      {tab === "who" && (
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">WHO-UMC system for standardised case causality assessment. Logic: insufficient info → Unassessable; awaiting data → Conditional; implausible timing → Unlikely; plausible timing + no alternative cause + positive dechallenge → Probable (+ rechallenge or definitive pharmacology → Certain); otherwise Possible.</p>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-sm">Information status</span>
            <select className="field sm:w-64" value={who.infoStatus} onChange={(e) => setWho({ ...who, infoStatus: e.target.value as WhoUmcInput["infoStatus"] })}>
              <option value="sufficient">Sufficient for assessment</option>
              <option value="pending">More data awaited</option>
              <option value="insufficient">Insufficient / contradictory, cannot be supplemented</option>
            </select>
          </div>
          {([
            ["temporalPlausible", "Plausible time relationship between drug intake and event?"],
            ["alternativeExplains", "Could disease or other drugs explain the event?"],
            ["dechallengePositive", "Clinically reasonable response on withdrawal (dechallenge)?"],
            ["rechallengeOrDefinite", "Positive rechallenge, or event pharmacologically/phenomenologically definitive?"],
          ] as const).map(([k, q]) => (
            <div key={k} className="flex flex-col gap-2 border-t pt-3 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-sm">{q}</span>
              <YnuPicker value={who[k]} onChange={(v) => setWho({ ...who, [k]: v })} />
            </div>
          ))}
          <Result label="WHO-UMC category" value={whoUmcCategory(who)} />
        </div>
      )}

      {tab === "naranjo" && (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">Naranjo ADR Probability Scale. Total ≥9 Definite · 5–8 Probable · 1–4 Possible · ≤0 Doubtful.</p>
          {NARANJO_QUESTIONS.map((item, i) => (
            <div key={i} className="flex flex-col gap-2 border-t pt-2 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-sm"><span className="font-semibold text-primary">{i + 1}.</span> {item.q} <span className="text-[11px] text-muted-foreground">(Y {item.yes >= 0 ? "+" : ""}{item.yes} / N {item.no >= 0 ? "+" : ""}{item.no} / ? 0)</span></span>
              <YnuPicker value={nar[i] ?? "unknown"} onChange={(v) => setNar(nar.map((x, j) => (j === i ? v : x)))} />
            </div>
          ))}
          <Result label="Naranjo" value={naranjoCategory(score)} detail={`Total score ${score}`} />
        </div>
      )}

      {tab === "hartwig" && (
        <div className="space-y-1">
          <p className="mb-2 text-xs text-muted-foreground">Modified Hartwig & Siegel severity. The highest level that applies is used. Levels 1–2 Mild · 3–4 Moderate · 5–7 Severe.</p>
          <Check checked={hs.treatmentChanged} onChange={(v) => setHs({ ...hs, treatmentChanged: v })}>Suspected drug held, discontinued or otherwise changed (Level 2)</Check>
          <Check checked={hs.antidoteOrTreatment} onChange={(v) => setHs({ ...hs, antidoteOrTreatment: v })}>Antidote or other treatment required (Level 3)</Check>
          <Check checked={hs.prolongedStayOrAdmission} onChange={(v) => setHs({ ...hs, prolongedStayOrAdmission: v })}>Hospital stay increased ≥1 day, or ADR was the reason for admission (Level 4)</Check>
          <Check checked={hs.intensiveCare} onChange={(v) => setHs({ ...hs, intensiveCare: v })}>Required intensive medical care (Level 5)</Check>
          <Check checked={hs.permanentHarm} onChange={(v) => setHs({ ...hs, permanentHarm: v })}>Caused permanent harm to the patient (Level 6)</Check>
          <Check checked={hs.death} onChange={(v) => setHs({ ...hs, death: v })}>Directly or indirectly led to death (Level 7)</Check>
          <Result label="Severity" value={hartwigSeverity(level)} detail={`Level ${level}${level === 1 ? " — no change in treatment" : ""}`} />
        </div>
      )}

      {tab === "schumock" && (
        <div className="space-y-1">
          <p className="mb-2 text-xs text-muted-foreground">Modified Schumock & Thornton. Any “yes” in Section A → Definitely preventable; otherwise any “yes” in Section B → Probably preventable; else Not preventable. Confirm the item wording matches your approved study protocol.</p>
          <p className="text-xs font-bold text-primary">Section A — definitely preventable</p>
          {SCHUMOCK_A.map((q, i) => <Check key={q} checked={st.a[i] ?? false} onChange={(v) => setSt({ ...st, a: st.a.map((x, j) => (j === i ? v : x)) })}>{q}</Check>)}
          <p className="pt-2 text-xs font-bold text-primary">Section B — probably preventable</p>
          {SCHUMOCK_B.map((q, i) => <Check key={q} checked={st.b[i] ?? false} onChange={(v) => setSt({ ...st, b: st.b.map((x, j) => (j === i ? v : x)) })}>{q}</Check>)}
          <Result label="Preventability" value={schumockCategory(st)} />
        </div>
      )}

      <label className="mt-4 flex items-start gap-2 rounded-xl border border-warning/40 bg-warning-soft p-3 text-xs">
        <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[var(--primary)]" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
        <span>I have answered each item from the recorded clinical information (choosing “Don't know” / leaving unchecked where information is missing) and I confirm this result as the assessing pharmacist/investigator.</span>
      </label>
      <div className="mt-3 flex flex-wrap justify-end gap-2">
        {saved(tab) && <button className="btn btn-danger" disabled={saving} onClick={() => clear(tab)}>Clear saved</button>}
        <button className="btn btn-primary" disabled={!confirmed || saving} onClick={() => save(tab === "who" ? { who } : tab === "naranjo" ? { naranjo: nar } : tab === "hartwig" ? { hartwig: hs } : { schumock: st })}>
          {saving ? "Saving…" : `Confirm & save ${TABS.find((t) => t.id === tab)?.label}`}
        </button>
      </div>
      <p className="mt-3 text-[11px] text-muted-foreground">Scores support, and do not replace, judgement by a qualified clinician/pharmacist.</p>
    </div>
  );
}
