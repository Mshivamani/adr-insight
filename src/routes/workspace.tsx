import { createFileRoute } from "@tanstack/react-router";
import { Database, FlaskConical, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { adrStore, useAdr } from "@/lib/adr/store";
import { Card, PageHeader } from "@/components/adr/ui";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/workspace")({
  head: () => ({
    meta: [
      { title: "Demo mode & data — ADR Insight" },
      { name: "description", content: "Switch between fictional demo data and your local workspace, and reset demo records." },
      { property: "og:title", content: "Demo mode & data — ADR Insight" },
      { property: "og:description", content: "Manage demo and local ADR datasets." },
    ],
  }),
  component: Workspace,
});

function Workspace() {
  const { workspace, cases, ready } = useAdr();
  if (!ready) return null;
  const Option = ({ id, icon: Icon, title, text }: { id: "demo" | "local"; icon: typeof Database; title: string; text: string }) => (
    <button onClick={() => { adrStore.setWorkspace(id); toast.success(`Switched to ${title}`); }}
      className={cn("card-surface flex gap-3 p-4 text-left transition", workspace === id && "ring-2 ring-primary")}>
      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary"><Icon className="h-5 w-5" /></div>
      <div><p className="font-semibold">{title}{workspace === id && <span className="ml-2 text-xs text-primary">Active</span>}</p><p className="text-xs text-muted-foreground">{text}</p></div>
    </button>
  );
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHeader title="Demo mode & data storage" subtitle="Choose which dataset the app shows. The two datasets are fully separate." />
      <div className="grid gap-3 sm:grid-cols-2">
        <Option id="demo" icon={FlaskConical} title="Demo mode" text="26 clearly fictional records (DEMO- prefix) for training and presentations. Resettable." />
        <Option id="local" icon={Database} title="Local workspace" text="Your own entries, stored only in this browser on this device." />
      </div>
      <Card title={workspace === "demo" ? "Demo dataset" : "Local workspace"}>
        <p className="text-sm">{cases.length} cases in this dataset.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {workspace === "demo" ? (
            <button className="btn btn-ghost" onClick={() => { if (confirm("Reset demo data to the original 26 fictional records?")) { adrStore.resetDemo(); toast.success("Demo data reset"); } }}><RotateCcw className="h-4 w-4" /> Reset demo data</button>
          ) : (
            <button className="btn btn-danger" disabled={!cases.length} onClick={() => { if (confirm("Delete ALL local cases from this browser? Export first if you need them.")) { adrStore.clearLocal(); toast("Local workspace cleared"); } }}><Trash2 className="h-4 w-4" /> Clear local workspace</button>
          )}
        </div>
      </Card>
      <Card title="Important: storage limitations">
        <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          <li>There is currently <strong>no sign-in and no server database</strong>. Data is saved in this browser's local storage only.</li>
          <li>Clearing browser data, using another device or private browsing will not show your cases. Export CSV/Excel regularly as a backup.</li>
          <li>Do not use the local workspace as the official record for a study. For multi-user, secured, persistent storage, a backend with authentication and access rules needs to be enabled.</li>
        </ul>
      </Card>
    </div>
  );
}
