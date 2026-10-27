import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function Card({ title, action, children, className }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("card-surface p-4 sm:p-5", className)}>
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          {title && <h2 className="text-sm font-semibold text-foreground">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

const tones = {
  primary: "bg-primary-soft text-primary",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-destructive-soft text-destructive",
  muted: "bg-muted text-muted-foreground",
};
export type Tone = keyof typeof tones;

export function Kpi({ label, value, sub, icon: Icon, tone = "primary" }: { label: string; value: ReactNode; sub?: string; icon: LucideIcon; tone?: Tone }) {
  return (
    <div className="card-surface flex items-center gap-3 p-4">
      <div className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-xl", tones[tone])}>
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <p className="text-xs font-medium leading-snug text-muted-foreground">{label}</p>
        <p className="font-display text-2xl font-bold leading-tight">{value}</p>
        {sub && <p className="text-[11px] leading-snug text-muted-foreground">{sub}</p>}
      </div>
    </div>
  );
}

export function Pill({ children, tone = "muted" }: { children: ReactNode; tone?: Tone }) {
  return <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap", tones[tone])}>{children}</span>;
}

export function toneFor(v?: string): Tone {
  if (!v) return "muted";
  if (/Certain|Definite|Severe|Fatal|Definitely/.test(v)) return "danger";
  if (/Probable|Moderate|Probably|Partial|Not recovered/.test(v)) return "warning";
  if (/Possible|Mild|Assessed|Recovered|Not preventable/.test(v)) return "success";
  return "muted";
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-xl font-bold sm:text-2xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">{children}</div>;
}

export function PrivacyNote({ className }: { className?: string }) {
  return (
    <p className={cn("rounded-xl bg-warning-soft px-3 py-2 text-xs text-foreground", className)}>
      <strong>Privacy:</strong> never enter names, ID/record numbers, phone, address or exact date of birth. Use the generated patient code and age group only. Obtain ethics approval before collecting study data.
    </p>
  );
}
