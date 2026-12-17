/**
 * Öğrenci gelişim alanı: konu haritası, günlük serisi ve rozetler.
 * Kural: yalnız gerçek kayıtlardan hesaplanır; yüzde veya puan uydurulmaz.
 * Konu sırası kataloğdaki (MEB yıllık plan / ÖSYM kılavuzu) sıradır; dallanma uydurulmaz.
 */
import { EXAM_CATALOG, catalog, type Curriculum, type ExamKind } from "@/lib/exams/catalog";
import { byDate, type ExamRecord } from "@/lib/exams/analysis";
import { completion, mondayOf, type StudyPlan } from "@/lib/plans/plan";

export type TopicState = "olculmedi" | "eksik" | "calisildi" | "toparlandi";

export const TOPIC_STATE_LABEL: Record<TopicState, string> = {
  olculmedi: "Henüz ölçülmedi",
  eksik: "Eksik",
  calisildi: "Çalışıldı",
  toparlandi: "Toparlandı",
};

/** Programda tamamlanan bir konu maddesi. */
export interface StudiedTopic {
  s: string;
  k: string;
  weekStart: string;
}

export function studiedTopics(plans: StudyPlan[]): StudiedTopic[] {
  const out: StudiedTopic[] = [];
  for (const pl of plans) {
    if (pl.status !== "Approved") continue;
    for (const i of pl.items) if (i.done && i.k) out.push({ s: i.s, k: i.k, weekStart: pl.weekStart });
  }
  return out;
}

export interface TopicNode {
  topic: string;
  state: TopicState;
  /** Öğrenciye gösterilen kısa gerekçe. */
  why: string;
}

/** İki işaretli denemede üst üste yanlış işaretlenmezse "toparlandı" sayılır. */
const CLEAN_AFTER = 2;

export function topicMap(kind: ExamKind, subject: string, exams: ExamRecord[], studied: StudiedTopic[], cur: Curriculum = "2018"): TopicNode[] {
  const def = catalog(kind, cur).find((s) => s.name === subject);
  if (!def) return [];
  // Yalnız bu derste koçun konu onayladığı denemeler "ölçüm" sayılır.
  const marked = exams
    .filter((e) => e.kind === kind)
    .sort(byDate)
    .filter((e) => e.rows.some((r) => r.s === subject && (r.t?.length ?? 0) > 0));
  return def.topics.map((topic) => {
    let lastWrong = -1;
    marked.forEach((e, i) => {
      if (e.rows.find((r) => r.s === subject)?.t?.includes(topic)) lastWrong = i;
    });
    const studiedWeeks = studied.filter((x) => x.s === subject && x.k === topic).map((x) => x.weekStart);
    if (lastWrong >= 0) {
      const after = marked.length - 1 - lastWrong;
      if (after >= CLEAN_AFTER) return { topic, state: "toparlandi" as const, why: `Önceden eksikti; sonraki ${after} denemede yanlış işaretlenmedi.` };
      const wrongDate = (marked[lastWrong].date ?? "").slice(0, 10);
      const wrongWeek = wrongDate ? mondayOf(wrongDate) : "";
      if (studiedWeeks.some((w) => w >= wrongWeek))
        return { topic, state: "calisildi" as const, why: "Denemede eksik çıktı, ardından programda çalışıldı." };
      return { topic, state: "eksik" as const, why: "Son denemelerde yanlış yapılan konu olarak işaretlendi." };
    }
    if (studiedWeeks.length) return { topic, state: "calisildi" as const, why: "Programda çalışıldı; denemede henüz eksik çıkmadı." };
    return { topic, state: "olculmedi" as const, why: "Bu konuda henüz kayıt yok." };
  });
}

function addDaysIso(iso: string, n: number): string {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Haritada gösterilecek sınav türü ve dersler: öğrencinin girdiği denemelerden. */
export function mapSubjects(exams: ExamRecord[], planTrack: "LGS" | "YKS" | null): { kind: ExamKind; subjects: string[] }[] {
  const kinds = [...new Set(exams.map((e) => e.kind))] as ExamKind[];
  if (!kinds.length && planTrack) kinds.push(planTrack === "LGS" ? "LGS" : "TYT");
  return (["LGS", "TYT", "AYT"] as const)
    .filter((k) => kinds.includes(k))
    .map((kind) => {
      const used = new Set(exams.filter((e) => e.kind === kind).flatMap((e) => e.rows.map((r) => r.s)));
      const subjects = EXAM_CATALOG[kind].map((s) => s.name).filter((n) => !used.size || used.has(n));
      return { kind, subjects };
    });
}

/** Günlük serisi: bugün (veya bugün girilmediyse dün) geriye doğru kesintisiz gün sayısı; en uzun seri. */
export function streaks(logDates: string[], today: string): { current: number; best: number } {
  const days = [...new Set(logDates.map((d) => d.slice(0, 10)))].sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of days) {
    run = prev && addDaysIso(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  const set = new Set(days);
  let cur = 0;
  let day = set.has(today) ? today : addDaysIso(today, -1);
  while (set.has(day)) {
    cur++;
    day = addDaysIso(day, -1);
  }
  return { current: cur, best };
}

export interface Badge {
  id: string;
  title: string;
  /** Nasıl kazanılır (kilitliyken gösterilir). */
  how: string;
  earned: boolean;
}

export function badges(p: {
  logDates: string[];
  today: string;
  exams: ExamRecord[];
  plan: StudyPlan | null;
  tasksDone: number;
  toparlandi: number;
}): Badge[] {
  const s = streaks(p.logDates, p.today);
  const c = p.plan ? completion(p.plan.items) : null;
  const record = (["LGS", "TYT", "AYT"] as const).some((k) => {
    const list = p.exams.filter((e) => e.kind === k).sort(byDate);
    if (list.length < 2) return false;
    const last = list[list.length - 1].net;
    return last > Math.max(...list.slice(0, -1).map((e) => e.net));
  });
  return [
    { id: "ilk-gunluk", title: "İlk adım", how: "İlk günlüğünü gir.", earned: p.logDates.length > 0 },
    { id: "seri-3", title: "3 gün seri", how: "3 gün üst üste günlük gir.", earned: s.best >= 3 },
    { id: "seri-7", title: "7 gün seri", how: "7 gün üst üste günlük gir.", earned: s.best >= 7 },
    { id: "ilk-deneme", title: "İlk deneme", how: "Bir deneme sonucunu gir.", earned: p.exams.length > 0 },
    { id: "net-rekoru", title: "Net rekoru", how: "Son denemende en iyi netini geç.", earned: record },
    { id: "program", title: "Haftayı tamamla", how: "Bu haftaki programının %80'ini bitir.", earned: !!c && c.total > 0 && c.pct >= 80 },
    { id: "gorev-10", title: "10 görev", how: "10 görevi tamamla.", earned: p.tasksDone >= 10 },
    { id: "toparlanan", title: "Toparladım", how: "Eksik bir konuyu sonraki iki denemede temiz geç.", earned: p.toparlandi > 0 },
  ];
}
