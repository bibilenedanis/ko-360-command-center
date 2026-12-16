import { useState, type ReactNode } from "react";
import { Sidebar } from "./Sidebar";
import { TopNavigation } from "./TopNavigation";

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Sidebar mobileOpen={menuOpen} onClose={() => setMenuOpen(false)} />
      <TopNavigation onMenuClick={() => setMenuOpen(true)} />
      <main className="md:ml-64 pt-16 min-h-screen">
        <div className="max-w-7xl mx-auto px-4 py-6 md:px-8 md:py-12">{children}</div>
      </main>
    </div>
  );
}
