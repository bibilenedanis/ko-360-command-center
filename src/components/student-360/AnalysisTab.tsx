import type { StudentProfileRecord } from "@/lib/students/profile.server";
import { PanelHeader } from "./PanelHeader";
import { formatDateTR, localizeEnum } from "@/lib/ui/labels";
import { cn } from "@/lib/utils";

interface AnalysisTabProps {
  assessments: StudentProfileRecord[];
}

function getProgress(item: StudentProfileRecord): number | null {
  if (typeof item.progress === "number" && item.progress >= 0) {
    return Math.min(100, Math.max(0, item.progress));
  }
  return null;
}

function parseScoreDetail(detail: string | null): { score: number; max: number } | null {
  if (!detail) return null;
  const parts = detail.split("/");
  if (parts.length !== 2) return null;
  const score = Number(parts[0].trim());
  const max = Number(parts[1].trim());
  if (Number.isNaN(score) || Number.isNaN(max) || max <= 0) return null;
  return { score, max };
}

function computePercentage(item: StudentProfileRecord): number | null {
  const progress = getProgress(item);
  if (progress !== null) return progress;
  const parsed = parseScoreDetail(item.detail);
  if (parsed) {
    return Math.round((parsed.score / parsed.max) * 100);
  }
  return null;
}

export function AnalysisTab({ assessments }: AnalysisTabProps) {
  const sorted = [...assessments].sort((a, b) => {
    const da = a.date ? new Date(a.date).getTime() : -Infinity;
    const db = b.date ? new Date(b.date).getTime() : -Infinity;
    return da - db;
  });

  const withPercentage = sorted
    .map((item) => ({ item, pct: computePercentage(item) }))
    .filter(({ pct }) => pct !== null) as { item: StudentProfileRecord; pct: number }[];

  const count = assessments.length;
  const lastPct = withPercentage.length > 0 ? withPercentage[withPercentage.length - 1].pct : null;
  let diffText: string | null = null;
  if (withPercentage.length >= 2) {
    const first = withPercentage[0].pct;
    const last = withPercentage[withPercentage.length - 1].pct;
    const diff = last - first;
    diffText = diff >= 0 ? `+${diff} puan` : `${diff} puan`;
  }

  return (
    <section className="border border-outline-variant bg-surface-lowest">
      <PanelHeader title="Analiz" count={count} />

      {(count > 0 || lastPct !== null || diffText) && (
        <div className="px-5 py-3.5 border-b border-outline-variant bg-surface-low grid grid-cols-1 sm:grid-cols-3 gap-4 text-center">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-on-surface-variant">
              Değerlendirme Sayısı
            </p>
            <p className="text-2xl font-bold tabular-nums text-on-surface">{count}</p>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-on-surface-variant">
              Son Değerlendirme
            </p>
            <p className="text-2xl font-bold tabular-nums text-on-surface">
              {lastPct !== null ? `${lastPct}%` : "—"}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-on-surface-variant">
              Değişim (İlk→Son)
            </p>
            <p className="text-2xl font-bold tabular-nums text-on-surface">
              {diffText ?? "—"}
            </p>
          </div>
        </div>
      )}

      {count > 0 ? (
        <div className="divide-y divide-[color:var(--outline-variant)]">
          {sorted.map((item) => {
            const pct = computePercentage(item);
            const showBar = pct !== null;
            return (
              <div key={item.id} className="px-5 py-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium leading-snug text-on-surface">
                      {item.title}
                    </p>
                    {item.date && (
                      <p className="mt-0.5 text-[11px] text-on-surface-variant">
                        {formatDateTR(item.date)}
                      </p>
                    )}
                  </div>
                  {item.status && (
                    <span className="shrink-0 border border-outline-variant bg-surface-high px-2 py-0.5 text-[10px] font-mono font-semibold uppercase tracking-wider text-on-surface">
                      {localizeEnum(item.status)}
                    </span>
                  )}
                </div>
                {(item.detail || showBar) && (
                  <div className="mt-2 flex items-center gap-3">
                    {item.detail && (
                      <span className="font-mono font-semibold text-on-surface">
                        {item.detail}
                      </span>
                    )}
                    {showBar && (
                      <div className="flex-1 h-2 bg-surface-high rounded-full overflow-hidden" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`İlerleme ${pct}%`}>
                        <div
                          className="h-full bg-primary transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    )}
                    {showBar && (
                      <span className="shrink-0 text-[11px] font-mono tabular-nums text-on-surface-variant">
                        %{pct}
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <p className="px-5 py-5 text-sm text-on-surface-variant">
          Henüz değerlendirme yok.
        </p>
      )}
    </section>
  );
}
