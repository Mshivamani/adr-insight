import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAdr } from "@/lib/adr/store";
import { Card, PageHeader, Pill } from "@/components/adr/ui";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "User approvals — ADR Insight" },
      { name: "description", content: "Admins approve or revoke researcher access to ADR Insight saved records." },
      { property: "og:title", content: "User approvals — ADR Insight" },
      { property: "og:description", content: "Review account requests for ADR Insight." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminPage,
});

type Row = { id: string; email: string | null; display_name: string | null; approval_status: string; created_at: string };
type Status = "pending" | "approved" | "rejected";

function AdminPage() {
  const { user, authReady } = useAdr();
  const isAdmin = !!user?.roles.includes("admin");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, email, display_name, approval_status, created_at")
      .order("created_at", { ascending: false });
    if (error) { setError(error.message); return; }
    setError(null);
    setRows(data as Row[]);
  }, []);

  useEffect(() => { if (isAdmin) void load(); }, [isAdmin, load]);

  async function setStatus(id: string, status: Status) {
    setBusy(id);
    const { error } = await supabase.rpc("set_user_approval", { _user_id: id, _status: status });
    setBusy(null);
    if (error) { toast.error(error.message); return; }
    toast.success(status === "approved" ? "Access approved" : status === "rejected" ? "Access revoked" : "Moved to pending");
    void load();
  }

  if (!authReady) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (!isAdmin) {
    return (
      <div className="space-y-4">
        <PageHeader title="User approvals" subtitle="Admins only" />
        <Card className="p-5 text-sm">
          Only the research admin can open this page.{" "}
          {!user && <Link to="/auth" className="text-primary underline">Sign in</Link>}
        </Card>
      </div>
    );
  }

  const groups: { key: Status; title: string }[] = [
    { key: "pending", title: "Waiting for approval" },
    { key: "approved", title: "Approved" },
    { key: "rejected", title: "Not approved / revoked" },
  ];

  return (
    <div className="space-y-4">
      <PageHeader title="User approvals" subtitle="New accounts cannot see or save records until you approve them." />
      {error && <Card className="p-4 text-sm text-destructive">{error}</Card>}
      {rows === null && !error && <p className="text-sm text-muted-foreground">Loading accounts…</p>}
      {rows && groups.map(({ key, title }) => {
        const list = rows.filter((r) => r.approval_status === key);
        return (
          <Card key={key} className="p-4">
            <h2 className="mb-3 text-sm font-semibold">{title} ({list.length})</h2>
            {list.length === 0 ? (
              <p className="text-xs text-muted-foreground">None.</p>
            ) : (
              <ul className="divide-y">
                {list.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{r.display_name || r.email || "Unknown account"}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {r.email} · requested {new Date(r.created_at).toLocaleDateString()}
                        {r.id === user?.id && " · you"}
                      </p>
                    </div>
                    <Pill tone={key === "approved" ? "success" : key === "pending" ? "warning" : "danger"}>{key}</Pill>
                    {r.id !== user?.id && (
                      <div className="flex gap-2">
                        {key !== "approved" && (
                          <button disabled={busy === r.id} className="btn btn-primary px-3 py-1.5 text-xs" onClick={() => void setStatus(r.id, "approved")}>Approve</button>
                        )}
                        {key !== "rejected" && (
                          <button disabled={busy === r.id} className="btn btn-ghost px-3 py-1.5 text-xs" onClick={() => void setStatus(r.id, "rejected")}>
                            {key === "approved" ? "Revoke" : "Reject"}
                          </button>
                        )}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        );
      })}
    </div>
  );
}
