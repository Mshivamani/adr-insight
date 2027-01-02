import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, FileDown, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { adrStore, useAdr } from "@/lib/adr/store";
import { derive } from "@/lib/adr/derive";
import { assessmentState } from "@/lib/adr/completion";
import { exportPdf } from "@/lib/adr/export";
import { Card, Empty, Pill, toneFor } from "@/components/adr/ui";
import { Worksheets } from "@/components/adr/Worksheets";
import { useExport } from "@/lib/adr/useExport";
import { AiAssistant } from "@/components/adr/AiAssistant";
import { useState } from "react";
import { SeriousnessPanel } from "@/components/adr/SeriousnessPanel";
import { FollowUps } from "@/components/adr/FollowUps";
import { seriousnessState } from "@/lib/adr/pvCapture";

export const Route = createFileRoute("/cases/$id")({
  head: () => ({
    meta: [
      { title: "ADR case — ADR Insight" },
      { name: "description", content: "ADR case details and causality, severity and preventability worksheets." },
      { property: "og:title", content: "ADR case — ADR Insight" },
      { property: "og:description", content: "ADR case details and assessment worksheets." },
    ],
  }),
  component: CaseDetail,
});

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return <div className="flex justify-between gap-3 border-b py-1.5 text-sm last:border-0"><span className="text-muted-foreground">{k}</span><span className="text-right font-medium">{v || "—"}</span></div>;
}

function CaseDetail() {
  const { id } = Route.useParams();
  const { cases, ready, workspace } = useAdr();
  const navigate = useNavigate();
  const { busy, run } = useExport();
  const [deleting, setDeleting] = useState(false);
  if (!ready) return <Empty>Loading case…</Empty>;
  const c = cases.find((x) => x.id === id);
  if (!c) return <Empty>Case not found in the current workspace. <Link to="/cases" className="text-primary">Back to cases</Link></Empty>;
  const d = derive(c);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link to="/cases" className="mb-1 inline-flex items-center gap-1 text-xs font-semibold text-primary"><ArrowLeft className="h-3.5 w-3.5" /> Cases</Link>
          <h1 className="text-xl font-bold sm:text-2xl">{c.caseNumber}</h1>
          <p className="text-sm text-muted-foreground">{c.reaction}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-ghost" disabled={!!busy} onClick={() => run("pdf", () => exportPdf([c], { title: `ADR Case Report — ${c.caseNumber}`, demo: workspace === "demo", period: c.reportDate, prefix: workspace === "demo" ? "adr-insight-DEMO" : "adr-insight" }))}><FileDown className="h-4 w-4" /> {busy ? "Generating…" : "PDF"}</button>
          {workspace !== "demo" && <Link to="/cases/$id/edit" params={{ id: c.id }} className="btn btn-ghost"><Pencil className="h-4 w-4" /> Edit</Link>}
          {workspace !== "demo" && <button className="btn btn-danger" disabled={deleting} onClick={async () => {
            if (!confirm(`Delete ${c.caseNumber}? This cannot be undone.`)) return;
            setDeleting(true);
            try { await adrStore.remove(c.id); toast.success("Case deleted"); void navigate({ to: "/cases" }); }
            catch (e) { toast.error(e instanceof Error ? e.message : "Could not delete the case."); setDeleting(false); }
          }}><Trash2 className="h-4 w-4" /> {deleting ? "Deleting…" : "Delete"}</button>}
        </div>
      </div>
      {workspace === "demo" && <p className="rounded-lg bg-warning-soft px-3 py-2 text-xs font-medium text-warning">Fictional Demo Mode · Read-only. Case changes are available in Saved records after sign-in and approval.</p>}

      <div className="flex flex-wrap gap-1.5">
        {(() => { const s = seriousnessState(c.seriousness, c.serious); return <Pill tone={s === "Serious" ? "danger" : s === "Needs criteria review" ? "warning" : s === "Not serious" ? "success" : "muted"}>Seriousness: {s}</Pill>; })()}
        <Pill tone={toneFor(d.who)}>WHO-UMC: {d.who ?? assessmentState(c.assessments, "who")}</Pill>
        <Pill tone={toneFor(d.naranjo)}>Naranjo: {d.naranjo ? `${d.naranjo} (${d.naranjoScore})` : assessmentState(c.assessments, "naranjo")}</Pill>
        <Pill tone={toneFor(d.severity)}>Severity: {d.severity ? `${d.severity} (L${d.hartwigLevel})` : assessmentState(c.assessments, "hartwig")}</Pill>
        <Pill tone={toneFor(d.preventability)}>Preventability: {d.preventability ?? assessmentState(c.assessments, "schumock")}</Pill>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4">
          <Card title="Patient (anonymized)">
            <Row k="Patient code" v={<span className="font-mono">{c.patientCode}</span>} />
            <Row k="Age group" v={c.ageGroup} /><Row k="Sex" v={c.sex} />
            <Row k="Setting" v={c.setting} /><Row k="Department" v={c.department} />
          </Card>
          <Card title="Reaction">
            <Row k="System organ class" v={c.soc} /><Row k="Onset" v={c.onsetDate} />
            <Row k="Reported" v={c.reportDate} /><Row k="Outcome" v={c.outcome} />
          </Card>
          <Card title="Clinical details">
            {[["History", c.history], ["Lab findings", c.labFindings], ["Management", c.management], ["Notes", c.notes]].map(([k, v]) => (
              <div key={k} className="border-b py-1.5 text-sm last:border-0"><p className="text-xs text-muted-foreground">{k}</p><p className="whitespace-pre-wrap">{v || "Not recorded"}</p></div>
            ))}
          </Card>
          <Card title={`Suspected drugs (${c.drugs.length})`}>
            <p className="mb-2 text-xs text-muted-foreground">Drugs suspected of causing this reaction.</p>
            <ul className="space-y-2">
              {c.drugs.map((x) => (
                <li key={x.id} className="rounded-lg bg-secondary/50 p-2 text-xs">
                  <p className="text-sm font-semibold">{x.name} <span className="font-normal text-muted-foreground">{x.dose} {x.route} {x.frequency}</span></p>
                  <p>{x.indication}</p>
                  <p className="text-muted-foreground">{x.startDate || "?"} → {x.stopDate || "ongoing"} · {x.action}</p>
                </li>
              ))}
            </ul>
          </Card>
          <Card title={`Concomitant medications (${(c.concomitant ?? []).length})`}>
            {(c.concomitant ?? []).length === 0 ? <p className="text-xs text-muted-foreground">None recorded.</p> : (
              <>
                <p className="mb-2 text-xs text-muted-foreground">Other medicines the patient was taking; not suspected. No interaction is implied.</p>
                <ul className="space-y-2">{(c.concomitant ?? []).map((x) => (
                  <li key={x.id} className="rounded-lg bg-secondary/50 p-2 text-xs">
                    <p className="text-sm font-semibold">{x.name}{x.brandName ? <span className="font-normal"> ({x.brandName})</span> : null} <span className="font-normal text-muted-foreground">{x.dose} {x.route} {x.frequency}</span></p>
                    {x.indication && <p>{x.indication}</p>}
                    {(x.startDate || x.stopDate) && <p className="text-muted-foreground">{x.startDate || "?"} → {x.stopDate || "ongoing"}</p>}
                  </li>))}</ul>
              </>
            )}
          </Card>
        </div>
        <div className="space-y-4 lg:col-span-2">
          <div className="grid gap-4 md:grid-cols-2">
            <SeriousnessPanel key={`s-${c.id}-${c.updatedAt}-${c.seriousness?.reviewDate ?? ""}`} c={c} readOnly={workspace === "demo"} />
            <FollowUps c={c} readOnly={workspace === "demo"} />
          </div>
          <Card title="Assessment worksheets">
            <Worksheets key={c.id + c.updatedAt} c={c} readOnly={workspace === "demo"} />
          </Card>
          <AiAssistant c={c} />
        </div>
      </div>
    </div>
  );
}
