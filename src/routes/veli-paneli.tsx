import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { getParentPortal } from "@/lib/portal/portal.server";
import { PortalShell, Card, Stat, Empty, ProgressBar } from "@/components/portal/PortalShell";
import { formatShortDateTR, formatDateTR, localizeEnum, localizeSessionType } from "@/lib/ui/labels";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/veli-paneli")({
  head: () => ({ meta: [{ title: "Veli Paneli — Koç360" }] }),
  loader: () => getParentPortal(),
  component: VeliPage,
  errorComponent: ({ error }) => (
    <div className="mx-auto max-w-md p-8 text-center text-sm text-on-surface-variant">{(error as Error).message}</div>
  ),
});

type Data = Awaited<ReturnType<typeof getParentPortal>>;

function VeliPage() {
  const d = Route.useLoaderData() as Data;
  const [i, setI] = useState(0);
  const c = d.children[i];

  return (
    <PortalShell title="Veli Paneli" userName={d.userName} largeText>
      {d.children.length > 1 && (
        <div className="flex gap-2 overflow-x-auto">
          {d.children.map((ch, k) => (
            <button key={ch.student.id} onClick={() => setI(k)} className={cn("whitespace-nowrap border px-3 py-2 text-base", k === i ? "border-primary bg-primary text-on-primary" : "border-outline-variant bg-surface-lowest text-on-surface")}>
              {ch.student.name}
            </button>
          ))}
        </div>
      )}
      {c && (
        <>
          <div>
            <h1 className="text-3xl font-semibold text-on-surface">{c.student.name}</h1>
            <p className="mt-2 text-base leading-7 text-on-surface-variant">Son 7 günün özeti. Ayrıntılı değerlendirmeler koçun paylaştığı raporlarda.</p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Bu hafta görev" value={`${c.week.tasksDone}/${c.week.tasksTotal}`} largeText />
            <Stat label="Gecikmiş görev" value={c.week.overdue} tone={c.week.overdue ? "danger" : undefined} largeText />
            <Stat label="7 gün çalışma" value={`${c.week.minutes} dk`} largeText />
            <Stat label="Günlük girilen gün" value={`${c.week.logDays}/7`} largeText />
          </div>

          <Card title="Raporlar" largeText>
            {c.reports.length ? (
              <ul className="divide-y divide-[color:var(--outline-variant)]">
                {c.reports.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="text-base font-medium text-on-surface">{r.title.replace(/^.*?–\s*/, "")}</p>
                      {r.periodStart && <p className="text-sm font-mono text-on-surface-variant">{formatDateTR(r.periodStart)} – {formatDateTR(r.periodEnd)}</p>}
                    </div>
                    <a href={r.url} className="shrink-0 border border-outline-variant px-3 py-2 text-sm font-mono font-semibold uppercase tracking-wider text-on-surface hover:bg-surface-high">Aç</a>
                  </li>
                ))}
              </ul>
            ) : <Empty largeText>Koç henüz rapor paylaşmadı.</Empty>}
          </Card>

          <Card title="Hedefler" largeText>
            {c.goals.length ? (
              <ul className="space-y-3">
                {c.goals.map((g) => (
                  <li key={g.id}>
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="text-base font-medium text-on-surface">{g.title}</p>
                      <span className="shrink-0 text-sm font-mono text-on-surface-variant">{localizeEnum(g.status)}</span>
                    </div>
                    <ProgressBar value={g.progress} largeText />
                  </li>
                ))}
              </ul>
            ) : <Empty largeText>Henüz hedef yok.</Empty>}
          </Card>

          <Card title="Yaklaşan görüşmeler" largeText>
            {c.upcomingSessions.length ? (
              <ul className="space-y-2">
                {c.upcomingSessions.map((s) => (
                  <li key={s.id} className="flex justify-between gap-3 text-sm">
                    <span className="text-base text-on-surface">{localizeSessionType(s.detail) || "Görüşme"}</span>
                    <span className="font-mono text-sm text-on-surface-variant">{formatShortDateTR(s.date!)}</span>
                  </li>
                ))}
              </ul>
            ) : <Empty largeText>Planlı görüşme yok.</Empty>}
          </Card>

          <Card title="Son denemeler" largeText>
            {c.recentAssessments.length ? (
              <ul className="space-y-2">
                {c.recentAssessments.map((a) => (
                  <li key={a.id} className="flex justify-between gap-3 text-sm">
                    <span className="text-base text-on-surface">{a.title}</span>
                    <span className="font-mono text-sm text-on-surface-variant">{a.detail ?? ""}{a.date ? ` · ${formatShortDateTR(a.date)}` : ""}</span>
                  </li>
                ))}
              </ul>
            ) : <Empty largeText>Henüz deneme sonucu yok.</Empty>}
          </Card>
        </>
      )}
    </PortalShell>
  );
}
