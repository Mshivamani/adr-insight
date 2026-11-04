import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Card, PageHeader } from "@/components/adr/ui";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Set a new password — ADR Insight" },
      { name: "description", content: "Choose a new password for your ADR Insight account." },
      { property: "og:title", content: "Set a new password — ADR Insight" },
      { property: "og:description", content: "Reset your ADR Insight password." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) { toast.error("Use at least 8 characters."); return; }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Password updated");
    navigate({ to: "/", replace: true });
  }
  return (
    <div className="mx-auto max-w-md space-y-4">
      <PageHeader title="Set a new password" subtitle="Open this page from the link in your reset email." />
      <Card title="New password">
        <form onSubmit={submit} className="space-y-3">
          <input className="field" type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
          <button className="btn btn-primary w-full justify-center" disabled={busy}>{busy ? "Saving…" : "Save password"}</button>
        </form>
      </Card>
    </div>
  );
}
