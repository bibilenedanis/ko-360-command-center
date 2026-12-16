import { Link } from "@tanstack/react-router";
import { Icon } from "@/components/icon";
import { UserButton } from "@clerk/tanstack-react-start";

const topNav = [
  { to: "/", label: "Kontrol Merkezi" },
  { to: "/students", label: "Öğrenciler" },
  { to: "/schedule", label: "Takvim" },
  { to: "/raporlar", label: "Raporlar" },
] as const;

interface TopNavigationProps {
  onMenuClick?: () => void;
}

export function TopNavigation({ onMenuClick }: TopNavigationProps) {
  return (
    <header className="fixed top-0 right-0 left-0 md:left-64 z-30 h-16 bg-surface border-b border-outline-variant">
      <div className="h-full px-4 md:px-8 flex items-center justify-between">
        <div className="flex items-center gap-3 md:gap-10">
          <button
            type="button"
            aria-label="Menüyü aç"
            onClick={onMenuClick}
            className="md:hidden p-2 -ml-2 rounded hover:bg-surface-high transition-colors text-primary"
          >
            <Icon name="menu" className="text-[24px]" />
          </button>
          <Link to="/" aria-label="Ana sayfa" className="hover:opacity-80"><span className="text-2xl font-extrabold tracking-tight text-primary">Koç360</span></Link>
          <nav className="hidden lg:flex items-center gap-8">
            {topNav.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                activeOptions={{ exact: item.to === "/" }}
                className="text-xs font-mono font-semibold uppercase text-secondary hover:text-primary transition-colors pb-1 border-b-2 border-transparent data-[status=active]:text-primary data-[status=active]:border-primary"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-4">
          <Link
            to="/schedule"
            search={{} as any}
            aria-label="Takvim"
            className="p-2 rounded-full hover:bg-surface-high transition-colors text-primary"
          >
            <Icon name="calendar_today" className="text-[22px]" />
          </Link>
          <UserButton />
        </div>
      </div>
    </header>
  );
}
