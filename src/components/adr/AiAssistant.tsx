import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { Bot, Loader2 } from "lucide-react";
import type { AdrCase } from "@/lib/adr/types";
import { derive } from "@/lib/adr/derive";
import { useAdr } from "@/lib/adr/store";
import { runAiAssistant, type AiTask } from "@/lib/adr/ai.functions";
import { Card } from "./ui";

const ACTIONS: { id: AiTask; label: string }[] = [
  { id: "summary", label: "Summarize case" },
  { id: "missing", label: "Check missing fields" },
  { id: "explain", label: "Explain assessments" },
];

/** Strips the internal id and sends only pseudonymous case fields plus app-computed results. */
function caseForAi(c: AdrCase) {
  const d = derive(c);
  const { id: _id, assessments: _a, createdAt: _c, updatedAt: _u, ...rest } = c;
  return JSON.stringify({
    ...rest,
    drugs: c.drugs.map(({ id: _x, ...x }) => x),
    concomitant: (c.concomitant ?? []).map(({ id: _x, ...x }) => x),
    recordedAssessments: { whoUmc: d.who ?? "pending", naranjo: d.naranjo ? `${d.naranjo} (score ${d.naranjoScore})` : "pending", hartwigSiegel: d.severity ? `${d.severity} (level ${d.hartwigLevel})` : "pending", schumockThornton: d.preventability ?? "pending" },
  });
}

export function AiAssistant({ c }: { c: AdrCase }) {
  const { user } = useAdr();
  const run = useServerFn(runAiAssistant);
  const [busy, setBusy] = useState<AiTask | null>(null);
  const [out, setOut] = useState<{ task: AiTask; text: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function go(task: AiTask) {
    setBusy(task); setError(null);
    try {
      const r = await run({ data: { task, caseJson: caseForAi(c) } });
      if (r.error) setError(r.error); else setOut({ task, text: r.text });
    } catch {
      setError("The assistant could not respond. Please try again.");
    } finally { setBusy(null); }
  }

  return (
    <Card title={<span className="flex items-center gap-2"><Bot className="h-4 w-4 text-primary" /> AI Research Assistant <span className="rounded-full bg-warning-soft px-2 py-0.5 text-[10px] font-bold text-warning">OPTIONAL · NEEDS PHARMACIST REVIEW</span></span>}>
      <p className="text-xs text-muted-foreground">Drafting help only. It does not diagnose, assign causality, severity or preventability, or give treatment advice. It sees this case's pseudonymous fields only and may make mistakes.</p>
      {!user ? (
        <p className="mt-3 text-sm"><Link to="/auth" className="font-semibold text-primary">Sign in</Link> with an approved account to use the assistant.</p>
      ) : (
        <>
          <div className="mt-3 flex flex-wrap gap-2">
            {ACTIONS.map((a) => (
              <button key={a.id} type="button" className="btn btn-ghost text-xs" disabled={!!busy} onClick={() => go(a.id)}>
                {busy === a.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />} {a.label}
              </button>
            ))}
          </div>
          {error && <p role="alert" className="mt-3 rounded-lg bg-destructive-soft p-2 text-xs text-destructive">{error}</p>}
          {out && (
            <div className="mt-3 rounded-xl border bg-secondary/40 p-3">
              <p className="mb-1 text-[11px] font-bold uppercase text-muted-foreground">AI draft — {ACTIONS.find((a) => a.id === out.task)?.label}</p>
              <p className="whitespace-pre-wrap text-sm">{out.text}</p>
            </div>
          )}
        </>
      )}
    </Card>
  );
}
