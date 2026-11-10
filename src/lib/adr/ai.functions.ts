import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type AiTask = "summary" | "missing" | "explain";

const SYSTEM = `You are an optional writing helper inside ADR Insight, a Pharm.D pharmacovigilance research tool.
Strict rules:
- You do NOT diagnose, and you do NOT assign or suggest WHO-UMC, Naranjo, Hartwig-Siegel or Schumock-Thornton categories or scores.
- You do NOT give treatment, dosing or management instructions.
- Use ONLY the case data provided. Never invent values, dates, lab results, history or literature. If something is not recorded, say "not recorded".
- No risk scores, no drug-interaction, renal or QT alerts.
- Write concisely in plain language. End with: "Draft for pharmacist review — not a clinical decision."`;

const TASKS: Record<AiTask, string> = {
  summary: "Write a short structured narrative summary of this ADR case (patient profile, drugs, reaction, timeline, management, outcome, recorded assessments). Use only the data given.",
  missing: "List the fields that are empty, 'Not recorded' or 'Unknown' and briefly explain why each matters for pharmacovigilance documentation or for completing the causality/severity/preventability worksheets. Do not guess the missing values.",
  explain: "Explain in plain language what each RECORDED assessment result on this case means (as already computed by the app). Do not change, question or re-score them. If an assessment is not recorded, just say it is pending.",
};

export const runAiAssistant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { task: AiTask; caseJson: string }) => {
    if (!["summary", "missing", "explain"].includes(d.task)) throw new Error("Unknown task");
    if (typeof d.caseJson !== "string" || d.caseJson.length > 20000) throw new Error("Case data too large");
    return d;
  })
  .handler(async ({ data, context }) => {
    const { data: approved } = await context.supabase.rpc("is_approved", { _user_id: context.userId });
    if (!approved) return { text: "", error: "Your account must be approved before using the AI assistant." };
    const { generateResponse, GatewayError } = await import("@lovable.dev/ai-gateway");
    try {
      const res = await generateResponse({
        model: "openai/gpt-6-astra",
        instructions: SYSTEM,
        input: `${TASKS[data.task]}\n\nCASE DATA (JSON):\n${data.caseJson}`,
      });
      let text = "";
      for (const item of res.output ?? []) {
        if (item.type === "message") for (const c of item.content) if (c.type === "output_text") text += c.text;
      }
      return { text: text.trim(), error: text.trim() ? null : "The assistant returned no text." };
    } catch (e) {
      console.error("AI assistant failed", e);
      if (e instanceof GatewayError) {
        if (e.httpStatus === 429) return { text: "", error: "The assistant is busy. Try again in a minute." };
        if (e.httpStatus === 402) return { text: "", error: "AI credits are used up for this workspace." };
      }
      return { text: "", error: "The assistant could not respond. Please try again later." };
    }
  });
