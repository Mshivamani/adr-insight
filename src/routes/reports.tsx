import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Download, FileDown } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useAdr } from "@/lib/adr/store";
import { countBy, derive } from "@/lib/adr/derive";
import { exportCsv, exportPdf, exportXlsx } from "@/lib/adr/export";
import { Card, Empty, PageHeader } from "@/components/adr/ui";
import { useExport } from "@/lib/adr/useExport";

export const Route = createFileRoute("/reports")({
  head: () => ({
    meta: [
      { title: "Reports — ADR Insight" },
      { name: "description", content: "Descriptive ADR summaries by causality, severity, preventability and outcome with PDF, CSV and Excel export." },
      { property: "og:title", content: "Reports — ADR Insight" },
      { property: "og:description", content: "Descriptive pharmacovigilance reports with export." },
    ],
  }),
  component: Reports,
});

function Table({ title, rows, total }: { title: string; rows: { name: string; value: number }[]; total: number }) {
  return (
    <Card title={title}>
      {rows.length === 0 ? <p className="text-xs text-muted-foreground">No data.</p> : (
        <table className="w-full text-sm">
          <tbody className="divide-y">
            {rows.map((r) => (
              <tr key={r.name}>
                <td className="py-1.5">{r.name}</td>
                <td className="py-1.5 text-right font-semibold">{r.value}</td>
                <td className="w-16 py-1.5 text-right text-xs text-muted-foreground">{((r.value / total) * 100).toFixed(1)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  );
}

function Reports() {
  const { cases, ready, workspace } = useAdr();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const sel = useMemo(() => cases.filter((c) => (!from || c.reportDate >= from) && (!to || c.reportDate <= to)), [cases, from, to]);
  const n = sel.length;
  const period = `${from || "start"} to ${to || "today"}`;
  const prefix = workspace === "demo" ? "adr-insight-DEMO" : "adr-insight";
  const ageRows = countBy(sel, (c) => c.ageGroup);
  const { busy, run } = useExport();

  return (
    <div className="space-y-4">
      <PageHeader
        title="Reports"
        subtitle={workspace === "demo" ? "DEMO: counts from fictional demo records only — not research findings." : "Descriptive counts from your saved records only. No inferential conclusions are generated."}
        actions={
          <>
            <button className="btn btn-ghost" disabled={!n || !!busy} onClick={() => run("csv", () => exportCsv(sel, prefix))}><Download className="h-4 w-4" /> {busy === "csv" ? "Preparing…" : "CSV"}</button>
            <button className="btn btn-ghost" disabled={!n || !!busy} onClick={() => run("xlsx", () => exportXlsx(sel, prefix))}><Download className="h-4 w-4" /> {busy === "xlsx" ? "Preparing…" : "Excel"}</button>
            <button className="btn btn-primary" disabled={!n || !!busy} onClick={() => run("pdf", () => exportPdf(sel, { title: "ADR Insight — Summary Report", demo: workspace === "demo", period, prefix }))}><FileDown className="h-4 w-4" /> {busy === "pdf" ? "Generating…" : "PDF report"}</button>
          </>
        }
      />
      <Card>
        <div className="flex flex-wrap items-end gap-3">
          <div><label className="label-sm">Report date from</label><input type="date" className="field" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
          <div><label className="label-sm">to</label><input type="date" className="field" value={to} onChange={(e) => setTo(e.target.value)} /></div>
          <p className="pb-2 text-sm"><strong>{n}</strong> cases in period{workspace === "demo" && <span className="ml-2 font-semibold text-warning">· DEMO DATA</span>}</p>
        </div>
      </Card>
      {!ready ? null : n === 0 ? <Empty>No cases in the selected period.</Empty> : (
        <>
          <Card title="Cases by age group">
            <div className="h-56">
              <ResponsiveContainer>
                <BarChart data={ageRows} margin={{ left: -20 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="name" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis allowDecimals={false} fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip cursor={{ fill: "var(--muted)" }} />
                  <Bar dataKey="value" name="Cases" fill="var(--chart-1)" radius={[8, 8, 0, 0]} barSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <Table title="WHO-UMC causality" rows={countBy(sel, (c) => derive(c).who)} total={n} />
            <Table title="Naranjo" rows={countBy(sel, (c) => derive(c).naranjo)} total={n} />
            <Table title="Severity (Hartwig–Siegel)" rows={countBy(sel, (c) => derive(c).severity)} total={n} />
            <Table title="Preventability (Schumock–Thornton)" rows={countBy(sel, (c) => derive(c).preventability)} total={n} />
            <Table title="Outcome" rows={countBy(sel, (c) => c.outcome)} total={n} />
            <Table title="System organ class" rows={countBy(sel, (c) => c.soc)} total={n} />
            <Table title="Seriousness" rows={countBy(sel, (c) => (c.serious ? "Serious" : "Non-serious"))} total={n} />
            <Table title="Department / ward" rows={countBy(sel, (c) => c.department.trim() || "Not recorded")} total={n} />
            <Table title="Setting" rows={countBy(sel, (c) => c.setting)} total={n} />
            <Table title="Sex" rows={countBy(sel, (c) => c.sex)} total={n} />
            <Table title="Suspected drugs (mentions)" rows={countBy(sel.flatMap((c) => c.drugs), (d) => d.name).slice(0, 10)} total={n} />
          </div>
          <p className="text-xs text-muted-foreground">Percentages use all cases in the period as denominator; unassessed cases are not counted in scale tables.</p>
        </>
      )}
    </div>
  );
}
