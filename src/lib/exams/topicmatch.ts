/**
 * Karneden / konu tablosundan okunan ders ve konu adlarını kataloğa eşler.
 * Bilinçli olarak AI kullanmaz: AI yalnız görüntüdeki yazıyı aktarır, eşleme burada kuralla yapılır.
 * Eşleşmeyen ad tahmin edilmez; "eşleşmeyen" olarak döner ve koça bırakılır.
 */
import { EXAM_CATALOG, catalog, type CurriculumOrAll, type ExamKind } from "./catalog";

export function norm(s: string): string {
  return s
    .toLocaleLowerCase("tr-TR")
    .replace(/ç/g, "c").replace(/ğ/g, "g").replace(/ı/g, "i").replace(/i̇/g, "i").replace(/ö/g, "o").replace(/ş/g, "s").replace(/ü/g, "u")
    .replace(/â/g, "a").replace(/î/g, "i").replace(/û/g, "u")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
const compact = (s: string) => norm(s).replace(/ /g, "");

export type SubjectResolution =
  | { type: "subject"; subject: string; geometry?: boolean }
  | { type: "group"; group: string; subjects: string[] }
  | { type: "unknown" };

const GROUPS: Partial<Record<ExamKind, { keys: string[]; name: string; subjects: string[] }[]>> = {
  TYT: [
    { keys: ["sosyalbilimler", "sosyal", "sosyalbilgiler"], name: "Sosyal Bilimler", subjects: ["Tarih", "Coğrafya", "Felsefe", "Din Kültürü"] },
    { keys: ["fenbilimleri", "fen"], name: "Fen Bilimleri", subjects: ["Fizik", "Kimya", "Biyoloji"] },
  ],
  AYT: [
    { keys: ["fenbilimleri", "fen"], name: "Fen Bilimleri", subjects: ["Fizik", "Kimya", "Biyoloji"] },
  ],
};

const ALIASES: Record<ExamKind, Record<string, string>> = {
  LGS: {
    turkce: "Türkçe", matematik: "Matematik", mat: "Matematik", geometri: "Matematik",
    fen: "Fen Bilimleri", fenbilimleri: "Fen Bilimleri", fenbilgisi: "Fen Bilimleri",
    inkilap: "T.C. İnkılap Tarihi", inkilaptarihi: "T.C. İnkılap Tarihi", tcinkilaptarihi: "T.C. İnkılap Tarihi", tcinkilaptarihiveataturkculuk: "T.C. İnkılap Tarihi", inkilaptarihiveataturkculuk: "T.C. İnkılap Tarihi", sosyal: "T.C. İnkılap Tarihi",
    din: "Din Kültürü", dinkulturu: "Din Kültürü", dinkulturuveahlakbilgisi: "Din Kültürü",
    ingilizce: "İngilizce", yabancidil: "İngilizce", ing: "İngilizce",
  },
  TYT: {
    turkce: "Türkçe", tarih: "Tarih", cografya: "Coğrafya", felsefe: "Felsefe", din: "Din Kültürü", dinkulturu: "Din Kültürü", dinkulturuveahlakbilgisi: "Din Kültürü",
    matematik: "Matematik", temelmatematik: "Matematik", mat: "Matematik", geometri: "Matematik",
    fizik: "Fizik", kimya: "Kimya", biyoloji: "Biyoloji",
  },
  AYT: {
    edebiyat: "Edebiyat", turkdiliveedebiyati: "Edebiyat", turkdiliedebiyati: "Edebiyat",
    tarih: "Tarih", tarih1: "Tarih", tarih2: "Tarih", cografya: "Coğrafya", cografya1: "Coğrafya", cografya2: "Coğrafya",
    felsefe: "Felsefe Grubu", felsefegrubu: "Felsefe Grubu", psikoloji: "Felsefe Grubu", sosyoloji: "Felsefe Grubu", mantik: "Felsefe Grubu",
    din: "Din Kültürü", dinkulturu: "Din Kültürü", dinkulturuveahlakbilgisi: "Din Kültürü",
    matematik: "Matematik", mat: "Matematik", geometri: "Matematik",
    fizik: "Fizik", kimya: "Kimya", biyoloji: "Biyoloji",
  },
};

export function resolveSubject(kind: ExamKind, raw: string): SubjectResolution {
  const c = compact(raw);
  if (!c) return { type: "unknown" };
  const geometry = c.startsWith("geometri");
  const exact = EXAM_CATALOG[kind].find((s) => compact(s.name) === c);
  if (exact) return { type: "subject", subject: exact.name };
  const alias = ALIASES[kind][c] ?? ALIASES[kind][c.replace(/\d+$/, "")];
  if (alias) return { type: "subject", subject: alias, geometry: geometry || undefined };
  for (const g of GROUPS[kind] ?? []) if (g.keys.includes(c)) return { type: "group", group: g.name, subjects: g.subjects };
  // "Türk Dili ve Edebiyatı-Sosyal Bilimler 1" gibi uzun başlıklar: bilinen bir anahtarla başlıyorsa.
  const keys = Object.keys(ALIASES[kind]).filter((k) => k.length >= 4).sort((a, b) => b.length - a.length);
  const pref = keys.find((k) => c.startsWith(k));
  if (pref) return { type: "subject", subject: ALIASES[kind][pref], geometry: geometry || undefined };
  return { type: "unknown" };
}

function lev(a: string, b: string): number {
  const m = a.length, n = b.length;
  const dp = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[n];
}

const STOP = new Set(["ve", "ile", "de", "da", "bir", "the", "of", "and", "konu", "konusu", "soru", "sorular"]);
// Konu adlarında sık geçen, ayırt edici olmayan kelimeler düşük ağırlık alır.
const GENERIC = new Set(["anlam", "anlami", "bilgisi", "bilgi", "kavrami", "kavramlar", "ozellikleri", "temel", "giris", "uygulamalar", "problemleri"]);
const tokens = (s: string) => norm(s).split(" ").filter((t) => t.length >= 2 && !STOP.has(t));

function tokenEq(a: string, b: string): boolean {
  if (a === b) return true;
  if (a.length >= 4 && b.length >= 4 && (a.startsWith(b.slice(0, Math.max(4, b.length - 3))) || b.startsWith(a.slice(0, Math.max(4, a.length - 3))))) return true;
  const L = Math.max(a.length, b.length);
  // OCR harf hataları ("Filsimseler" → "Fiilimsiler"): uzun kelimede biraz daha tolerans.
  return L >= 5 && lev(a, b) / L <= (L >= 9 ? 0.3 : 0.2);
}

/** 0..1 benzerlik; okunan adın kaç anlamlı kelimesi adayda var. */
export function topicScore(raw: string, candidate: string): number {
  const cand = candidate.replace(/^Geometri: /, "");
  if (compact(raw) === compact(cand) || compact(raw) === compact(candidate)) return 1;
  const a = tokens(raw.replace(/^geometri\s*[:\-]?\s*/i, ""));
  const b = tokens(cand);
  if (!a.length || !b.length) return 0;
  const w = (t: string) => (GENERIC.has(t) ? 0.3 : 1);
  const sum = (xs: string[]) => xs.reduce((acc, t) => acc + w(t), 0);
  const hitA = sum(a.filter((x) => b.some((y) => tokenEq(x, y)))) / sum(a);
  const hitB = sum(b.filter((y) => a.some((x) => tokenEq(x, y)))) / sum(b);
  // İki yönü de hesaba kat: "Mol Kavramı" → "Kimyanın Temel Kanunları ve Mol" kabul; "Hareket" birden çok adaya uyarsa belirsiz kalır.
  return Math.min(1, hitA * 0.75 + hitB * 0.25);
}

const ACCEPT = 0.5;

/** Bir dersin konu listesinde en iyi eşleşme; belirsiz veya zayıfsa null. */
export function matchTopic(kind: ExamKind, subject: string, raw: string, geometry = false, cur: CurriculumOrAll = "2018"): string | null {
  const def = catalog(kind, cur).find((s) => s.name === subject);
  if (!def) return null;
  let pool = def.topics;
  if (geometry) {
    const g = def.topics.filter((t) => t.startsWith("Geometri: "));
    if (g.length) pool = g;
  }
  const scored = pool.map((t) => ({ t, s: topicScore(raw, t) })).sort((x, y) => y.s - x.s);
  const best = scored[0];
  if (!best || best.s < ACCEPT) return null;
  const second = scored[1];
  if (best.s < 1 && second && best.s - second.s < 0.15) return null; // belirsiz
  return best.t;
}

/** Ders adı bir grup ya da bilinmiyorsa, aday derslerde arar; tek net sonuç varsa döner. */
export function matchTopicAnywhere(kind: ExamKind, subjects: string[], raw: string, geometry = false, cur: CurriculumOrAll = "2018"): { s: string; t: string } | null {
  const hits = subjects
    .map((s) => ({ s, t: matchTopic(kind, s, raw, geometry, cur) }))
    .filter((h): h is { s: string; t: string } => !!h.t)
    .map((h) => ({ ...h, score: topicScore(raw, h.t) }))
    .sort((a, b) => b.score - a.score);
  if (!hits.length) return null;
  if (hits.length > 1 && hits[0].score - hits[1].score < 0.15) return null;
  return { s: hits[0].s, t: hits[0].t };
}

// ---- Karne eşleme ----

export interface KarneRaw {
  sinav?: unknown;
  sonuclar?: unknown;
  konular?: unknown;
}

export interface KarneMapped {
  title: string;
  rows: { s: string; q: number | null; d: number | null; y: number | null }[];
  groups: { name: string; subjects: string[]; q: number | null; d: number | null; y: number | null }[];
  topics: { s: string; t: string; raw: string }[];
  unmatched: { subject: string; topic: string }[];
  unknownSubjects: string[];
}

const num = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v.replace(",", ".")) : NaN;
  return Number.isFinite(n) && n >= 0 && n <= 200 ? Math.round(n) : null;
};
const str = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 160) : "");

export function mapKarne(kind: ExamKind, raw: KarneRaw, cur: CurriculumOrAll = "2018"): KarneMapped {
  const out: KarneMapped = { title: str(raw.sinav), rows: [], groups: [], topics: [], unmatched: [], unknownSubjects: [] };
  const allSubjects = EXAM_CATALOG[kind].map((s) => s.name);
  const seen = new Set<string>();
  for (const r of Array.isArray(raw.sonuclar) ? raw.sonuclar : []) {
    const x = (r ?? {}) as Record<string, unknown>;
    const name = str(x.ders);
    const res = resolveSubject(kind, name);
    const q = num(x.soru), d = num(x.dogru), y = num(x.yanlis);
    if (res.type === "subject") {
      const existing = out.rows.find((o) => o.s === res.subject);
      if (existing) {
        // Matematik + Geometri ayrı satırsa topla (katalogda tek ders).
        existing.q = existing.q !== null && q !== null ? existing.q + q : existing.q ?? q;
        existing.d = existing.d !== null && d !== null ? existing.d + d : existing.d ?? d;
        existing.y = existing.y !== null && y !== null ? existing.y + y : existing.y ?? y;
      } else {
        out.rows.push({ s: res.subject, q, d, y });
      }
      seen.add(res.subject);
    } else if (res.type === "group") {
      out.groups.push({ name: res.group, subjects: res.subjects, q, d, y });
    } else if (name && !/^(toplam|genel|puan|net)/i.test(norm(name))) {
      out.unknownSubjects.push(name);
    }
  }
  const topicSeen = new Set<string>();
  for (const r of Array.isArray(raw.konular) ? raw.konular : []) {
    const x = (r ?? {}) as Record<string, unknown>;
    const subj = str(x.ders), topic = str(x.konu);
    if (!topic) continue;
    const wrong = (num(x.yanlis) ?? 0) + (num(x.bos) ?? 0);
    if (x.yanlis !== undefined || x.bos !== undefined) {
      if (wrong <= 0) continue; // tamamı doğru olan konu eksik sayılmaz
    }
    const res = resolveSubject(kind, subj);
    let hit: { s: string; t: string } | null = null;
    if (res.type === "subject") {
      const t = matchTopic(kind, res.subject, topic, !!res.geometry, cur);
      hit = t ? { s: res.subject, t } : null;
    } else {
      const pool = res.type === "group" ? res.subjects : allSubjects;
      hit = matchTopicAnywhere(kind, pool, topic, /^geometri/i.test(norm(subj)), cur);
    }
    if (hit) {
      const key = `${hit.s}|${hit.t}`;
      if (!topicSeen.has(key)) {
        topicSeen.add(key);
        out.topics.push({ ...hit, raw: topic });
      }
    } else {
      out.unmatched.push({ subject: subj, topic });
    }
  }
  return out;
}

// ---- Şablon (soru no → konu) ----

/** "3, 7 12-14" → [3,7,12,13,14]; aralık dışı ve tekrarlar atılır. */
export function parseQuestionNumbers(text: string, max: number): number[] {
  const out = new Set<number>();
  for (const part of text.split(/[\s,;.]+/).filter(Boolean)) {
    const m = part.match(/^(\d{1,3})(?:-(\d{1,3}))?$/);
    if (!m) continue;
    const a = Number(m[1]);
    const b = m[2] ? Number(m[2]) : a;
    for (let i = Math.min(a, b); i <= Math.max(a, b) && i - Math.min(a, b) < 100; i++) if (i >= 1 && i <= max) out.add(i);
  }
  return [...out].sort((x, y) => x - y);
}

export interface TemplateMapRaw {
  satirlar?: unknown;
}

/** Konu tablosu dökümünü şablon haritasına çevirir: ders → soru başına konu (null = bilinmiyor). */
export function mapTemplateRows(kind: ExamKind, raw: TemplateMapRaw, base?: Record<string, (string | null)[]>, cur: CurriculumOrAll = "all") {
  const map: Record<string, (string | null)[]> = {};
  for (const s of EXAM_CATALOG[kind]) map[s.name] = base?.[s.name]?.slice(0, s.questions) ?? Array(s.questions).fill(null);
  for (const s of EXAM_CATALOG[kind]) while (map[s.name].length < s.questions) map[s.name].push(null);
  const unmatched: { subject: string; no: number; topic: string }[] = [];
  // Matematik + Geometri ayrı numaralanmışsa geometri soruları matematiğin sonuna eklenir (TYT/AYT 40 soruda geometri 30'dan sonra yaygın).
  let filled = 0;
  const rows = Array.isArray(raw.satirlar) ? raw.satirlar : [];
  const mathOnly = rows.filter((r: any) => resolveSubject(kind, str(r?.ders)).type === "subject" && !/^geometri/i.test(norm(str(r?.ders))) && (resolveSubject(kind, str(r?.ders)) as any).subject === "Matematik");
  const mathMax = Math.max(0, ...mathOnly.map((r: any) => num(r?.soru_no) ?? 0));
  for (const r of rows) {
    const x = (r ?? {}) as Record<string, unknown>;
    const subj = str(x.ders), topic = str(x.konu);
    let no = num(x.soru_no);
    if (!no || !topic) continue;
    const res = resolveSubject(kind, subj);
    if (res.type !== "subject") {
      unmatched.push({ subject: subj, no, topic });
      continue;
    }
    if (res.geometry && res.subject === "Matematik") {
      const def = EXAM_CATALOG[kind].find((s) => s.name === "Matematik")!;
      if (mathMax > 0 && no + mathMax <= def.questions) no = no + mathMax;
    }
    const arr = map[res.subject];
    if (!arr || no < 1 || no > arr.length) {
      unmatched.push({ subject: subj, no, topic });
      continue;
    }
    const t = matchTopic(kind, res.subject, topic, !!res.geometry, cur);
    if (t) {
      arr[no - 1] = t;
      filled++;
    } else unmatched.push({ subject: res.subject, no, topic });
  }
  return { map, filled, unmatched };
}

/** Şablona göre yanlış/boş numaralardan ders sonucu ve konu önerisi. */
export function applyTemplate(questions: number, topicMap: (string | null)[] | undefined, wrong: number[], blank: number[]) {
  const y = wrong.length;
  const b = blank.filter((n) => !wrong.includes(n)).length;
  const d = Math.max(0, questions - y - b);
  const topics = [...new Set([...wrong, ...blank].map((n) => topicMap?.[n - 1]).filter((t): t is string => !!t))];
  const missing = [...wrong, ...blank].filter((n) => !topicMap?.[n - 1]);
  return { d, y, topics, missing };
}
