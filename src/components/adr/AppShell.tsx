import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import {
  Activity,
  ClipboardCheck,
  FileBarChart,
  FilePlus2,
  FlaskConical,
  LayoutDashboard,
  Menu,
  Search,
  ShieldCheck,
  Table2,
  UserCheck,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { adrStore, useAdr } from "@/lib/adr/store";

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/cases", label: "Cases", icon: Table2 },
  { to: "/cases/new", label: "Register ADR", icon: FilePlus2 },
  { to: "/assessments", label: "Assessments", icon: ClipboardCheck },
  { to: "/reports", label: "Reports", icon: FileBarChart },
  { to: "/workspace", label: "Demo & data", icon: FlaskConical },
  { to: "/privacy", label: "Privacy & ethics", icon: ShieldCheck },
] as const;

function NavList({ onNavigate, compact }: { onNavigate?: () => void; compact?: boolean }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { user, workspace } = useAdr();
  const items = [
    ...NAV.filter(({ to }) => !(workspace === "demo" && to === "/cases/new")),
    ...(user?.roles.includes("admin") ? [{ to: "/admin", label: "User approvals", icon: UserCheck } as const] : []),
  ];
  return (
    <nav className="flex flex-col gap-1">
      {items.map(({ to, label, icon: Icon }) => {
        const active = to === "/" ? path === "/" : to === "/cases" ? path === "/cases" || /^\/cases\/(?!new)/.test(path) : path.startsWith(to);
        return (
          <Link
            key={to}
            to={to}
            onClick={onNavigate}
            title={label}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
              active ? "bg-sidebar-accent text-sidebar-accent-foreground" : "text-sidebar-foreground hover:bg-secondary",
              compact && "lg:justify-center xl:justify-start",
            )}
          >
            <Icon className="h-[18px] w-[18px] shrink-0" />
            <span className={cn(compact && "lg:hidden xl:inline")}>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function Brand({ compact }: { compact?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2.5 px-2">
      <div className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-primary-foreground">
        <Activity className="h-5 w-5" />
      </div>
      <div className={cn("leading-tight", compact && "lg:hidden xl:block")}>
        <p className="font-display text-[15px] font-bold">ADR Insight</p>
        <p className="text-[10px] font-medium text-muted-foreground">Pharmacovigilance</p>
      </div>
    </Link>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const navigate = useNavigate();
  const { workspace, ready, user, authReady } = useAdr();

  return (
    <div className="flex min-h-screen w-full">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen shrink-0 flex-col gap-6 border-r border-sidebar-border bg-sidebar p-4 lg:flex lg:w-20 xl:w-60">
        <Brand compact />
        <NavList compact />
      </aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button aria-label="Close menu" className="absolute inset-0 bg-foreground/30" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col gap-6 bg-sidebar p-4 shadow-xl">
            <div className="flex items-center justify-between">
              <Brand />
              <button aria-label="Close menu" className="btn btn-ghost px-2" onClick={() => setOpen(false)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <NavList onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-3 bg-background/85 px-4 py-3 backdrop-blur sm:px-6">
          <button aria-label="Open menu" className="btn btn-ghost px-2 lg:hidden" onClick={() => setOpen(true)}>
            <Menu className="h-5 w-5" />
          </button>
          <form
            className="relative flex-1 sm:max-w-md"
            onSubmit={(e) => {
              e.preventDefault();
              navigate({ to: "/cases", search: { q: q.trim() || undefined } });
            }}
          >
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search cases, drugs…"
              className="field rounded-full border-transparent pl-9 shadow-sm"
              aria-label="Search cases"
            />
          </form>
          <div className="ml-auto flex items-center gap-3">
            {ready && (
              <Link
                to="/workspace"
                className={cn(
                  "rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wide",
                  workspace === "demo" ? "bg-warning-soft text-warning" : "bg-primary-soft text-primary",
                )}
              >
                {workspace === "demo" ? "Demo mode" : "Saved records"}
              </Link>
            )}
            {user ? (
              <div className="flex items-center gap-2">
                <div className="grid h-9 w-9 place-items-center rounded-full bg-card text-xs font-bold uppercase text-primary shadow-sm" title={user.email}>
                  {(user.displayName || user.email).slice(0, 2)}
                </div>
                <div className="hidden leading-tight md:block">
                  <p className="max-w-[160px] truncate text-xs font-semibold">{user.displayName || user.email}</p>
                  <button className="text-[10px] text-primary" onClick={() => void adrStore.signOut().then(() => navigate({ to: "/auth", replace: true }))}>Sign out</button>
                </div>
                <button className="text-xs font-semibold text-primary md:hidden" onClick={() => void adrStore.signOut().then(() => navigate({ to: "/auth", replace: true }))}>Sign out</button>
              </div>
            ) : (
              authReady && <Link to="/auth" className="btn btn-primary px-3 py-1.5 text-xs">Sign in</Link>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 pb-8 pt-2 sm:px-6">
          {user && user.approval !== "approved" && (
            <div role="status" className="card-surface mb-4 border-l-4 border-warning p-4 text-sm">
              <p className="font-semibold">
                {user.approval === "rejected" ? "Access not approved" : "Your account is waiting for approval"}
              </p>
              <p className="mt-1 text-muted-foreground">
                {user.approval === "rejected"
                  ? "The research admin has not approved this account, so saved records are not available. Contact your research lead if this is a mistake."
                  : "The research admin must approve your account before you can view or save records. You can still explore Demo mode. Sign out and back in after you've been approved."}
              </p>
            </div>
          )}
          {children}
        </main>

        <footer className="border-t px-4 py-4 text-center text-xs text-muted-foreground sm:px-6">
          ADR Insight | Pharm.D Research Project | Educational and Research Use Only
        </footer>
      </div>
    </div>
  );
}
