import { createFileRoute, Link } from "@tanstack/react-router";
import { useAdr } from "@/lib/adr/store";
import { derive, status } from "@/lib/adr/derive";
import { assessmentState } from "@/lib/adr/completion";
import { Card, Empty, PageHeader, Pill, toneFor } from "@/components/adr/ui";

export const Route = createFileRoute("/assessments")({
  head: () => ({
    meta: [
      { title: "Assessments — ADR Insight" },
      { name: "description", content: "WHO-UMC, Naranjo, Hartwig–Siegel and Schumock–Thornton assessment status for each ADR case." },
      { property: "og:title", content: "Assessments — ADR Insight" },
      { property: "og:description", content: "Causality, severity and preventability assessment queue." },
    ],
  }),
  component: Assessments,
});

const SCALES = [
  { name: "WHO-UMC", what: "Causality", out: "Certain · Probable/Likely · Possible · Unlikely · Conditional · Unassessable" },
  { name: "Naranjo", what: "Causality (10-item score)", out: "≥9 Definite · 5–8 Probable · 1–4 Possible · ≤0 Doubtful" },
  { name: "Hartwig–Siegel", what: "Severity (levels 1–7)", out: "1–2 Mild · 3–4 Moderate · 5–7 Severe" },
  { name: "Schumock–Thornton", what: "Preventability", out: "Definitely · Probably · Not preventable" },
];

function Assessments() {
  const { cases, ready } = useAdr();
  const queue = [...cases].sort((a, b) => derive(a).assessedCount - derive(b).assessedCount);
  return (
    <div className="space-y-4">
      <PageHeader title="Assessment worksheets" subtitle="Open a case to complete its worksheets. Cases with fewest completed scales are listed first." />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {SCALES.map((s) => (
          <div key={s.name} className="card-surface p-4">
            <p className="font-display font-bold">{s.name}</p>
            <p className="text-xs text-primary">{s.what}</p>
            <p className="mt-2 text-xs text-muted-foreground">{s.out}</p>
          </div>
        ))}
      </div>
      <Card title="Assessment queue">
        {!ready ? null : queue.length === 0 ? <Empty>No cases to assess.</Empty> : (
          <ul className="divide-y">
            {queue.map((c) => {
              const d = derive(c);
              return (
                <li key={c.id}>
                  <Link to="/cases/$id" params={{ id: c.id }} className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{c.caseNumber} · {c.reaction}</p>
                      <p className="truncate text-xs text-muted-foreground">{c.drugs.map((x) => x.name).join(", ")}</p>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      <Pill tone={toneFor(d.who)}>{d.who ?? `WHO: ${assessmentState(c.assessments, "who")}`}</Pill>
                      <Pill tone={toneFor(d.naranjo)}>{d.naranjo ?? `Naranjo: ${assessmentState(c.assessments, "naranjo")}`}</Pill>
                      <Pill tone={toneFor(d.severity)}>{d.severity ?? `Severity: ${assessmentState(c.assessments, "hartwig")}`}</Pill>
                      <Pill tone={toneFor(d.preventability)}>{d.preventability ?? `Prev.: ${assessmentState(c.assessments, "schumock")}`}</Pill>
                      <Pill tone={toneFor(status(c))}>{d.assessedCount}/4</Pill>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
