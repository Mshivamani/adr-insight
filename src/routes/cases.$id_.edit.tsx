import { createFileRoute, Link } from "@tanstack/react-router";
import { CaseForm } from "@/components/adr/CaseForm";
import { Empty, PageHeader } from "@/components/adr/ui";
import { useAdr } from "@/lib/adr/store";

export const Route = createFileRoute("/cases/$id_/edit")({
  head: () => ({
    meta: [
      { title: "Edit case — ADR Insight" },
      { name: "description", content: "Edit an ADR case record." },
      { property: "og:title", content: "Edit case — ADR Insight" },
      { property: "og:description", content: "Edit an ADR case record." },
    ],
  }),
  component: EditCase,
});

function EditCase() {
  const { id } = Route.useParams();
  const { cases, ready, workspace } = useAdr();
  if (!ready) return null;
  const c = cases.find((x) => x.id === id);
  if (!c) return <Empty>Case not found in this workspace. <Link to="/cases" className="text-primary">Back to cases</Link></Empty>;
  if (workspace === "demo") return <Empty>Demo Mode is read-only. Switch to Saved records to edit a case.</Empty>;
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title={`Edit ${c.caseNumber}`} />
      <CaseForm initial={c} />
    </div>
  );
}
