import { catalog, curriculumForGrade, type CurriculumOrAll } from "@/lib/exams/catalog";
import type { ExamAnalysis } from "@/lib/exams/analysis";

/** Haftalık çalışma programı. Gün 0 = Pazartesi … 6 = Pazar. */
export const DAYS = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"] as const;
export const ACTIVITIES = ["Konu", "Soru", "Tekrar", "Deneme"] as const;
export type Activity = (typeof ACTIVITIES)[number];
export type Track = "LGS" | "YKS";
export const GENERAL_EXAM = "Genel deneme";

export interface PlanItem {
  id: string;
  d: number;
  s: string;
  k?: string;
  a: Activity;
  r?: string;
  q?: number;
  m?: number;
  n?: string;
  done?: boolean;
}

export interface StudyPlan {
  id: string;
  title: string;
  weekStart: string;
  status: "Draft" | "Approved";
  track: Track;
  source: string | null;
  rationale: string;
  items: PlanItem[];
  approvedBy: string | null;
  approvedAt: string | null;
}

/** Ders → konu listesi (YKS'de TYT ve AYT konuları birleşir). */
export function subjectTopics(track: Track, cur: CurriculumOrAll = "2018"): Record<string, string[]> {
  const kinds = track === "LGS" ? (["LGS"] as const) : (["TYT", "AYT"] as const);
  const out: Record<string, string[]> = {};
  for (const k of kinds) {
    for (const s of catalog(k, cur)) out[s.name] = [...new Set([...(out[s.name] ?? []), ...s.topics])];
  }
  return out;
}

export function trackFromGrade(grade: string | null | undefined, kinds: string[] = []): Track | null {
  if (kinds.includes("LGS")) return "LGS";
  if (kinds.includes("TYT") || kinds.includes("AYT")) return "YKS";
  if (!grade) return null;
  if (["5", "6", "7", "8"].includes(grade)) return "LGS";
  return "YKS";
}

/** İstanbul saatine göre verilen tarihin haftasının pazartesisi (YYYY-MM-DD). */
export function mondayOf(dateIso: string): string {
  const d = new Date(dateIso + "T12:00:00Z");
  const dow = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - dow);
  return d.toISOString().slice(0, 10);
}
export function addDays(dateIso: string, n: number): string {
  const d = new Date(dateIso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function dayIndex(dateIso: string): number {
  return (new Date(dateIso + "T12:00:00Z").getUTCDay() + 6) % 7;
}

/** Dönem: sınava (yaklaşık haziran ortası) kalan süreye göre. Kesin sınav tarihi değil. */
export function examPhase(track: Track, grade: string | null, todayIso: string) {
  const t = new Date(todayIso + "T12:00:00Z");
  const year = t.getUTCMonth() >= 6 ? t.getUTCFullYear() + 1 : t.getUTCFullYear();
  const exam = new Date(Date.UTC(year, 5, 15, 12));
  const weeks = Math.max(0, Math.round((exam.getTime() - t.getTime()) / (7 * 86400000)));
  const early = track === "YKS" && grade !== null && ["9", "10"].includes(grade);
  if (early) return { key: "temel", label: "Temel oluşturma (9-10. sınıf)", weeks, examsPerWeek: 0.5 };
  if (weeks > 22) return { key: "konu", label: "Konu tamamlama dönemi", weeks, examsPerWeek: 1 };
  if (weeks > 9) return { key: "pekistirme", label: "Konu bitirme ve soru pekiştirme dönemi", weeks, examsPerWeek: 2 };
  return { key: "deneme", label: "Deneme ve tekrar dönemi", weeks, examsPerWeek: 3 };
}

/** Günlük soru kapasitesi: son günlüklerin ortalaması, yoksa varsayılan. */
export function dailyCapacity(track: Track, logs: { date: string; questions: number | null }[]): { value: number; fromLogs: boolean } {
  const days = logs.filter((l) => typeof l.questions === "number" && (l.questions ?? 0) > 0);
  if (days.length >= 3) {
    const avg = days.reduce((a, l) => a + (l.questions ?? 0), 0) / days.length;
    return { value: Math.min(300, Math.max(30, Math.round((avg * 1.1) / 5) * 5)), fromLogs: true };
  }
  return { value: track === "LGS" ? 80 : 120, fromLogs: false };
}

let seq = 0;
export function newItemId(): string {
  seq = (seq + 1) % 1e6;
  return `${Date.now().toString(36)}${seq.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

const MAX_ITEMS = 60;

/** Giriş/AI çıktısını temizler. strictTopics: konu listede değilse konu alanı düşer. */
export function sanitizeItems(track: Track, input: unknown, keepDone = true): PlanItem[] {
  if (!Array.isArray(input)) return [];
  // Kayıtlı programlar iki listeden birine göre yazılmış olabilir; ikisi de geçerli.
  const topics = subjectTopics(track, "all");
  const out: PlanItem[] = [];
  for (const raw of input.slice(0, MAX_ITEMS)) {
    const r = (raw ?? {}) as Record<string, unknown>;
    const d = Number(r.d);
    if (!Number.isInteger(d) || d < 0 || d > 6) continue;
    let s = typeof r.s === "string" ? r.s.trim() : "";
    if (r.a === "Deneme" || /^genel/i.test(s)) s = GENERAL_EXAM;
    if (s !== GENERAL_EXAM && !topics[s]) continue;
    const a = (ACTIVITIES as readonly string[]).includes(r.a as string) ? (r.a as Activity) : s === GENERAL_EXAM ? "Deneme" : "Soru";
    const item: PlanItem = { id: typeof r.id === "string" && /^[a-z0-9]{4,24}$/.test(r.id) ? r.id : newItemId(), d, s, a };
    if (typeof r.k === "string" && topics[s]?.includes(r.k)) item.k = r.k;
    if (typeof r.r === "string" && r.r.trim()) item.r = r.r.trim().slice(0, 80);
    const q = Number(r.q);
    if (Number.isFinite(q) && q > 0) item.q = Math.min(300, Math.round(q));
    const m = Number(r.m);
    if (Number.isFinite(m) && m > 0) item.m = Math.min(300, Math.round(m));
    if (typeof r.n === "string" && r.n.trim()) item.n = r.n.trim().slice(0, 140);
    if (keepDone && r.done === true) item.done = true;
    out.push(item);
  }
  return out.sort((x, y) => x.d - y.d);
}

/** Günlük toplam soru kapasitenin %120'sini aşarsa orantılı düşürür (AI aritmetiğine güvenilmez). */
export function capDailyQuestions(items: PlanItem[], capacity: number): PlanItem[] {
  const limit = Math.round(capacity * 1.2);
  for (let d = 0; d < 7; d++) {
    const day = items.filter((i) => i.d === d && i.q && i.a !== "Deneme");
    const total = day.reduce((a, i) => a + (i.q ?? 0), 0);
    if (total > limit) {
      const f = limit / total;
      for (const i of day) i.q = Math.max(5, Math.round(((i.q ?? 0) * f) / 5) * 5);
    }
  }
  return items;
}

export function completion(items: PlanItem[]) {
  const total = items.length;
  const done = items.filter((i) => i.done).length;
  return { total, done, pct: total ? Math.round((done / total) * 100) : 0 };
}

export interface PlanContext {
  track: Track;
  grade: string | null;
  today: string;
  weekStart: string;
  phase: ReturnType<typeof examPhase>;
  capacity: ReturnType<typeof dailyCapacity>;
  analysis: ExamAnalysis;
  previousCompletion: { total: number; done: number; pct: number } | null;
}

function round5(n: number) {
  return Math.max(5, Math.round(n / 5) * 5);
}

/**
 * Kural tabanlı taslak: AI yanıt vermezse kullanılır. Eksik konular önce,
 * sonra başarı oranı düşük dersler, ardından diğer dersler sırayla.
 */
export function ruleDraft(ctx: PlanContext): { items: PlanItem[]; rationale: string } {
  const topics = subjectTopics(ctx.track, curriculumForGrade(ctx.grade));
  const kinds = ctx.track === "LGS" ? ["LGS"] : ["TYT", "AYT"];
  const gaps = ctx.analysis.topicGaps.filter((g) => kinds.includes(g.kind) && topics[g.subject]?.includes(g.topic));
  const weak = ctx.analysis.kinds.filter((k) => kinds.includes(k.kind)).flatMap((k) => k.subjects).filter((s) => topics[s.subject]);
  const order = [...new Set([...gaps.map((g) => g.subject), ...weak.map((s) => s.subject), ...Object.keys(topics)])];
  const focus: { s: string; k?: string }[] = [
    ...gaps.slice(0, 6).map((g) => ({ s: g.subject, k: g.topic })),
    ...order.map((s) => ({ s })),
  ];
  const per = round5(ctx.capacity.value / 3);
  const items: PlanItem[] = [];
  let fi = 0;
  let oi = 0;
  const examDays = ctx.phase.examsPerWeek >= 3 ? [2, 5, 6] : ctx.phase.examsPerWeek >= 2 ? [3, 6] : ctx.phase.examsPerWeek >= 1 ? [6] : [];
  for (let d = 0; d < 7; d++) {
    if (examDays.includes(d)) {
      items.push({ id: newItemId(), d, s: GENERAL_EXAM, a: "Deneme", n: `${ctx.track === "LGS" ? "LGS" : "TYT/AYT"} denemesi + yanlış analizi` });
      if (d !== 6) items.push({ id: newItemId(), d, s: order[oi++ % order.length], a: "Tekrar", q: per });
      continue;
    }
    if (d === 6) {
      items.push({ id: newItemId(), d, s: order[oi++ % order.length], a: "Tekrar", n: "Haftanın yanlışlarını tekrar" });
      continue;
    }
    const f = focus[fi++ % focus.length];
    items.push({ id: newItemId(), d, s: f.s, ...(f.k ? { k: f.k } : {}), a: f.k ? "Konu" : "Soru", q: per, m: 60 });
    items.push({ id: newItemId(), d, s: order[oi++ % order.length], a: "Soru", q: per });
    items.push({ id: newItemId(), d, s: order[oi++ % order.length], a: "Soru", q: per });
  }
  const why = gaps.length
    ? `Kural tabanlı taslak: eksik işaretlenen ${gaps.slice(0, 3).map((g) => g.topic).join(", ")} konuları öne alındı.`
    : weak.length
      ? `Kural tabanlı taslak: eksik konu işaretlenmediği için başarı oranı düşük dersler (${weak.slice(0, 2).map((s) => s.subject).join(", ")}) öne alındı.`
      : "Kural tabanlı taslak: deneme verisi olmadığı için dönem ve günlük kapasiteye göre dengeli dağıtıldı.";
  return { items, rationale: `${why} ${ctx.phase.label}; günlük hedef yaklaşık ${ctx.capacity.value} soru.` };
}

/** Modelin bozuk JSON'unu (tek tırnak karışımı vb.) onarmayı dener. Türkçe kesme işaretlerine dokunmaz. */
export function parseLooseJson(text: string): any {
  try {
    return JSON.parse(text);
  } catch {}
  const a = text.indexOf("{");
  const b = text.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  const body = text.slice(a, b + 1);
  try {
    return JSON.parse(body);
  } catch {}
  let out = "";
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (ch === "'") {
      let p = i - 1;
      while (p >= 0 && /\s/.test(body[p])) p--;
      let n = i + 1;
      while (n < body.length && /\s/.test(body[n])) n++;
      const prev = p >= 0 ? body[p] : "";
      const next = n < body.length ? body[n] : "";
      if ("{[,:".includes(prev) || "}],:".includes(next) || prev === '"' || next === '"') {
        out += '"';
        continue;
      }
    }
    out += ch;
  }
  try {
    return JSON.parse(out);
  } catch {
    return null;
  }
}
