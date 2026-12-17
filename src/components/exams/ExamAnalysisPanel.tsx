import { useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { toast } from "sonner";
import type { ExamAnalysis, ExamRecord, KindAnalysis } from "@/lib/exams/analysis";
import { deleteExam } from "@/lib/exams/exams.server";
import { calcNet } from "@/lib/exams/catalog";
import { formatShortDateTR } from "@/lib/ui/labels";
import { cn } from "@/lib/utils";

const fmt = (n: number) => n.toLocaleString("tr-TR", { maximumFractionDigits: 2 });
const sign = (n: number) => (n > 0 ? `+${fmt(n)}` : fmt(n));

function Section({ title, right, children }: { title: string; right?: React.ReactNode; children: React.ReactNode }) {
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

function Delta({ v }: { v: number | null }) {
  if (v === null) return <span className="text-on-surface-variant">—</span>;
  return <span className={cn("tabular-nums", v > 0 ? "text-emerald-700" : v < 0 ? "text-destructive" : "text-on-surface-variant")}>{sign(v)}</span>;
}

/** Toplam net çizgisi (yalnız girilen denemeler). */
function NetChart({ k }: { k: KindAnalysis }) {
  const pts = k.series;
  if (pts.length < 2) return <p className="text-xs text-on-surface-variant">Grafik için en az 2 {k.kind} denemesi gerekli.</p>;
  const W = 600, H = 160, P = 28;
  const max = Math.max(...pts.map((p) => p.totalQuestions), ...pts.map((p) => p.net));
  const min = Math.min(0, ...pts.map((p) => p.net));
  const x = (i: number) => P + (i * (W - 2 * P)) / (pts.length - 1);
  const y = (v: number) => H - P - ((v - min) / (max - min || 1)) * (H - 2 * P);
  const d = pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.net).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-40 w-full" role="img" aria-label={`${k.kind} toplam net grafiği`}>
      <line x1={P} x2={W - P} y1={y(0)} y2={y(0)} stroke="currentColor" className="text-outline-variant" strokeWidth={1} />
      <path d={d} fill="none" stroke="currentColor" className="text-primary" strokeWidth={2.5} />
      {pts.map((p, i) => (
        <g key={p.id}>
          <circle cx={x(i)} cy={y(p.net)} r={4} className="fill-primary" />
          <text x={x(i)} y={y(p.net) - 9} textAnchor="middle" className="fill-on-surface text-[11px] font-mono">{fmt(p.net)}</text>
          {p.date && <text x={x(i)} y={H - 8} textAnchor="middle" className="fill-on-surface-variant text-[10px] font-mono">{formatShortDateTR(p.date)}</text>}
        </g>
      ))}
    </svg>
  );
}

function KindBlock({ k }: { k: KindAnalysis }) {
  const last = k.series[k.series.length - 1];
  return (
    <Section title={`${k.kind} denemeleri`} right={<span className="text-[11px] font-mono text-on-surface-variant">{k.series.length} deneme</span>}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Mini label="Son net" value={`${fmt(k.lastNet)}/${last.totalQuestions}`} />
        <Mini label="Öncekine göre" value={<Delta v={k.delta} />} />
        <Mini label={`Son ${Math.min(5, k.series.length)} ortalama`} value={fmt(k.avgNet)} />
        <Mini label="En iyi" value={fmt(k.bestNet)} />
      </div>
      <div className="mt-3"><NetChart k={k} /></div>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[10px] font-mono uppercase tracking-wider text-on-surface-variant">
              <th className="py-1.5 pr-2 font-normal">Ders</th>
              <th className="py-1.5 pr-2 text-right font-normal">Son net</th>
              <th className="py-1.5 pr-2 text-right font-normal">Başarı</th>
              <th className="py-1.5 pr-2 text-right font-normal">Değişim</th>
              <th className="py-1.5 text-right font-normal">Ortalama</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[color:var(--outline-variant)]">
            {k.subjects.map((s) => (
              <tr key={s.subject}>
                <td className="py-1.5 pr-2 text-on-surface">{s.subject}</td>
                <td className="py-1.5 pr-2 text-right font-mono tabular-nums">{fmt(s.last)}/{s.questions}</td>
                <td className="py-1.5 pr-2 text-right font-mono tabular-nums">%{s.ratePct}</td>
                <td className="py-1.5 pr-2 text-right font-mono"><Delta v={s.delta} /></td>
                <td className="py-1.5 text-right font-mono tabular-nums">{fmt(s.avg)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-1 text-[11px] text-on-surface-variant">Dersler başarı oranına göre zayıftan güçlüye sıralı. Ortalama son 5 denemeden.</p>
      </div>
    </Section>
  );
}

function Mini({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="border border-outline-variant px-3 py-2">
      <p className="text-[10px] font-mono uppercase tracking-wider text-on-surface-variant">{label}</p>
      <p className="mt-0.5 text-lg font-semibold tabular-nums text-on-surface">{value}</p>
    </div>
  );
}

export function TopicGaps({ analysis, limit = 12 }: { analysis: ExamAnalysis; limit?: number }) {
  const gaps = analysis.topicGaps.slice(0, limit);
  return (
    <Section title="Konu eksikleri">
      {gaps.length ? (
        <>
          <ul className="divide-y divide-[color:var(--outline-variant)]">
            {gaps.map((g) => (
              <li key={`${g.kind}-${g.subject}-${g.topic}`} className="flex items-baseline justify-between gap-3 py-1.5 text-sm">
                <span className="min-w-0">
                  <span className="text-on-surface">{g.topic}</span>
                  <span className="text-on-surface-variant"> · {g.kind} {g.subject}</span>
                </span>
                <span className={cn("shrink-0 font-mono text-[12px] tabular-nums", g.count >= 2 ? "text-destructive" : "text-on-surface-variant")}>
                  {g.count}/{g.exams} denemede
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] text-on-surface-variant">Son 5 denemede yanlış yapılan konu olarak işaretlenme sayısı.</p>
        </>
      ) : (
        <p className="text-sm text-on-surface-variant">Henüz eksik konu işaretlenmemiş. Deneme girerken her ders için "Eksik konular" seçilirse burada çıkar.</p>
      )}
    </Section>
  );
}

function ExamList({ exams, canDelete }: { exams: ExamRecord[]; canDelete: (e: ExamRecord) => boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  return (
    <Section title="Deneme geçmişi" right={<span className="text-[11px] font-mono text-on-surface-variant">{exams.length}</span>}>
      <ul className="divide-y divide-[color:var(--outline-variant)]">
        {exams.map((e) => (
          <li key={e.id} className="py-2">
            <details>
              <summary className="flex cursor-pointer items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 truncate text-on-surface">{e.title}</span>
                <span className="shrink-0 font-mono text-[12px] tabular-nums text-on-surface-variant">
                  {e.kind} · {fmt(e.net)}/{e.totalQuestions}{e.date ? ` · ${formatShortDateTR(e.date)}` : ""}
                </span>
              </summary>
              <ul className="mt-2 space-y-1 text-xs text-on-surface-variant">
                {e.rows.map((r) => (
                  <li key={r.s}>
                    <span className="text-on-surface">{r.s}</span>: {r.d} D, {r.y} Y, {r.q - r.d - r.y} B → {fmt(calcNet(e.kind, r.d, r.y))} net
                    {r.t?.length ? <span> · eksik: {r.t.join(", ")}</span> : null}
                  </li>
                ))}
                <li className="pt-1">{e.enteredBy === "Student" ? "Öğrenci girdi" : "Koç girdi"}</li>
              </ul>
              {canDelete(e) && (
                <button
                  type="button"
                  disabled={busy === e.id}
                  onClick={async () => {
                    if (!confirm("Bu deneme silinsin mi?")) return;
                    setBusy(e.id);
                    try {
                      await deleteExam({ data: { examId: e.id } });
                      toast.success("Deneme silindi.");
                      void router.invalidate();
                    } catch (err) {
                      toast.error(err instanceof Error ? err.message : "Silinemedi.");
                    } finally {
                      setBusy(null);
                    }
                  }}
                  className="mt-2 text-[11px] font-mono text-destructive disabled:opacity-50"
                >
                  Sil
                </button>
              )}
            </details>
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function ExamAnalysisPanel({ exams, analysis, canDelete }: { exams: ExamRecord[]; analysis: ExamAnalysis; canDelete: (e: ExamRecord) => boolean }) {
  if (!exams.length) {
    return (
      <Section title="Deneme analizi">
        <p className="text-sm text-on-surface-variant">Henüz ders bazlı deneme girilmedi. Deneme eklenince net trendi, ders başarısı ve konu eksikleri burada görünür.</p>
      </Section>
    );
  }
  const sorted = [...exams].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  return (
    <div className="space-y-4">
      {analysis.kinds.map((k) => <KindBlock key={k.kind} k={k} />)}
      <TopicGaps analysis={analysis} />
      <ExamList exams={sorted} canDelete={canDelete} />
    </div>
  );
}
