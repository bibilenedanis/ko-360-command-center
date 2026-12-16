import { KvkkFooterLink } from "@/components/kvkk/KvkkNotice";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { UserButton } from "@clerk/tanstack-react-start";

export const MOOD_LABELS: Record<string, string> = { Great: "Çok iyi", Good: "İyi", Okay: "Orta", Hard: "Zorlandım" };

export function PortalShell({ title, userName, children }: { title: string; userName: string; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-surface">
      <header className="sticky top-0 z-10 border-b border-outline-variant bg-surface-lowest/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <div>
            <Link to="/" aria-label="Ana sayfa" className="hover:opacity-80"><p className="text-lg font-extrabold tracking-tight text-on-surface">Koç360</p></Link>
            <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-on-surface-variant">{title}</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline text-sm text-on-surface-variant">{userName}</span>
            <UserButton />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-3xl space-y-5 px-4 py-5">{children}</main>
      <KvkkFooterLink />
    </div>
  );
}

export function Card({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="border border-outline-variant bg-surface-lowest">
      <div className="flex items-center justify-between border-b border-outline-variant px-4 py-3">
        <h2 className="text-[11px] font-bold uppercase tracking-[0.08em] text-on-surface-variant">{title}</h2>
        {right}
      </div>
      <div className="px-4 py-3">{children}</div>
    </section>
  );
}

export function Stat({ label, value, tone }: { label: string; value: string | number; tone?: "danger" }) {
  return (
    <div className="border border-outline-variant bg-surface-lowest px-3 py-3">
      <p className="text-[10px] font-mono uppercase tracking-wider text-on-surface-variant">{label}</p>
      <p className={`mt-1 text-2xl font-semibold tabular-nums ${tone === "danger" ? "text-destructive" : "text-on-surface"}`}>{value}</p>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="text-sm text-on-surface-variant">{children}</p>;
}

export function ProgressBar({ value }: { value?: number | null }) {
  const v = Math.max(0, Math.min(100, Math.round(value ?? 0)));
  return (
    <div className="mt-1.5 flex items-center gap-2">
      <div className="h-1.5 flex-1 bg-surface-high"><div className="h-1.5 bg-primary" style={{ width: `${v}%` }} /></div>
      <span className="text-[11px] font-mono tabular-nums text-on-surface-variant">%{v}</span>
    </div>
  );
}
