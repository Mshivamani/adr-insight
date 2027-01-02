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
import { Button } from "@/components/ui/button";
import { assessmentState, HARTWIG_KEYS, requiredItems, type Scale } from "@/lib/adr/completion";
import { type CriterionAnswer } from "@/lib/adr/assessments";

type Tab = "who" | "naranjo" | "hartwig" | "schumock";
const TABS: { id: Tab; label: string }[] = [
  { id: "who", label: "WHO-UMC" },
  { id: "naranjo", label: "Naranjo" },
  { id: "hartwig", label: "Hartwig–Siegel" },
  { id: "schumock", label: "Schumock–Thornton" },
];

function YnuPicker({ value, onChange, label, disabled = false }: { value: CriterionAnswer; onChange: (v: YNU) => void; label: string; disabled?: boolean }) {
  const selected = value === true ? "yes" : value === false ? "no" : value;
  return (
    <div role="group" aria-label={label} className="inline-flex shrink-0 rounded-lg border bg-secondary/50 p-0.5">
      {(["yes", "no", "unknown"] as YNU[]).map((v) => (
        <Button key={v} type="button" variant="ghost" size="sm" aria-pressed={selected === v} disabled={disabled} onClick={() => onChange(v)}
          className={cn("px-2.5 text-xs font-semibold capitalize", selected === v ? "bg-card text-primary shadow-sm" : "text-muted-foreground")}>
          {v === "unknown" ? "Unknown" : v}
        </Button>
      ))}
    </div>
  );
}

function Criterion({ value, onChange, children, disabled = false }: { value: CriterionAnswer; onChange: (v: YNU) => void; children: string; disabled?: boolean }) {
  return (
    <div className="flex flex-col gap-2 border-t py-2 sm:flex-row sm:items-center sm:justify-between">
      <span className="text-sm">{children}</span>
      <YnuPicker label={children} value={value} onChange={onChange} disabled={disabled} />
    </div>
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

export function Worksheets({ c, readOnly = false }: { c: AdrCase; readOnly?: boolean }) {
  const [tab, setTab] = useState<Tab>("who");
  const [who, setWho] = useState<WhoUmcInput>(c.assessments.who ?? emptyWho());
  const [nar, setNar] = useState<NaranjoAnswers>(c.assessments.naranjo ?? emptyNaranjo());
  const [hs, setHs] = useState<HartwigInput>(c.assessments.hartwig ?? emptyHartwig());
  const [st, setSt] = useState<SchumockInput>(c.assessments.schumock ?? emptySchumock());
  const [reviews, setReviews] = useState(c.assessments.review ?? {});
  const mark = (key: string) => {
    setConfirmed(false);
    setReviews((old) => ({ ...old, [tab]: { version: 2, reviewed: [...new Set([...(old[tab]?.reviewed ?? []), key])], confirmed: false } }));
  };
  const reviewedValue = (key: string, value: CriterionAnswer) => reviews[tab]?.reviewed.includes(key) ? value : null;
  const current = (confirmReview: boolean): AdrCase["assessments"] => ({
    ...c.assessments, who, naranjo: nar, hartwig: hs, schumock: st,
    review: { ...reviews, [tab]: { version: 2, reviewed: reviews[tab]?.reviewed ?? [], confirmed: confirmReview } },
  });

  const [confirmed, setConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const persist = async (assessments: AdrCase["assessments"], msg: string) => {
    if (readOnly) return;
    if (saving) return;
    setSaving(true);
    try {
      await adrStore.upsert({ ...c, assessments, updatedAt: new Date().toISOString() });
      toast.success(msg);
      setConfirmed(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save the assessment.");
    } finally { setSaving(false); }
  };
  const save = (complete: boolean) => {
    if (readOnly) return;
    const draft = current(complete);
    if (complete && assessmentState(draft, tab) !== "Completed") return;
    // Only the active worksheet is changed; unopened worksheets stay absent.
    const assessments = { ...c.assessments, [tab]: draft[tab], review: { ...c.assessments.review, [tab]: draft.review?.[tab] } };
    void persist(assessments, complete ? "Completed assessment saved" : "Assessment draft saved");
  };
  const clear = (k: Tab) => {
    if (readOnly) return;
    if (!confirm("Clear this saved assessment?")) return;
    const a = { ...c.assessments };
    delete a[k];
    if (a.review) { a.review = { ...a.review }; delete a.review[k]; }
    void persist(a, "Assessment cleared");
  };
  const saved = (k: Scale) => Boolean(c.assessments[k]);
  const completion = assessmentState(current(true), tab);
  const touched = (reviews[tab]?.reviewed.length ?? 0) > 0;
  const displayState = !saved(tab) && !touched ? "Not assessed" : eligibleState();
  function eligibleState() { return completion === "Completed" && !confirmed && !reviews[tab]?.confirmed ? "Incomplete" : completion; }
  const eligible = completion === "Completed";

  const score = naranjoScore(nar);
  const level = hartwigLevel(hs);

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-1 rounded-lg bg-secondary/60 p-1">
        {TABS.map((t) => (
          <Button variant="ghost" size="sm" key={t.id} disabled={saving} onClick={() => { setTab(t.id); setConfirmed(false); }}
            className={cn("flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold", tab === t.id ? "bg-card text-primary shadow-sm" : "text-muted-foreground")}>
            {t.label}{assessmentState(c.assessments, t.id) === "Completed" && <span className="h-1.5 w-1.5 rounded-full bg-success" />}
          </Button>
        ))}
      </div>
      {readOnly && <p className="mb-3 rounded-lg bg-warning-soft px-3 py-2 text-xs font-medium text-warning">Fictional Demo Mode is read-only. Assessment worksheets are shown for learning only.</p>}

      {tab === "who" && (
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">WHO-UMC system for standardised case causality assessment. Logic: insufficient info → Unassessable; awaiting data → Conditional; implausible timing → Unlikely; plausible timing + no alternative cause + positive dechallenge → Probable (+ rechallenge or definitive pharmacology → Certain); otherwise Possible.</p>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-sm">Information status</span>
            <select aria-label="Information status" className="field sm:w-64" disabled={readOnly} value={reviews.who?.reviewed.includes("infoStatus") ? who.infoStatus ?? "" : ""} onChange={(e) => { mark("infoStatus"); setWho({ ...who, infoStatus: e.target.value === "" ? null : e.target.value as WhoUmcInput["infoStatus"] }); }}>
              <option value="">Not reviewed</option>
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
              <YnuPicker label={q} value={reviewedValue(k, who[k])} disabled={readOnly} onChange={(v) => { mark(k); setWho({ ...who, [k]: v }); }} />
            </div>
          ))}
          <Result label="WHO-UMC category" value={eligible || completion === "Pending" || completion === "Unassessable" ? whoUmcCategory(who) : displayState} />
        </div>
      )}

      {tab === "naranjo" && (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">Naranjo ADR Probability Scale. Total ≥9 Definite · 5–8 Probable · 1–4 Possible · ≤0 Doubtful.</p>
          {NARANJO_QUESTIONS.map((item, i) => (
            <div key={i} className="flex flex-col gap-2 border-t pt-2 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-sm"><span className="font-semibold text-primary">{i + 1}.</span> {item.q} <span className="text-[11px] text-muted-foreground">(Y {item.yes >= 0 ? "+" : ""}{item.yes} / N {item.no >= 0 ? "+" : ""}{item.no} / ? 0)</span></span>
              <YnuPicker label={`Naranjo question ${i + 1}`} value={reviewedValue(String(i), nar[i] ?? null)} disabled={readOnly} onChange={(v) => { mark(String(i)); setNar(Array.from({ length: 10 }, (_, j) => j === i ? v : nar[j] ?? null)); }} />
            </div>
          ))}
          <Result label="Naranjo" value={eligible ? naranjoCategory(score) : displayState} detail={eligible ? `Total score ${score}` : "A final category requires reviewed answers beyond all Unknown."} />
        </div>
      )}

      {tab === "hartwig" && (
        <div className="space-y-1">
          <p className="mb-2 text-xs text-muted-foreground">Modified Hartwig & Siegel severity. The highest level that applies is used. Levels 1–2 Mild · 3–4 Moderate · 5–7 Severe.</p>
          {HARTWIG_KEYS.map((k, i) => <Criterion key={k} value={reviewedValue(k, hs[k])} disabled={readOnly} onChange={(v) => { mark(k); setHs({ ...hs, [k]: v }); }}>{[
            "Suspected drug held, discontinued or otherwise changed (Level 2)",
            "Antidote or other treatment required (Level 3)",
            "Hospital stay increased ≥1 day, or ADR was the reason for admission (Level 4)",
            "Required intensive medical care (Level 5)",
            "Caused permanent harm to the patient (Level 6)",
            "Directly or indirectly led to death (Level 7)",
          ][i] ?? k}</Criterion>)}
          <Result label="Severity" value={eligible ? hartwigSeverity(level) : displayState} detail={eligible ? `Level ${level}` : "Unknown findings cannot establish a final severity level."} />
        </div>
      )}

      {tab === "schumock" && (
        <div className="space-y-1">
          <p className="mb-2 text-xs text-muted-foreground">Modified Schumock & Thornton. Any “yes” in Section A → Definitely preventable; otherwise any “yes” in Section B → Probably preventable; else Not preventable. Confirm the item wording matches your approved study protocol.</p>
          <p className="text-xs font-bold text-primary">Section A — definitely preventable</p>
          {SCHUMOCK_A.map((q, i) => <Criterion key={q} value={reviewedValue(`a${i}`, st.a[i] ?? null)} disabled={readOnly} onChange={(v) => { mark(`a${i}`); setSt({ ...st, a: Array.from({ length: 4 }, (_, j) => j === i ? v : st.a[j] ?? null) }); }}>{q}</Criterion>)}
          <p className="pt-2 text-xs font-bold text-primary">Section B — probably preventable</p>
          {SCHUMOCK_B.map((q, i) => <Criterion key={q} value={reviewedValue(`b${i}`, st.b[i] ?? null)} disabled={readOnly} onChange={(v) => { mark(`b${i}`); setSt({ ...st, b: Array.from({ length: 4 }, (_, j) => j === i ? v : st.b[j] ?? null) }); }}>{q}</Criterion>)}
          <Result label="Preventability" value={eligible ? schumockCategory(st) : displayState} />
        </div>
      )}

      <label className="mt-4 flex items-start gap-2 rounded-xl border border-warning/40 bg-warning-soft p-3 text-xs">
        <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[var(--primary)]" checked={confirmed} disabled={readOnly} onChange={(e) => setConfirmed(e.target.checked)} />
        <span>I have reviewed every required item from the recorded clinical information and confirm this assessment as the assessing pharmacist/investigator.</span>
      </label>
      <div className="mt-3 flex flex-wrap justify-end gap-2">
        {saved(tab) && <Button variant="destructive" disabled={readOnly || saving} onClick={() => clear(tab)}>Clear saved</Button>}
        <Button variant="outline" disabled={readOnly || saving || !touched} onClick={() => save(false)}>Save draft</Button>
        <Button disabled={readOnly || !confirmed || saving || !eligible} onClick={() => save(true)}>
          {saving ? "Saving…" : `Confirm & save ${TABS.find((t) => t.id === tab)?.label}`}
        </Button>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{displayState} · {reviews[tab]?.reviewed.length ?? 0}/{requiredItems(tab).length} items reviewed{saved(tab) && !c.assessments.review?.[tab] ? " · Legacy answers retained; re-review required." : ""}</p>
      <p className="mt-3 text-[11px] text-muted-foreground">Scores support, and do not replace, judgement by a qualified clinician/pharmacist.</p>
    </div>
  );
}
