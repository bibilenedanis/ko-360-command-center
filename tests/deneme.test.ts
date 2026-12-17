import { describe, expect, it } from "vitest";
import { calcNet, EXAM_CATALOG } from "@/lib/exams/catalog";
import { analyzeExams, buildRecord, examSummaryText, parseRows, serializeRows, validateRows, type ExamRecord } from "@/lib/exams/analysis";

const rec = (id: string, date: string, kind: "LGS" | "TYT", rows: any[]): ExamRecord =>
  buildRecord({ id, title: id, date, kind, results: serializeRows(validateRows(kind, rows)), enteredBy: "Student" })!;

describe("net hesabı", () => {
  it("LGS 3 yanlış 1 doğru götürür", () => expect(calcNet("LGS", 15, 3)).toBe(14));
  it("TYT 4 yanlış 1 doğru götürür", () => expect(calcNet("TYT", 30, 6)).toBe(28.5));
  it("katalog soru toplamları resmi sayılarla aynı", () => {
    const sum = (k: keyof typeof EXAM_CATALOG) => EXAM_CATALOG[k].reduce((a, s) => a + s.questions, 0);
    expect(sum("LGS")).toBe(90);
    expect(sum("TYT")).toBe(120);
    expect(sum("AYT")).toBe(160);
  });
});

describe("giriş doğrulama", () => {
  it("doğru + yanlış soru sayısını aşamaz", () => {
    expect(() => validateRows("LGS", [{ s: "Türkçe", d: 15, y: 6 }])).toThrow(/aşıyor/);
  });
  it("bilinmeyen ders reddedilir", () => {
    expect(() => validateRows("LGS", [{ s: "Kimya", d: 1, y: 0 }])).toThrow(/Bilinmeyen/);
  });
  it("boş satırlar atlanır, hepsi boşsa hata", () => {
    expect(() => validateRows("LGS", [{ s: "Türkçe", d: "", y: "" }])).toThrow(/En az bir/);
    expect(validateRows("LGS", [{ s: "Türkçe", d: "", y: "" }, { s: "Matematik", d: 10, y: "" }])).toEqual([{ s: "Matematik", q: 20, d: 10, y: 0 }]);
  });
  it("listede olmayan konu atılır", () => {
    const r = validateRows("LGS", [{ s: "Matematik", d: 10, y: 5, t: ["Üslü İfadeler", "Uydurma Konu"] }]);
    expect(r[0].t).toEqual(["Üslü İfadeler"]);
  });
  it("branş denemesi için soru sayısı değiştirilebilir", () => {
    expect(validateRows("TYT", [{ s: "Matematik", d: 25, y: 5, q: 30 }])[0].q).toBe(30);
  });
  it("bozuk JSON okunmaz", () => {
    expect(parseRows("LGS", "{bozuk")).toBeNull();
    expect(parseRows("LGS", JSON.stringify({ v: 2, r: [] }))).toBeNull();
  });
});

describe("analiz", () => {
  const exams = [
    rec("a", "2026-11-01", "LGS", [{ s: "Matematik", d: 10, y: 6, t: ["Üslü İfadeler"] }, { s: "Türkçe", d: 16, y: 3 }]),
    rec("b", "2026-11-15", "LGS", [{ s: "Matematik", d: 12, y: 3, t: ["Üslü İfadeler", "Kareköklü İfadeler"] }, { s: "Türkçe", d: 14, y: 3 }]),
    rec("c", "2026-11-20", "TYT", [{ s: "Türkçe", d: 30, y: 4 }]),
  ];
  const a = analyzeExams(exams);
  it("türler ayrı tutulur ve tarihe göre sıralanır", () => {
    expect(a.kinds.map((k) => k.kind)).toEqual(["LGS", "TYT"]);
    const lgs = a.kinds[0];
    expect(lgs.series.map((s) => s.id)).toEqual(["a", "b"]);
    expect(lgs.lastNet).toBe(24);
    expect(lgs.delta).toBe(1);
  });
  it("ders değişimi ve zayıftan güçlüye sıralama", () => {
    const lgs = a.kinds[0];
    expect(lgs.subjects[0].subject).toBe("Matematik");
    expect(lgs.subjects.find((s) => s.subject === "Türkçe")!.delta).toBe(-2);
  });
  it("konu eksikleri sayılır", () => {
    expect(a.topicGaps[0]).toMatchObject({ topic: "Üslü İfadeler", count: 2, exams: 2 });
  });
  it("aynı gün girilen denemelerde giriş sırası esas alınır", () => {
    const mk = (id: string, c: string, d: number) => ({ ...rec(id, "2026-12-01", "LGS", [{ s: "Türkçe", d, y: 0 }]), createdAt: c });
    const k = analyzeExams([mk("y", "2026-12-01T10:00:00Z", 12), mk("x", "2026-12-01T09:00:00Z", 10)]).kinds[0];
    expect(k.series.map((s) => s.id)).toEqual(["x", "y"]);
    expect(k.delta).toBe(2);
  });
  it("özet yalnız hesaplanan sayıları içerir", () => {
    const t = examSummaryText(a)!;
    expect(t).toContain("LGS: 2 deneme; son net 24/40 (öncekine göre +1)");
    expect(t).toContain("Üslü İfadeler (2/2 denemede)");
    expect(examSummaryText(analyzeExams([]))).toBeNull();
  });
});

import { buildDailyBrief } from "@/lib/notion/transformers";
describe("günlük özet", () => {
  const st = (name: string, att: string) => ({ id: name, properties: { Student: { title: [{ plain_text: name }] }, Status: { select: { name: "Active" } }, "Attention Status": { formula: { string: att } } } }) as any;
  const task = (overdue: boolean) => ({ id: "t", properties: { Open: { formula: { boolean: true } }, "Is Overdue": { formula: { boolean: overdue } }, "Due Today": { formula: { boolean: false } } } }) as any;
  it("dikkat öğrencisini ve gecikmiş görevi Türkçe yazar", () => {
    const b = buildDailyBrief([], [st("Şermin Yaşar", "Attention"), st("Tomris", "On Track")], [task(true), task(true)], new Date("2026-12-17T07:00:00Z"));
    expect(b.greeting).toBe("Günaydın, Koç.");
    expect(b.body).toBe("Bugün: dikkat: Şermin Yaşar • 2 gecikmiş görev.");
  });
  it("sinyal yoksa İngilizce yazmaz", () => {
    const b = buildDailyBrief([], [], [], new Date("2026-12-17T12:00:00Z"));
    expect(b.body).toBe("Bugün dikkat gerektiren bir durum yok.");
    expect(b.greeting).toBe("İyi günler, Koç.");
  });
});
