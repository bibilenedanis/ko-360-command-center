import { KvkkFooterLink } from "@/components/kvkk/KvkkNotice";
import { useEffect, useState, type ReactNode } from "react";
import { useRouterState } from "@tanstack/react-router";
import { Sidebar } from "./Sidebar";
import { TopNavigation } from "./TopNavigation";

interface AppShellProps {
  children: ReactNode;
}

/** Sayfa geçişlerinde üstte ince yükleme çubuğu (150 ms'den uzun sürerse görünür). */
function RouteProgress() {
  const loading = useRouterState({ select: (s) => s.status === "pending" || s.isLoading });
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!loading) {
      setShow(false);
      return;
    }
    const t = setTimeout(() => setShow(true), 150);
    return () => clearTimeout(t);
  }, [loading]);
  if (!show) return null;
  return (
    <div className="fixed inset-x-0 top-0 z-[100] h-0.5 overflow-hidden bg-primary/20" role="progressbar" aria-label="Yükleniyor">
      <div className="h-full w-1/3 animate-[koc-progress_1s_ease-in-out_infinite] bg-primary" />
    </div>
  );
}

export function AppShell({ children }: AppShellProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <RouteProgress />
      <Sidebar mobileOpen={menuOpen} onClose={() => setMenuOpen(false)} />
      <TopNavigation onMenuClick={() => setMenuOpen(true)} />
      <main className="md:ml-64 pt-16 min-h-screen">
        <div className="max-w-7xl mx-auto px-4 py-6 md:px-8 md:py-12">{children}</div>
        <KvkkFooterLink />
      </main>
    </div>
  );
}
