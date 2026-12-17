import { useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { toast } from "sonner";
import { byDate, TOPIC_SOURCE_LABEL, type ExamAnalysis, type ExamRecord, type KindAnalysis } from "@/lib/exams/analysis";
import { approveExamTopics, deleteExam } from "@/lib/exams/exams.server";
import { calcNet, subjectDef, type Curriculum } from "@/lib/exams/catalog";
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
  const W = 420, H = 160, P = 24;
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
          <p className="mt-2 text-[11px] text-on-surface-variant">Son 5 denemede koçun onayladığı eksik konu sayısı.</p>
        </>
      ) : (
        <p className="text-sm text-on-surface-variant">Henüz onaylı eksik konu yok. Konular karneden, şablondan veya soru fotoğrafından gelir; koç onaylayınca burada çıkar.</p>
      )}
    </Section>
  );
}

/** Koç: öğrencinin girdiği konu önerilerini seçer, gerekirse listeden ekler ve onaylar. */
function TopicApproval({ exam, curriculum }: { exam: ExamRecord; curriculum: Curriculum }) {
  const router = useRouter();
  const [sel, setSel] = useState<Record<string, string[]>>(() =>
    Object.fromEntries(exam.rows.map((r) => [r.s, [...(r.t ?? []), ...(r.p ?? []).map((x) => x.t)]])),
  );
  const [busy, setBusy] = useState(false);
  const toggle = (s: string, t: string) => setSel((prev) => ({ ...prev, [s]: prev[s].includes(t) ? prev[s].filter((x) => x !== t) : [...prev[s], t] }));
  const rows = exam.rows.filter((r) => (r.p?.length ?? 0) > 0 || (r.u?.length ?? 0) > 0);
  return (
    <div className="mt-2 space-y-2 border border-amber-300 bg-amber-50 p-3">
      <p className="text-[12px] font-semibold text-amber-900">Konu önerileri onay bekliyor</p>
      {rows.map((r) => {
        const def = subjectDef(exam.kind, r.s, curriculum);
        const all = [...(r.t ?? []), ...(r.p ?? []).map((x) => x.t)];
        const extra = sel[r.s].filter((t) => !all.includes(t));
        return (
          <div key={r.s} className="space-y-1">
            <p className="text-[12px] text-on-surface">{r.s}</p>
            <div className="flex flex-wrap gap-1.5">
              {[...all, ...extra].map((t) => {
                const on = sel[r.s].includes(t);
                const k = r.p?.find((x) => x.t === t)?.k;
                return (
                  <button key={t} type="button" aria-pressed={on} onClick={() => toggle(r.s, t)}
                    className={cn("border px-2 py-0.5 text-[11px]", on ? "border-primary bg-primary text-on-primary" : "border-outline-variant text-on-surface-variant line-through")}>
                    {t}{k ? ` · ${TOPIC_SOURCE_LABEL[k]}` : ""}
                  </button>
                );
              })}
            </div>
            {r.u?.length ? <p className="text-[11px] text-on-surface-variant">Karnede eşleşmeyen: {r.u.join(", ")}</p> : null}
            {def && (
              <select aria-label={`${r.s} konu ekle`} value="" onChange={(e) => e.target.value && toggle(r.s, e.target.value)}
                className="w-full border border-outline-variant bg-surface-lowest px-2 py-1 text-[12px]">
                <option value="">+ Listeden konu ekle</option>
                {def.topics.filter((t) => !sel[r.s].includes(t)).map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            )}
          </div>
        );
      })}
      <button type="button" disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await approveExamTopics({ data: { examId: exam.id, rows: Object.entries(sel).map(([s, t]) => ({ s, t })) } });
            toast.success("Konular onaylandı; analize eklendi.");
            void router.invalidate();
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Onaylanamadı.");
          } finally {
            setBusy(false);
          }
        }}
        className="w-full bg-primary px-3 py-2 text-[12px] font-mono font-semibold text-on-primary disabled:opacity-50">
        {busy ? "Kaydediliyor…" : "Seçili konuları onayla"}
      </button>
    </div>
  );
}

function ExamList({ exams, canDelete, canApprove, curriculum }: { exams: ExamRecord[]; canDelete: (e: ExamRecord) => boolean; canApprove: boolean; curriculum: Curriculum }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  return (
    <Section title="Deneme geçmişi" right={<span className="text-[11px] font-mono text-on-surface-variant">{exams.length}</span>}>
      <ul className="divide-y divide-[color:var(--outline-variant)]">
        {exams.map((e) => (
          <li key={e.id} className="py-2">
            <details>
              <summary className="flex cursor-pointer items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 truncate text-on-surface">
                  {e.title}
                  {e.pending && <span className="ml-2 border border-amber-400 bg-amber-50 px-1.5 py-0.5 text-[10px] font-mono text-amber-900">{canApprove ? "Konu onayı bekliyor" : "Koç onayı bekliyor"}</span>}
                </span>
                <span className="shrink-0 font-mono text-[12px] tabular-nums text-on-surface-variant">
                  {e.kind} · {fmt(e.net)}/{e.totalQuestions}{e.date ? ` · ${formatShortDateTR(e.date)}` : ""}
                </span>
              </summary>
              <ul className="mt-2 space-y-1 text-xs text-on-surface-variant">
                {e.rows.map((r) => (
                  <li key={r.s}>
                    <span className="text-on-surface">{r.s}</span>: {r.d} D, {r.y} Y, {r.q - r.d - r.y} B → {fmt(calcNet(e.kind, r.d, r.y))} net
                    {r.t?.length ? <span> · eksik: {r.t.join(", ")}</span> : null}
                    {!canApprove && r.p?.length ? <span> · onay bekleyen: {r.p.map((x) => x.t).join(", ")}</span> : null}
                  </li>
                ))}
                <li className="pt-1">{e.enteredBy === "Student" ? "Öğrenci girdi" : "Koç girdi"}</li>
              </ul>
              {canApprove && e.pending && <TopicApproval exam={e} curriculum={curriculum} />}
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

export function ExamAnalysisPanel({ exams, analysis, canDelete, canApprove = false, curriculum = "2018" }: { exams: ExamRecord[]; analysis: ExamAnalysis; canDelete: (e: ExamRecord) => boolean; canApprove?: boolean; curriculum?: Curriculum }) {
  if (!exams.length) {
    return (
      <Section title="Deneme analizi">
        <p className="text-sm text-on-surface-variant">Henüz ders bazlı deneme girilmedi. Deneme eklenince net trendi, ders başarısı ve konu eksikleri burada görünür.</p>
      </Section>
    );
  }
  const sorted = [...exams].sort((a, b) => byDate(b, a));
  return (
    <div className="space-y-4">
      {analysis.kinds.map((k) => <KindBlock key={k.kind} k={k} />)}
      <TopicGaps analysis={analysis} />
      {canApprove && sorted.some((e) => e.pending) && (
        <p className="border border-amber-300 bg-amber-50 px-3 py-2 text-[12px] text-amber-900">
          {sorted.filter((e) => e.pending).length} denemede öğrencinin konu önerisi onay bekliyor. Deneme geçmişinde ilgili denemeyi açın.
        </p>
      )}
      <ExamList exams={sorted} canDelete={canDelete} canApprove={canApprove} curriculum={curriculum} />
    </div>
  );
}
