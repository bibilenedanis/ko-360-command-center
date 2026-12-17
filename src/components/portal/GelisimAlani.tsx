import { useEffect, useMemo, useState } from "react";
import type { ExamRecord } from "@/lib/exams/analysis";
import type { Curriculum } from "@/lib/exams/catalog";
import type { StudyPlan } from "@/lib/plans/plan";
import { TOPIC_STATE_LABEL, badges, mapSubjects, streaks, topicMap, type StudiedTopic, type TopicState } from "@/lib/progress/progress";
import { cn } from "@/lib/utils";

const HIDE_KEY = "k360-gelisim-gizli";

const DOT: Record<TopicState, string> = {
  olculmedi: "border-outline-variant bg-surface-lowest",
  eksik: "border-destructive bg-destructive/15",
  calisildi: "border-amber-500 bg-amber-50",
  toparlandi: "border-emerald-600 bg-emerald-600",
};
const TXT: Record<TopicState, string> = {
  olculmedi: "text-on-surface-variant",
  eksik: "text-destructive",
  calisildi: "text-amber-700",
  toparlandi: "text-emerald-700",
};

/** Öğrenci paneli: konu haritası, günlük serisi ve rozetler. Yalnız öğrenci görür; gizlenebilir. */
export function GelisimAlani({ exams, studied, plan, logDates, today, tasksDone, mode = "student", curriculum = "2018" }: {
  /** Konu listesinin programı (öğrencinin sınıfından). */
  curriculum?: Curriculum;
  exams: ExamRecord[];
  studied: StudiedTopic[];
  plan: StudyPlan | null;
  logDates: string[];
  today: string;
  tasksDone: number;
  /** coach: Öğrenci 360'ta koç görünümü (gizleme yok, üçüncü şahıs). */
  mode?: "student" | "coach";
}) {
  const coach = mode === "coach";
  const [hidden, setHidden] = useState(false);
  useEffect(() => { setHidden(localStorage.getItem(HIDE_KEY) === "1"); }, []);
  const toggle = (v: boolean) => { setHidden(v); localStorage.setItem(HIDE_KEY, v ? "1" : "0"); };

  const groups = useMemo(() => mapSubjects(exams, plan?.track ?? null), [exams, plan]);
  const [kindIdx, setKindIdx] = useState(0);
  const group = groups[Math.min(kindIdx, groups.length - 1)];
  const [subject, setSubject] = useState<string | null>(null);
  const activeSubject = group && (subject && group.subjects.includes(subject) ? subject : group.subjects[0]);

  const allNodes = useMemo(
    () => groups.flatMap((g) => g.subjects.flatMap((s) => topicMap(g.kind, s, exams, studied, curriculum))),
    [groups, exams, studied, curriculum],
  );
  const toparlandi = allNodes.filter((n) => n.state === "toparlandi").length;
  const nodes = useMemo(() => (group && activeSubject ? topicMap(group.kind, activeSubject, exams, studied, curriculum) : []), [group, activeSubject, exams, studied, curriculum]);
  const s = streaks(logDates, today);
  const list = badges({ logDates, today, exams, plan, tasksDone, toparlandi });
  const earned = list.filter((b) => b.earned).length;

  if (hidden && !coach) {
    return (
      <button type="button" onClick={() => toggle(false)} className="w-full border border-dashed border-outline-variant px-4 py-2 text-left text-[11px] font-mono uppercase tracking-wider text-on-surface-variant">
        Gelişim alanını göster
      </button>
    );
  }

  const counts = (["toparlandi", "calisildi", "eksik", "olculmedi"] as const).map((k) => [k, nodes.filter((n) => n.state === k).length] as const);

  return (
    <section className="border border-outline-variant bg-surface-lowest">
      <div className="flex items-center justify-between border-b border-outline-variant px-4 py-3">
        <h2 className="text-[11px] font-bold uppercase tracking-[0.08em] text-on-surface-variant">{coach ? "Gelişim haritası" : "Gelişim alanım"}</h2>
        {coach ? <span className="text-[11px] font-mono text-on-surface-variant">Öğrenci de görür</span> : <button type="button" onClick={() => toggle(true)} className="text-[11px] font-mono text-on-surface-variant hover:text-on-surface">Gizle</button>}
      </div>

      <div className="space-y-4 px-4 py-3">
        {/* Seri */}
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-sm text-on-surface">
            {s.current > 0 ? <><span className="text-2xl font-semibold tabular-nums">{s.current}</span> gün üst üste günlük {coach ? "girdi" : "girdin"}</> : coach ? "Şu an aktif günlük serisi yok." : "Bugün günlüğünü girerek serini başlat."}
          </p>
          {s.best > 0 && <span className="shrink-0 text-[11px] font-mono text-on-surface-variant">En uzun: {s.best} gün</span>}
        </div>

        {/* Rozetler */}
        <div>
          <p className="mb-2 text-[11px] font-mono uppercase tracking-wider text-on-surface-variant">Rozetler · {earned}/{list.length}</p>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {list.map((b) => (
              <li key={b.id} className={cn("border px-2.5 py-2", b.earned ? "border-primary bg-primary/5" : "border-outline-variant opacity-60")}>
                <p className={cn("text-[13px] font-medium", b.earned ? "text-on-surface" : "text-on-surface-variant")}>{b.earned ? "★ " : ""}{b.title}</p>
                <p className="text-[11px] leading-snug text-on-surface-variant">{b.earned ? "Kazanıldı" : b.how}</p>
              </li>
            ))}
          </ul>
        </div>

        {/* Konu haritası */}
        <div>
          <p className="mb-2 text-[11px] font-mono uppercase tracking-wider text-on-surface-variant">Konu haritası</p>
          {!group ? (
            <p className="text-sm text-on-surface-variant">{coach ? "Deneme girilip konular onaylanınca harita dolmaya başlar." : "İlk denemeni girip koçun konuları onaylayınca haritan dolmaya başlar."}</p>
          ) : (
            <>
              {groups.length > 1 && (
                <div className="mb-2 flex gap-2">
                  {groups.map((g, i) => (
                    <button key={g.kind} type="button" onClick={() => { setKindIdx(i); setSubject(null); }} className={cn("border px-2.5 py-1 text-[11px] font-mono", g === group ? "border-primary bg-primary text-on-primary" : "border-outline-variant text-on-surface-variant")}>{g.kind}</button>
                  ))}
                </div>
              )}
              <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1">
                {group.subjects.map((sub) => (
                  <button key={sub} type="button" onClick={() => setSubject(sub)} className={cn("shrink-0 border px-2.5 py-1 text-[12px]", sub === activeSubject ? "border-on-surface text-on-surface font-medium" : "border-outline-variant text-on-surface-variant")}>{sub}</button>
                ))}
              </div>
              <p className="mb-3 text-[11px] text-on-surface-variant">
                {counts.filter(([, n]) => n > 0).map(([k, n]) => `${n} ${TOPIC_STATE_LABEL[k].toLocaleLowerCase("tr-TR")}`).join(" · ")}
              </p>
              <ol className="relative">
                {nodes.map((n, i) => (
                  <li key={n.topic} className="relative flex gap-3 pb-3 last:pb-0">
                    {i < nodes.length - 1 && <span aria-hidden className="absolute left-[9px] top-5 h-[calc(100%-12px)] w-px bg-outline-variant" />}
                    <span aria-hidden className={cn("relative z-[1] mt-0.5 flex h-[19px] w-[19px] shrink-0 items-center justify-center rounded-full border-2 text-[10px] text-white", DOT[n.state])}>
                      {n.state === "toparlandi" ? "✓" : ""}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm text-on-surface">{n.topic}</p>
                      <p className={cn("text-[11px]", TXT[n.state])}>
                        <span className="font-mono">{TOPIC_STATE_LABEL[n.state]}</span>
                        {n.state !== "olculmedi" && <span className="text-on-surface-variant"> · {n.why}</span>}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
              <p className="mt-3 text-[11px] text-on-surface-variant">Konular müfredat sırasıyla dizilir. Durumlar {coach ? "onaylı" : "koçunun onayladığı"} deneme konularından ve programda tamamlananlardan hesaplanır; puan veya yüzde tahmin edilmez.</p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
