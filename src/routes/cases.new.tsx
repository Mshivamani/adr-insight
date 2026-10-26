import { createFileRoute } from "@tanstack/react-router";
import { CaseForm } from "@/components/adr/CaseForm";
import { PageHeader } from "@/components/adr/ui";
import { useAdr } from "@/lib/adr/store";

export const Route = createFileRoute("/cases/new")({
  head: () => ({
    meta: [
      { title: "Register ADR — ADR Insight" },
      { name: "description", content: "Register a new adverse drug reaction with an anonymized patient code and multiple suspected drugs." },
      { property: "og:title", content: "Register ADR — ADR Insight" },
      { property: "og:description", content: "Anonymized ADR registration form." },
    ],
  }),
  component: NewCase,
});

function NewCase() {
  const { ready, workspace } = useAdr();
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Register adverse drug reaction" subtitle={workspace === "demo" ? "You are in Demo mode — this case is saved to the demo dataset." : "Saved to this browser only."} />
      {ready ? <CaseForm /> : null}
    </div>
  );
}
