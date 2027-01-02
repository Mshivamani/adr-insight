import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo } from "react";
import { Download, FilePlus2, Search } from "lucide-react";
import { useAdr } from "@/lib/adr/store";
import { derive, status } from "@/lib/adr/derive";
import { exportCsv, exportXlsx } from "@/lib/adr/export";
import { OUTCOMES, SOC } from "@/lib/adr/types";
import { useExport } from "@/lib/adr/useExport";
import { Card, Empty, PageHeader, Pill, toneFor } from "@/components/adr/ui";

type S = {
  q?: string | undefined;
  serious?: "yes" | "no" | undefined;
  outcome?: string | undefined;
  soc?: string | undefined;
  status?: string | undefined;
  who?: string | undefined;
};

export const Route = createFileRoute("/cases/")({
  validateSearch: (s: Record<string, unknown>): S => ({
    q: typeof s["q"] === "string" ? s["q"] : undefined,
    serious: s["serious"] === "yes" || s["serious"] === "no" ? s["serious"] : undefined,
    outcome: typeof s["outcome"] === "string" ? s["outcome"] : undefined,
    soc: typeof s["soc"] === "string" ? s["soc"] : undefined,
    status: typeof s["status"] === "string" ? s["status"] : undefined,
    who: typeof s["who"] === "string" ? s["who"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Case management — ADR Insight" },
      { name: "description", content: "Search, filter and export registered ADR cases." },
      { property: "og:title", content: "Case management — ADR Insight" },
      { property: "og:description", content: "Searchable ADR case list with CSV and Excel export." },
    ],
  }),
  component: Cases,
});

const WHO = ["Certain", "Probable/Likely", "Possible", "Unlikely", "Conditional/Unclassified", "Unassessable/Unclassifiable"];

function Cases() {
  const s = Route.useSearch();
  const navigate = useNavigate({ from: "/cases/" });
  const { cases, ready, workspace } = useAdr();
  const upd = (patch: Partial<S>) => navigate({ search: (p: S) => ({ ...p, ...patch }), replace: true });

  const filtered = useMemo(() => {
    const q = s.q?.toLowerCase().trim();
    return cases.filter((c) => {
      if (q && ![c.caseNumber, c.patientCode, c.reaction, c.soc, c.department, ...c.drugs.map((d) => d.name)].join(" ").toLowerCase().includes(q)) return false;
      if (s.serious && (s.serious === "yes") !== c.serious) return false;
      if (s.outcome && c.outcome !== s.outcome) return false;
      if (s.soc && c.soc !== s.soc) return false;
      if (s.status && status(c) !== s.status) return false;
      if (s.who && derive(c).who !== s.who) return false;
      return true;
    });
  }, [cases, s]);

  const { busy, run } = useExport();
  const prefix = workspace === "demo" ? "adr-insight-DEMO" : "adr-insight";

  return (
    <div>
      <PageHeader
        title="Case management"
        subtitle={`${filtered.length} of ${cases.length} cases${workspace === "demo" ? " · Demo Mode is read-only" : ""}`}
        actions={
          <>
            <button className="btn btn-ghost" disabled={!filtered.length || !!busy} onClick={() => run("csv", () => exportCsv(filtered, prefix))}><Download className="h-4 w-4" /> {busy === "csv" ? "Preparing…" : "CSV"}</button>
            <button className="btn btn-ghost" disabled={!filtered.length || !!busy} onClick={() => run("xlsx", () => exportXlsx(filtered, prefix))}><Download className="h-4 w-4" /> {busy === "xlsx" ? "Preparing…" : "Excel"}</button>
            {workspace !== "demo" && <Link to="/cases/new" className="btn btn-primary"><FilePlus2 className="h-4 w-4" /> Register</Link>}
          </>
        }
      />
      <Card className="mb-4">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input className="field pl-9" placeholder="Case, code, drug, reaction…" defaultValue={s.q} key={s.q} onChange={(e) => upd({ q: e.target.value || undefined })} />
          </div>
          <select className="field" value={s.serious ?? ""} onChange={(e) => upd({ serious: (e.target.value || undefined) as S["serious"] })}>
            <option value="">Seriousness: all</option><option value="yes">Serious</option><option value="no">Non-serious</option>
          </select>
          <select className="field" value={s.who ?? ""} onChange={(e) => upd({ who: e.target.value || undefined })}>
            <option value="">WHO-UMC: all</option>{WHO.map((w) => <option key={w}>{w}</option>)}
          </select>
          <select className="field" value={s.outcome ?? ""} onChange={(e) => upd({ outcome: e.target.value || undefined })}>
            <option value="">Outcome: all</option>{OUTCOMES.map((w) => <option key={w}>{w}</option>)}
          </select>
          <select className="field" value={s.status ?? ""} onChange={(e) => upd({ status: e.target.value || undefined })}>
            <option value="">Assessment: all</option>{["Pending", "Partial", "Assessed"].map((w) => <option key={w}>{w}</option>)}
          </select>
          <select className="field lg:col-span-2" value={s.soc ?? ""} onChange={(e) => upd({ soc: e.target.value || undefined })}>
            <option value="">System organ class: all</option>{SOC.map((w) => <option key={w}>{w}</option>)}
          </select>
          <button className="btn btn-ghost" onClick={() => navigate({ search: {}, replace: true })}>Clear filters</button>
        </div>
      </Card>

      {!ready ? null : filtered.length === 0 ? (
        <Empty>No cases match these filters.</Empty>
      ) : (
        <>
          {/* Mobile cards */}
          <div className="space-y-2 md:hidden">
            {filtered.map((c) => {
              const d = derive(c);
              return (
                <Link key={c.id} to="/cases/$id" params={{ id: c.id }} className="card-surface block p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0"><p className="truncate font-semibold">{c.reaction}</p><p className="text-xs text-muted-foreground">{c.caseNumber} · {c.reportDate}</p></div>
                    {c.serious && <Pill tone="danger">Serious</Pill>}
                  </div>
                  <p className="mt-1 truncate text-xs">{c.drugs.map((x) => x.name).join(", ")}</p>
                  <div className="mt-2 flex flex-wrap gap-1"><Pill tone={toneFor(d.who)}>{d.who ?? "WHO pending"}</Pill><Pill tone={toneFor(status(c))}>{status(c)}</Pill></div>
                </Link>
              );
            })}
          </div>
          {/* Desktop table */}
          <div className="card-surface hidden overflow-x-auto md:block">
            <table className="w-full text-sm">
              <thead className="bg-secondary/60 text-left text-xs text-muted-foreground">
                <tr>{["Case", "Patient", "Reaction", "Suspected drugs", "Reported", "Seriousness", "WHO-UMC", "Naranjo", "Status"].map((h) => <th key={h} className="px-3 py-2.5 font-semibold">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y">
                {filtered.map((c) => {
                  const d = derive(c);
                  return (
                    <tr key={c.id} className="cursor-pointer hover:bg-secondary/40" onClick={() => navigate({ to: "/cases/$id", params: { id: c.id } })}>
                      <td className="px-3 py-2.5 font-semibold text-primary">{c.caseNumber}</td>
                      <td className="px-3 py-2.5 font-mono text-xs">{c.patientCode}<div className="font-sans text-muted-foreground">{c.ageGroup} · {c.sex}</div></td>
                      <td className="px-3 py-2.5">{c.reaction}<div className="text-xs text-muted-foreground">{c.soc}</div></td>
                      <td className="px-3 py-2.5 text-xs">{c.drugs.map((x) => x.name).join(", ")}</td>
                      <td className="px-3 py-2.5 text-xs">{c.reportDate}</td>
                      <td className="px-3 py-2.5">{c.serious ? <Pill tone="danger">Serious</Pill> : <Pill>Non-serious</Pill>}</td>
                      <td className="px-3 py-2.5"><Pill tone={toneFor(d.who)}>{d.who ?? "—"}</Pill></td>
                      <td className="px-3 py-2.5 text-xs">{d.naranjo ? `${d.naranjo} (${d.naranjoScore})` : "—"}</td>
                      <td className="px-3 py-2.5"><Pill tone={toneFor(status(c))}>{status(c)}</Pill></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
