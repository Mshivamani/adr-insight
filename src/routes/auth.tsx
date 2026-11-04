import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { adrStore, useAdr } from "@/lib/adr/store";
import { Card, PageHeader } from "@/components/adr/ui";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — ADR Insight" },
      { name: "description", content: "Sign in or create an account to save ADR records permanently." },
      { property: "og:title", content: "Sign in — ADR Insight" },
      { property: "og:description", content: "Access your saved ADR records." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { user, authReady } = useAdr();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup" | "reset">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);

  useEffect(() => {
    if (authReady && user) {
      void adrStore.setWorkspace("cloud");
      navigate({ to: "/", replace: true });
    }
  }, [authReady, user, navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast.success("Signed in");
      } else if (mode === "signup") {
        if (password.length < 8) throw new Error("Use at least 8 characters for your password.");
        const { error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
        if (error) throw error;
        setSent("We sent a confirmation link to " + email + ". Open it to finish creating your account.");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + "/reset-password" });
        if (error) throw error;
        setSent("If an account exists for " + email + ", a password reset link is on its way.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  async function oauth(provider: "google" | "lovable") {
    const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin });
    if (result.error) toast.error(result.error.message ?? "Sign-in failed");
  }

  const title = mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Reset password";

  return (
    <div className="mx-auto max-w-md space-y-4">
      <PageHeader title={title} subtitle="Sign in to save ADR records permanently. Demo mode works without an account." />
      <Card title={title}>
        {sent ? (
          <div className="space-y-3 text-sm">
            <p>{sent}</p>
            <button className="btn btn-ghost" onClick={() => { setSent(null); setMode("signin"); }}>Back to sign in</button>
          </div>
        ) : (
          <div className="space-y-4">
            {mode !== "reset" && (
              <div className="grid gap-2">
                <button type="button" className="btn btn-ghost w-full justify-center" onClick={() => void oauth("google")}>Continue with Google</button>
                <button type="button" className="btn btn-ghost w-full justify-center" onClick={() => void oauth("lovable")}>Continue with Lovable</button>
                <p className="text-center text-xs text-muted-foreground">or use email</p>
              </div>
            )}
            <form onSubmit={submit} className="space-y-3">
              <label className="block text-sm font-medium">Email
                <input className="field mt-1" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </label>
              {mode !== "reset" && (
                <label className="block text-sm font-medium">Password
                  <input className="field mt-1" type="password" required minLength={mode === "signup" ? 8 : 1} autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} />
                </label>
              )}
              <button className="btn btn-primary w-full justify-center" disabled={busy}>{busy ? "Please wait…" : title}</button>
            </form>
            <div className="flex flex-wrap justify-between gap-2 text-xs">
              {mode === "signin" ? (
                <>
                  <button className="text-primary" onClick={() => setMode("signup")}>Create an account</button>
                  <button className="text-primary" onClick={() => setMode("reset")}>Forgot password?</button>
                </>
              ) : (
                <button className="text-primary" onClick={() => setMode("signin")}>Back to sign in</button>
              )}
            </div>
          </div>
        )}
      </Card>
      <p className="text-xs text-muted-foreground">Use a work email only. Never enter patient identifiers anywhere in this app.</p>
    </div>
  );
}
