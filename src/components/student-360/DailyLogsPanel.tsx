import { PanelHeader } from "./PanelHeader";
import { MOOD_LABELS } from "@/components/portal/PortalShell";
import { formatShortDateTR } from "@/lib/ui/labels";
import type { DailyLog } from "@/lib/portal/daily-logs.server";

/** Öğrencinin kendi panelinden girdiği günlük çalışma kayıtları (koç görünümü). */
export function DailyLogsPanel({ items }: { items: DailyLog[] }) {
  const week = items.filter((l) => l.date >= new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10));
  const minutes = week.reduce((a, l) => a + (l.minutes ?? 0), 0);
  return (
    <section className="border border-outline-variant bg-surface-lowest">
      <PanelHeader title="Öğrenci günlüğü" count={items.length} badge={week.length ? { label: `7 günde ${minutes} dk`, tone: "warning" } : undefined} />
      {items.length ? (
        <ul className="divide-y divide-[color:var(--outline-variant)]">
          {items.slice(0, 7).map((l) => (
            <li key={l.id} className="px-5 py-2.5 text-sm">
              <div className="flex justify-between gap-3">
                <span className="font-medium text-on-surface">{formatShortDateTR(l.date)}</span>
                <span className="font-mono text-[12px] text-on-surface-variant">{[l.minutes != null ? `${l.minutes} dk` : null, l.questions != null ? `${l.questions} soru` : null, l.mood ? MOOD_LABELS[l.mood] : null].filter(Boolean).join(" · ")}</span>
              </div>
              {(l.subjects || l.note) && <p className="mt-0.5 text-xs text-on-surface-variant">{[l.subjects, l.note].filter(Boolean).join(" — ")}</p>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-5 py-4 text-sm text-on-surface-variant">Öğrenci henüz günlük girmedi. Öğrenciyi davet ettiğinizde kendi panelinden girebilir.</p>
      )}
    </section>
  );
}
