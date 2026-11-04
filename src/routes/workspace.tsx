import { createFileRoute, Link } from "@tanstack/react-router";
import { Database, FlaskConical, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { adrStore, useAdr, type Workspace as WorkspaceId } from "@/lib/adr/store";
import { Card, PageHeader } from "@/components/adr/ui";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/workspace")({
  head: () => ({
    meta: [
      { title: "Demo mode & data — ADR Insight" },
      { name: "description", content: "Switch between fictional demo data and your saved database records, and reset demo records." },
      { property: "og:title", content: "Demo mode & data — ADR Insight" },
      { property: "og:description", content: "Manage demo and saved ADR datasets." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Workspace,
});

function Workspace() {
  const { workspace, cases, user } = useAdr();
  const Option = ({ id, icon: Icon, title, text }: { id: WorkspaceId; icon: typeof Database; title: string; text: string }) => (
    <button onClick={() => { void adrStore.setWorkspace(id); toast.success(`Switched to ${title}`); }}
      className={cn("card-surface flex gap-3 p-4 text-left transition", workspace === id && "ring-2 ring-primary")}>
      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary"><Icon className="h-5 w-5" /></div>
      <div><p className="font-semibold">{title}{workspace === id && <span className="ml-2 text-xs text-primary">Active</span>}</p><p className="text-xs text-muted-foreground">{text}</p></div>
    </button>
  );
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHeader title="Demo mode & data storage" subtitle="Choose which dataset the app shows. The two datasets are fully separate." />
      <div className="grid gap-3 sm:grid-cols-2">
        <Option id="demo" icon={FlaskConical} title="Demo mode" text="26 clearly fictional records (DEMO- prefix) kept in this browser only. Resettable." />
        <Option id="cloud" icon={Database} title="Saved records" text="Your real entries, saved permanently in the database. Requires sign-in." />
      </div>
      <Card title={workspace === "demo" ? "Demo dataset" : "Saved records"}>
        <p className="text-sm">{cases.length} cases in this dataset.</p>
        {workspace === "cloud" && !user && <p className="mt-2 text-sm text-muted-foreground"><Link to="/auth" className="font-semibold text-primary">Sign in</Link> to see and save your records.</p>}
        {workspace === "demo" && (
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn btn-ghost" onClick={() => { if (confirm("Reset demo data to the original 26 fictional records?")) { adrStore.resetDemo(); toast.success("Demo data reset"); } }}><RotateCcw className="h-4 w-4" /> Reset demo data</button>
          </div>
        )}
      </Card>
      <Card title="Important">
        <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          <li>Demo records never leave this browser and are never saved to the database.</li>
          <li>Saved records are protected by sign-in; each user sees only the cases they are allowed to see.</li>
          <li>Not ready for real hospital data until access controls, ethics approval and backup recovery are verified.</li>
        </ul>
      </Card>
    </div>
  );
}
