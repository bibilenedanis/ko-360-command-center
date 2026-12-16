import { Link } from "@tanstack/react-router";
import { useRouteContext } from "@tanstack/react-router";
import { Icon } from "@/components/icon";
import { cn } from "@/lib/utils";
import { ROLE_LABELS } from "@/lib/auth/roles";

const primaryNav = [
  { to: "/", label: "Kontrol Merkezi", icon: "dashboard" },
  { to: "/students", label: "Öğrenciler", icon: "group" },
  { to: "/schedule", label: "Takvim", icon: "event_note" },
  { to: "/raporlar", label: "Raporlar", icon: "description" },
] as const;

const bottomNav = [
  { to: "/ayarlar", label: "Ayarlar", icon: "settings" },
  { to: "/yardim", label: "Yardım", icon: "help" },
] as const;

const adminNav = [
  { to: "/yonetim", label: "Yönetim", icon: "admin_panel_settings" },
] as const;

interface SidebarProps {
  mobileOpen?: boolean;
  onClose?: () => void;
}

export function Sidebar({ mobileOpen = false, onClose }: SidebarProps) {
  const { sessionUser } = useRouteContext({ from: "__root__" });

  return (
    <>
    {mobileOpen && (
      <button
        type="button"
        aria-label="Menüyü kapat"
        onClick={onClose}
        className="md:hidden fixed inset-0 z-40 bg-black/40"
      />
    )}
    <aside
      onClick={(event) => {
        if ((event.target as HTMLElement).closest("a")) onClose?.();
      }}
      className={cn(
        "flex-col fixed left-0 top-0 h-screen w-64 bg-surface-lowest border-r border-outline-variant z-50 md:z-40 md:flex",
        mobileOpen ? "flex" : "hidden",
      )}
    >
      <div className="px-6 py-6">
        <Link to="/" aria-label="Ana sayfa" className="hover:opacity-80"><h1 className="text-2xl font-extrabold tracking-tight text-primary">Koç360</h1></Link>
        <p className="mt-1 text-[10px] uppercase tracking-widest text-secondary font-mono">
          Koç Paneli
        </p>
      </div>

      <nav className="flex-1 px-3 space-y-1">
        {primaryNav.map((item) => (
          <Link
            key={item.label}
            to={item.to}
            activeOptions={{ exact: item.to === "/" }}
            className="flex items-center gap-3 px-3 py-2 rounded text-secondary hover:bg-surface-high transition-colors data-[status=active]:bg-primary data-[status=active]:text-primary-foreground"
          >
            <Icon name={item.icon} className="text-[20px]" />
            <span className={cn("text-xs font-mono font-semibold uppercase")}>
              {item.label}
            </span>
          </Link>
        ))}
      </nav>

      <div className="px-3 pb-6 space-y-1">
        {sessionUser?.signedIn && sessionUser.role === "admin" && (
          <>
            {adminNav.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                className="w-full flex items-center gap-3 px-3 py-2 rounded text-secondary hover:bg-surface-high transition-colors"
              >
                <Icon name={item.icon} className="text-[20px]" />
                <span className="text-xs font-mono font-semibold uppercase">{item.label}</span>
              </Link>
            ))}
            <div className="h-px bg-outline-variant my-2" />
          </>
        )}

        {bottomNav.map((item) => (
          <Link
            key={item.label}
            to={item.to}
            className="w-full flex items-center gap-3 px-3 py-2 rounded text-secondary hover:bg-surface-high transition-colors"
          >
            <Icon name={item.icon} className="text-[20px]" />
            <span className="text-xs font-mono font-semibold uppercase">{item.label}</span>
          </Link>
        ))}

        {sessionUser?.signedIn && (
          <div className="mt-4 pt-4 border-t border-outline-variant">
            <p className="text-xs font-medium text-foreground">{sessionUser.name}</p>
            <p className="text-[10px] font-mono uppercase tracking-widest text-secondary">
              {sessionUser.role ? ROLE_LABELS[sessionUser.role] : "Rol atanmamış"}
            </p>
          </div>
        )}
      </div>
    </aside>
    </>
  );
}
