import { calcNet, isExamKind, subjectDef, type ExamKind } from "./catalog";

export const TOPIC_SOURCES = ["karne", "sablon", "foto", "ogrenci"] as const;
export type TopicSource = (typeof TOPIC_SOURCES)[number];
export const TOPIC_SOURCE_LABEL: Record<TopicSource, string> = { karne: "karneden", sablon: "şablondan", foto: "soru fotoğrafından", ogrenci: "öğrenci işaretledi" };

/**
 * Bir dersin sonucu.
 * t: koçun onayladığı eksik konular (analize yalnız bunlar girer).
 * p: koç onayı bekleyen konu önerileri ve kaynağı (öğrenci girişinde karne/şablon/soru fotoğrafından gelir).
 * u: karnede okunup kataloğa eşlenemeyen konu adları (koç bakar; analize girmez).
 */
export interface ExamRow {
  s: string;
  q: number;
  d: number;
  y: number;
  t?: string[];
  p?: { t: string; k: TopicSource }[];
  u?: string[];
}

/** Koç onayı bekleyen konu önerisi veya eşleşmeyen konu var mı? */
export function hasPendingTopics(rows: ExamRow[]): boolean {
  return rows.some((r) => (r.p?.length ?? 0) > 0 || (r.u?.length ?? 0) > 0);
}

export interface ExamRecord {
  id: string;
  title: string;
  date: string | null;
  kind: ExamKind;
  rows: ExamRow[];
  net: number;
  totalQuestions: number;
  enteredBy: string | null;
  createdAt?: string | null;
  /** Koç onayı bekleyen konu var. */
  pending?: boolean;
}

const MAX_TOPICS_PER_ROW = 15;

/** Girişi doğrular ve temizler. Hata mesajları kullanıcıya gösterilir. */
export function validateRows(kind: ExamKind, input: unknown): ExamRow[] {
  if (!Array.isArray(input)) throw new Error("Ders sonuçları eksik.");
  const out: ExamRow[] = [];
  const seen = new Set<string>();
  for (const raw of input) {
    const r = (raw ?? {}) as Record<string, unknown>;
    const s = typeof r.s === "string" ? r.s : "";
    const def = subjectDef(kind, s, "all");
    if (!def) throw new Error(`Bilinmeyen ders: ${s || "(boş)"}`);
    if (seen.has(s)) throw new Error(`${s} iki kez girilmiş.`);
    const toInt = (v: unknown) => (v === "" || v === null || v === undefined ? NaN : Number(v));
    const d = toInt(r.d);
    const y = toInt(r.y);
    const q = r.q === undefined || r.q === "" || r.q === null ? def.questions : Number(r.q);
    // Boş bırakılan ders satırı atlanır.
    if (Number.isNaN(d) && Number.isNaN(y)) continue;
    const dd = Number.isNaN(d) ? 0 : d;
    const yy = Number.isNaN(y) ? 0 : y;
    for (const [label, v] of [["Doğru", dd], ["Yanlış", yy], ["Soru sayısı", q]] as const) {
      if (!Number.isInteger(v) || v < 0) throw new Error(`${s}: ${label} geçersiz.`);
    }
    if (q < 1 || q > 100) throw new Error(`${s}: soru sayısı 1 ile 100 arasında olmalı.`);
    if (dd + yy > q) throw new Error(`${s}: doğru + yanlış (${dd + yy}) soru sayısını (${q}) aşıyor.`);
    const topics = Array.isArray(r.t)
      ? [...new Set((r.t as unknown[]).filter((x): x is string => typeof x === "string" && def.topics.includes(x)))].slice(0, MAX_TOPICS_PER_ROW)
      : [];
    const pending: { t: string; k: TopicSource }[] = [];
    if (Array.isArray(r.p)) {
      for (const x of r.p as unknown[]) {
        const o = (x ?? {}) as Record<string, unknown>;
        if (typeof o.t !== "string" || !def.topics.includes(o.t) || topics.includes(o.t) || pending.some((pp) => pp.t === o.t)) continue;
        const k = (TOPIC_SOURCES as readonly string[]).includes(o.k as string) ? (o.k as TopicSource) : "ogrenci";
        pending.push({ t: o.t, k });
        if (pending.length >= MAX_TOPICS_PER_ROW) break;
      }
    }
    const unmatched = Array.isArray(r.u)
      ? [...new Set((r.u as unknown[]).filter((x): x is string => typeof x === "string" && x.trim() !== "").map((x) => x.trim().slice(0, 80)))].slice(0, 10)
      : [];
    seen.add(s);
    const row: ExamRow = { s, q, d: dd, y: yy };
    if (topics.length) row.t = topics;
    if (pending.length) row.p = pending;
    if (unmatched.length) row.u = unmatched;
    out.push(row);
  }
  if (!out.length) throw new Error("En az bir dersin doğru veya yanlış sayısını girin.");
  return out;
}

export function totals(kind: ExamKind, rows: ExamRow[]) {
  const net = Math.round(rows.reduce((a, r) => a + calcNet(kind, r.d, r.y), 0) * 100) / 100;
  const totalQuestions = rows.reduce((a, r) => a + r.q, 0);
  return { net, totalQuestions };
}

export function serializeRows(rows: ExamRow[]): string {
  return JSON.stringify({ v: 1, r: rows });
}

export function parseRows(kind: ExamKind, text: string | null | undefined): ExamRow[] | null {
  if (!text) return null;
  try {
    const j = JSON.parse(text);
    if (!j || j.v !== 1 || !Array.isArray(j.r)) return null;
    return validateRows(kind, j.r);
  } catch {
    return null;
  }
}

export function buildRecord(p: { id: string; title: string; date: string | null; kind: unknown; results: string | null; enteredBy: string | null; createdAt?: string | null }): ExamRecord | null {
  if (!isExamKind(p.kind)) return null;
  const rows = parseRows(p.kind, p.results);
  if (!rows) return null;
  return { id: p.id, title: p.title, date: p.date, kind: p.kind, rows, enteredBy: p.enteredBy, createdAt: p.createdAt ?? null, pending: hasPendingTopics(rows), ...totals(p.kind, rows) };
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export interface SubjectStat {
  subject: string;
  last: number;
  prev: number | null;
  delta: number | null;
  avg: number;
  questions: number;
  ratePct: number; // son denemede net / soru
  count: number;
}

export interface TopicGap {
  kind: ExamKind;
  subject: string;
  topic: string;
  count: number;
  exams: number; // bu dersin girildiği deneme sayısı (pencere içinde)
  lastDate: string | null;
}

export interface KindAnalysis {
  kind: ExamKind;
  series: { id: string; date: string | null; title: string; net: number; totalQuestions: number }[];
  lastNet: number;
  prevNet: number | null;
  delta: number | null;
  avgNet: number;
  bestNet: number;
  subjects: SubjectStat[];
}

export interface ExamAnalysis {
  kinds: KindAnalysis[];
  topicGaps: TopicGap[];
  examCount: number;
}

/** Tarihe göre; aynı gün girilen denemelerde giriş sırasına göre. */
export const byDate = (a: ExamRecord, b: ExamRecord) => (a.date ?? "").localeCompare(b.date ?? "") || (a.createdAt ?? "").localeCompare(b.createdAt ?? "");

/**
 * Yalnız girilen verilerden hesap yapar; tahmin yok.
 * window: konu eksikleri ve ders ortalaması için son kaç deneme (tür başına).
 */
export function analyzeExams(exams: ExamRecord[], window = 5): ExamAnalysis {
  const kinds: KindAnalysis[] = [];
  const gaps = new Map<string, TopicGap>();
  for (const kind of ["LGS", "TYT", "AYT"] as const) {
    const list = exams.filter((e) => e.kind === kind).sort(byDate);
    if (!list.length) continue;
    const recent = list.slice(-window);
    const last = list[list.length - 1];
    const prev = list.length > 1 ? list[list.length - 2] : null;

    const subjectNames = [...new Set(recent.flatMap((e) => e.rows.map((r) => r.s)))];
    const subjects: SubjectStat[] = subjectNames.map((s) => {
      const hist = recent.filter((e) => e.rows.some((r) => r.s === s)).map((e) => {
        const row = e.rows.find((r) => r.s === s)!;
        return { net: calcNet(kind, row.d, row.y), q: row.q };
      });
      const lastH = hist[hist.length - 1];
      const prevH = hist.length > 1 ? hist[hist.length - 2] : null;
      return {
        subject: s,
        last: lastH.net,
        prev: prevH ? prevH.net : null,
        delta: prevH ? r2(lastH.net - prevH.net) : null,
        avg: r2(hist.reduce((a, h) => a + h.net, 0) / hist.length),
        questions: lastH.q,
        ratePct: Math.round((Math.max(0, lastH.net) / lastH.q) * 100),
        count: hist.length,
      };
    });

    for (const e of recent) {
      for (const row of e.rows) {
        for (const t of row.t ?? []) {
          const key = `${kind}|${row.s}|${t}`;
          const g = gaps.get(key) ?? { kind, subject: row.s, topic: t, count: 0, exams: 0, lastDate: null };
          g.count++;
          if (!g.lastDate || (e.date ?? "") > g.lastDate) g.lastDate = e.date;
          gaps.set(key, g);
        }
      }
    }
    for (const g of gaps.values()) {
      if (g.kind === kind) g.exams = recent.filter((e) => e.rows.some((r) => r.s === g.subject)).length;
    }

    kinds.push({
      kind,
      series: list.map((e) => ({ id: e.id, date: e.date, title: e.title, net: e.net, totalQuestions: e.totalQuestions })),
      lastNet: last.net,
      prevNet: prev ? prev.net : null,
      delta: prev ? r2(last.net - prev.net) : null,
      avgNet: r2(recent.reduce((a, e) => a + e.net, 0) / recent.length),
      bestNet: Math.max(...list.map((e) => e.net)),
      subjects: subjects.sort((a, b) => a.ratePct - b.ratePct),
    });
  }
  const topicGaps = [...gaps.values()].sort((a, b) => b.count - a.count || (b.lastDate ?? "").localeCompare(a.lastDate ?? ""));
  return { kinds, topicGaps, examCount: exams.length };
}

const fmt = (n: number) => n.toLocaleString("tr-TR", { maximumFractionDigits: 2 });
const sign = (n: number) => (n > 0 ? `+${fmt(n)}` : fmt(n));

/** AI ve rapor için kısa, yalnız hesaplanmış verilerden oluşan Türkçe özet. */
export function examSummaryText(a: ExamAnalysis, maxGaps = 8): string | null {
  if (!a.kinds.length) return null;
  const lines: string[] = [];
  for (const k of a.kinds) {
    const last = k.series[k.series.length - 1];
    let line = `${k.kind}: ${k.series.length} deneme; son net ${fmt(k.lastNet)}/${last.totalQuestions}`;
    if (k.delta !== null) line += ` (öncekine göre ${sign(k.delta)})`;
    line += `; son ${Math.min(5, k.series.length)} ortalama ${fmt(k.avgNet)}; en iyi ${fmt(k.bestNet)}.`;
    lines.push(line);
    const subj = k.subjects
      .map((s) => `${s.subject} ${fmt(s.last)}/${s.questions} (%${s.ratePct}${s.delta !== null ? `, ${sign(s.delta)}` : ""})`)
      .join("; ");
    if (subj) lines.push(`  Dersler (zayıftan güçlüye): ${subj}`);
  }
  const gaps = a.topicGaps.slice(0, maxGaps);
  if (gaps.length) {
    lines.push(
      `Eksik işaretlenen konular (son denemeler): ${gaps.map((g) => `${g.kind} ${g.subject} – ${g.topic} (${g.count}/${g.exams} denemede)`).join("; ")}`,
    );
  } else {
    lines.push("Eksik konu işaretlenmemiş; konu bazlı yorum yapılamaz.");
  }
  return lines.join("\n");
}
