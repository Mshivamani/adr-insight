import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { Activity, AlertTriangle, ClipboardCheck, FilePlus2, ShieldAlert } from "lucide-react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useAdr } from "@/lib/adr/store";
import { countBy, derive, monthlyTrend, status } from "@/lib/adr/derive";
import { Card, Empty, Kpi, Pill, toneFor } from "@/components/adr/ui";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dashboard — ADR Insight" },
      { name: "description", content: "Pharmacovigilance dashboard: ADR case counts, causality distribution and monthly trends." },
      { property: "og:title", content: "Dashboard — ADR Insight" },
      { property: "og:description", content: "Pharmacovigilance dashboard derived from registered ADR cases." },
    ],
  }),
  component: Dashboard,
});

const COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)", "var(--muted-foreground)"];

function Dashboard() {
  const { cases, ready, workspace } = useAdr();
  const stats = useMemo(() => {
    const serious = cases.filter((c) => c.serious).length;
    const assessed = cases.filter((c) => status(c) === "Assessed").length;
    const prevent = cases.filter((c) => /preventable/.test(derive(c).preventability ?? "") && !/Not/.test(derive(c).preventability ?? "")).length;
    const withPrev = cases.filter((c) => derive(c).preventability).length;
    return {
      serious,
      assessed,
      prevent,
      withPrev,
      who: countBy(cases, (c) => derive(c).who),
      trend: monthlyTrend(cases),
      drugs: countBy(cases.flatMap((c) => c.drugs), (d) => d.name).slice(0, 6),
      severity: countBy(cases, (c) => derive(c).severity),
    };
  }, [cases]);

  if (!ready) return <div className="py-20 text-center text-sm text-muted-foreground">Loading workspace…</div>;
  const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : "—");

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-bold sm:text-2xl">Pharmacovigilance overview</h1>
          <p className="text-sm text-muted-foreground">
            {workspace === "demo" ? "Showing fictional demo records." : "Showing cases stored in this browser."} All figures are computed from registered cases.
          </p>
        </div>
        {workspace !== "demo" && <Link to="/cases/new" className="btn btn-primary self-start"><FilePlus2 className="h-4 w-4" /> Register ADR</Link>}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Total ADR cases" value={cases.length} icon={Activity} sub={`${stats.trend.at(-1)?.total ?? 0} this month`} />
        <Kpi label="Serious cases" value={stats.serious} icon={AlertTriangle} tone="danger" sub={`${pct(stats.serious, cases.length)} of total`} />
        <Kpi label="Fully assessed" value={stats.assessed} icon={ClipboardCheck} tone="success" sub={`${pct(stats.assessed, cases.length)} · all 4 scales`} />
        <Kpi label="Preventable" value={stats.prevent} icon={ShieldAlert} tone="warning" sub={`of ${stats.withPrev} with preventability`} />
      </div>

      {cases.length === 0 ? (
        <Empty>
          {workspace === "demo" ? "No fictional demo cases are available." : <>No cases yet. <Link to="/cases/new" className="font-semibold text-primary">Register the first ADR</Link> or switch to{" "}<Link to="/workspace" className="font-semibold text-primary">Demo mode</Link>.</>}
        </Empty>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-3">
            <Card title="Monthly ADR reports (last 12 months)" className="lg:col-span-2">
              <div className="h-60">
                <ResponsiveContainer>
                  <AreaChart data={stats.trend} margin={{ left: -20, right: 8, top: 8 }}>
                    <defs>
                      <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.35} />
                        <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} stroke="var(--border)" />
                    <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={11} />
                    <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={11} />
                    <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid var(--border)" }} />
                    <Area type="monotone" dataKey="total" name="All" stroke="var(--chart-1)" strokeWidth={2.5} fill="url(#g1)" />
                    <Area type="monotone" dataKey="serious" name="Serious" stroke="var(--chart-5)" strokeWidth={2} fill="transparent" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card title="WHO-UMC causality">
              {stats.who.length ? (
                <>
                  <div className="relative h-44">
                    <ResponsiveContainer>
                      <PieChart>
                        <Pie data={stats.who} dataKey="value" nameKey="name" innerRadius={52} outerRadius={78} paddingAngle={2}>
                          {stats.who.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                      <div><p className="font-display text-xl font-bold">{stats.who.reduce((s, x) => s + x.value, 0)}</p><p className="text-[10px] text-muted-foreground">assessed</p></div>
                    </div>
                  </div>
                  <ul className="mt-2 space-y-1 text-xs">
                    {stats.who.map((w, i) => (
                      <li key={w.name} className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                        <span className="flex-1 truncate">{w.name}</span>
                        <span className="font-semibold">{w.value}</span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : <Empty>No WHO-UMC assessments yet.</Empty>}
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card title="Recent ADR cases" className="lg:col-span-2" action={<Link to="/cases" className="text-xs font-semibold text-primary">View all</Link>}>
              <ul className="divide-y">
                {cases.slice(0, 6).map((c) => {
                  const d = derive(c);
                  return (
                    <li key={c.id}>
                      <Link to="/cases/$id" params={{ id: c.id }} className="flex items-center gap-3 py-2.5 hover:opacity-80">
                        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-[10px] font-bold text-primary">{c.ageGroup.split(" ")[0]}</div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold">{c.reaction}</p>
                          <p className="truncate text-xs text-muted-foreground">{c.caseNumber} · {c.drugs.map((x) => x.name).join(", ")} · {c.reportDate}</p>
                        </div>
                        <div className="hidden gap-1 sm:flex">
                          {c.serious && <Pill tone="danger">Serious</Pill>}
                          <Pill tone={toneFor(d.who)}>{d.who ?? "Pending"}</Pill>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </Card>

            <Card title="Most reported suspected drugs">
              <div className="h-56">
                <ResponsiveContainer>
                  <BarChart data={stats.drugs} layout="vertical" margin={{ left: 10, right: 12 }}>
                    <XAxis type="number" hide allowDecimals={false} />
                    <YAxis type="category" dataKey="name" width={90} tickLine={false} axisLine={false} fontSize={11} />
                    <Tooltip cursor={{ fill: "var(--muted)" }} />
                    <Bar dataKey="value" name="Cases" fill="var(--chart-2)" radius={[0, 8, 8, 0]} barSize={14} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {stats.severity.map((s) => <Pill key={s.name} tone={toneFor(s.name)}>{s.name}: {s.value}</Pill>)}
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
