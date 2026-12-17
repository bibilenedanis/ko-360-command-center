import { describe, expect, it } from "vitest";
import { parseLooseJson, capDailyQuestions, completion, dailyCapacity, examPhase, mondayOf, ruleDraft, sanitizeItems, trackFromGrade, GENERAL_EXAM } from "@/lib/plans/plan";
import { analyzeExams, buildRecord, serializeRows, validateRows } from "@/lib/exams/analysis";

describe("program yardımcıları", () => {
  it("pazartesi hesabı", () => {
    expect(mondayOf("2026-12-17")).toBe("2026-12-14");
    expect(mondayOf("2026-12-20")).toBe("2026-12-14");
    expect(mondayOf("2026-12-21")).toBe("2026-12-21");
  });
  it("sınıftan hedef sınav", () => {
    expect(trackFromGrade("8")).toBe("LGS");
    expect(trackFromGrade("12")).toBe("YKS");
    expect(trackFromGrade("8", ["TYT"])).toBe("YKS");
    expect(trackFromGrade(null)).toBeNull();
  });
  it("dönem sınava kalan süreye göre", () => {
    expect(examPhase("LGS", "8", "2026-12-17").key).toBe("konu");
    expect(examPhase("LGS", "8", "2027-03-01").key).toBe("pekistirme");
    expect(examPhase("YKS", "12", "2027-05-10").key).toBe("deneme");
    expect(examPhase("YKS", "10", "2027-05-10").key).toBe("temel");
  });
  it("kapasite günlüklerden, yoksa varsayılan", () => {
    expect(dailyCapacity("LGS", [])).toEqual({ value: 80, fromLogs: false });
    expect(dailyCapacity("LGS", [{ date: "a", questions: 100 }, { date: "b", questions: 100 }, { date: "c", questions: 100 }]).value).toBe(110);
  });
});

describe("AI çıktısı temizleme", () => {
  it("izinsiz ders atılır, listede olmayan konu düşer, aşırı soru kırpılır", () => {
    const items = sanitizeItems("LGS", [
      { d: 0, s: "Matematik", k: "Üslü İfadeler", a: "Konu", q: 40 },
      { d: 0, s: "Kimya", a: "Soru", q: 20 },
      { d: 1, s: "Türkçe", k: "Uydurma", a: "Soru", q: 9999 },
      { d: 9, s: "Türkçe", a: "Soru" },
      { d: 6, s: GENERAL_EXAM, a: "Deneme" },
    ]);
    expect(items.map((i) => i.s)).toEqual(["Matematik", "Türkçe", GENERAL_EXAM]);
    expect(items[1].k).toBeUndefined();
    expect(items[1].q).toBe(300);
  });
  it("öğrenci işareti AI girişinde alınmaz", () => {
    expect(sanitizeItems("LGS", [{ d: 0, s: "Türkçe", a: "Soru", done: true }], false)[0].done).toBeUndefined();
  });
  it("gün toplamı kapasitenin %120'sine indirilir", () => {
    const items = capDailyQuestions(sanitizeItems("LGS", [{ d: 0, s: "Türkçe", a: "Soru", q: 100 }, { d: 0, s: "Matematik", a: "Soru", q: 100 }]), 50);
    expect(items.reduce((a, i) => a + (i.q ?? 0), 0)).toBeLessThanOrEqual(60);
  });
  it("tamamlama yüzdesi", () => {
    expect(completion([{ id: "a", d: 0, s: "x", a: "Soru", done: true }, { id: "b", d: 0, s: "x", a: "Soru" }])).toEqual({ total: 2, done: 1, pct: 50 });
  });
});

describe("kural tabanlı taslak", () => {
  const base = { grade: "8", today: "2026-12-17", weekStart: "2026-12-21", capacity: { value: 90, fromLogs: false }, previousCompletion: null };
  it("eksik konu öne alınır", () => {
    const ex = buildRecord({ id: "a", title: "a", date: "2026-12-01", kind: "LGS", results: serializeRows(validateRows("LGS", [{ s: "Matematik", d: 8, y: 6, t: ["Kareköklü İfadeler"] }])), enteredBy: null })!;
    const r = ruleDraft({ ...base, track: "LGS", phase: examPhase("LGS", "8", "2026-12-17"), analysis: analyzeExams([ex]) });
    expect(r.items[0]).toMatchObject({ d: 0, s: "Matematik", k: "Kareköklü İfadeler", a: "Konu" });
    expect(r.items.filter((i) => i.a === "Deneme").length).toBe(1);
    expect(r.rationale).toContain("Kareköklü İfadeler");
  });
  it("veri yoksa genel program", () => {
    const r = ruleDraft({ ...base, track: "LGS", phase: examPhase("LGS", "8", "2026-12-17"), analysis: analyzeExams([]) });
    expect(new Set(r.items.map((i) => i.d)).size).toBe(7);
    expect(r.rationale).toContain("deneme verisi olmadığı");
  });
});

describe("bozuk JSON onarımı", () => {
  it("tek tırnak karışımını onarır, Türkçe kesme işaretine dokunmaz", () => {
    const j = parseLooseJson(`{"gerekce": "Fen Bilimleri'de eksik var.','items':[{'d':0,'s':'Türkçe','k':"Dünya'nın Şekli",'a':'Soru','q':20}]}`);
    expect(j.gerekce).toBe("Fen Bilimleri'de eksik var.");
    expect(j.items[0]).toMatchObject({ d: 0, s: "Türkçe", k: "Dünya'nın Şekli" });
  });
  it("onarılamazsa null", () => expect(parseLooseJson("tamamen bozuk")).toBeNull());
});
