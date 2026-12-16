import type { StudentProfileRecord } from "@/lib/students/profile.server";
import { Icon } from "@/components/icon";
import { cn } from "@/lib/utils";
import { PanelHeader } from "./PanelHeader";
import { formatDayTR, formatMonthTR, localizeEnum } from "@/lib/ui/labels";
import { Link } from "@tanstack/react-router";

interface SessionsTabProps {
  sessions: StudentProfileRecord[];
}

function isUpcoming(date: string | null): boolean {
  if (!date) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return new Date(date) >= today;
}

export function SessionsTab({ sessions }: SessionsTabProps) {
  const upcoming = sessions
    .filter((s) => isUpcoming(s.date))
    .sort((a, b) => {
      if (!a.date || !b.date) return 0;
      return new Date(a.date).getTime() - new Date(b.date).getTime();
    });

  const past = sessions
    .filter((s) => s.date && !isUpcoming(s.date))
    .sort((a, b) => {
      if (!a.date || !b.date) return 0;
      return new Date(b.date).getTime() - new Date(a.date).getTime();
    });

  const noDate = sessions.filter((s) => !s.date);

  const hasAny = sessions.length > 0;

  return (
    <section className="border border-outline-variant bg-surface-lowest">
      <PanelHeader title="Görüşmeler" count={sessions.length} />

      {hasAny ? (
        <div className="divide-y divide-[color:var(--outline-variant)]">
          {upcoming.length > 0 && (
            <>
              <div className="px-5 py-2.5 text-[11px] font-bold uppercase tracking-[0.08em] text-on-surface-variant bg-surface-low">
                Yaklaşan
              </div>
              {upcoming.map((item) => (
                <Link
                  key={item.id}
                  to="/sessions/$sessionId"
                  params={{ sessionId: item.id }}
                  className={cn(
                    "flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-surface-low",
                  )}
                >
                  {item.date ? (
                    <div className="flex w-12 shrink-0 flex-col items-center border border-outline-variant bg-surface-high px-1 py-1">
                      <span className="text-[9px] font-mono uppercase text-on-surface-variant">
                        {formatMonthTR(item.date)}
                      </span>
                      <span className="text-sm font-bold leading-tight text-on-surface">
                        {formatDayTR(item.date)}
                      </span>
                    </div>
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center border border-outline-variant bg-surface-high">
                      <Icon
                        name="event"
                        className="text-[18px] text-on-surface-variant"
                      />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium leading-snug text-on-surface">
                      {item.title}
                    </p>
                    {item.detail && (
                      <p className="mt-0.5 text-[11px] text-on-surface-variant">
                        {localizeEnum(item.detail)}
                      </p>
                    )}
                  </div>
                  <span className="shrink-0 text-[10px] font-mono font-semibold uppercase tracking-wider text-on-surface">
                    Yaklaşan
                  </span>
                  <Icon
                    name="chevron_right"
                    className="shrink-0 text-[16px] text-on-surface-variant"
                  />
                </Link>
              ))}
            </>
          )}

          {past.length > 0 && (
            <>
              <div className="px-5 py-2.5 text-[11px] font-bold uppercase tracking-[0.08em] text-on-surface-variant bg-surface-low">
                Geçmiş
              </div>
              {past.map((item) => (
                <Link
                  key={item.id}
                  to="/sessions/$sessionId"
                  params={{ sessionId: item.id }}
                  className={cn(
                    "flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-surface-low",
                    "opacity-60",
                  )}
                >
                  {item.date ? (
                    <div className="flex w-12 shrink-0 flex-col items-center border border-outline-variant bg-surface-high px-1 py-1">
                      <span className="text-[9px] font-mono uppercase text-on-surface-variant">
                        {formatMonthTR(item.date)}
                      </span>
                      <span className="text-sm font-bold leading-tight text-on-surface">
                        {formatDayTR(item.date)}
                      </span>
                    </div>
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center border border-outline-variant bg-surface-high">
                      <Icon
                        name="event"
                        className="text-[18px] text-on-surface-variant"
                      />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium leading-snug text-on-surface">
                      {item.title}
                    </p>
                    {item.detail && (
                      <p className="mt-0.5 text-[11px] text-on-surface-variant">
                        {localizeEnum(item.detail)}
                      </p>
                    )}
                  </div>
                  <Icon
                    name="chevron_right"
                    className="shrink-0 text-[16px] text-on-surface-variant"
                  />
                </Link>
              ))}
            </>
          )}

          {noDate.length > 0 && (
            <>
              <div className="px-5 py-2.5 text-[11px] font-bold uppercase tracking-[0.08em] text-on-surface-variant bg-surface-low">
                Tarihsiz
              </div>
              {noDate.map((item) => (
                <Link
                  key={item.id}
                  to="/sessions/$sessionId"
                  params={{ sessionId: item.id }}
                  className={cn(
                    "flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-surface-low",
                    "opacity-60",
                  )}
                >
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center border border-outline-variant bg-surface-high">
                    <Icon
                      name="event"
                      className="text-[18px] text-on-surface-variant"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium leading-snug text-on-surface">
                      {item.title}
                    </p>
                    {item.detail && (
                      <p className="mt-0.5 text-[11px] text-on-surface-variant">
                        {localizeEnum(item.detail)}
                      </p>
                    )}
                  </div>
                  <Icon
                    name="chevron_right"
                    className="shrink-0 text-[16px] text-on-surface-variant"
                  />
                </Link>
              ))}
            </>
          )}
        </div>
      ) : (
        <p className="px-5 py-5 text-sm text-on-surface-variant">
          Henüz görüşme yok.
        </p>
      )}
    </section>
  );
}
