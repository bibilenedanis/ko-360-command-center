import { describe, expect, it } from "vitest";
import { EXAM_CATALOG, catalog, curriculumForGrade, knownTopics, subjectDef } from "@/lib/exams/catalog";
import { validateRows } from "@/lib/exams/analysis";
import { sanitizeItems, subjectTopics } from "@/lib/plans/plan";
import { topicMap } from "@/lib/progress/progress";

describe("Maarif konu listesi", () => {
  it("sınıfa göre program seçer: 8., 12. ve mezun mevcut program, diğerleri Maarif", () => {
    expect(curriculumForGrade("7")).toBe("maarif");
    expect(curriculumForGrade("11")).toBe("maarif");
    expect(curriculumForGrade("9")).toBe("maarif");
    expect(curriculumForGrade("Hazırlık")).toBe("maarif");
    expect(curriculumForGrade("8")).toBe("2018");
    expect(curriculumForGrade("12")).toBe("2018");
    expect(curriculumForGrade("Mezun")).toBe("2018");
    expect(curriculumForGrade(null)).toBe("2018");
  });

  it("mevcut program değişmez; Maarif farklı konu verir, ders ve soru sayısı aynı kalır", () => {
    expect(catalog("LGS")).toBe(EXAM_CATALOG.LGS);
    const m = catalog("LGS", "maarif");
    expect(m.map((s) => [s.name, s.questions])).toEqual(EXAM_CATALOG.LGS.map((s) => [s.name, s.questions]));
    const mat = subjectDef("LGS", "Matematik", "maarif")!;
    expect(mat.topics).toContain("Doğrusal Fonksiyonların Grafikleri");
    expect(mat.topics).not.toContain("Çarpanlar ve Katlar");
    // Türkçe için Maarif listesi yok: mevcut liste kullanılır
    expect(subjectDef("LGS", "Türkçe", "maarif")!.topics).toEqual(subjectDef("LGS", "Türkçe")!.topics);
  });

  it("Maarif TYT/AYT matematiğinde geometri konuları önekli", () => {
    expect(subjectDef("TYT", "Matematik", "maarif")!.topics.some((t) => t.startsWith("Geometri: "))).toBe(true);
    expect(subjectDef("AYT", "Matematik", "maarif")!.topics).toContain("Fonksiyonların Türevi");
  });

  it("kayıtlar iki listeden de konu kabul eder", () => {
    expect(knownTopics("LGS", "Matematik")).toEqual(expect.arrayContaining(["Çarpanlar ve Katlar", "Pisagor Bağıntısı"]));
    const rows = validateRows("LGS", [{ s: "Matematik", d: 10, y: 5, t: ["Pisagor Bağıntısı", "Çarpanlar ve Katlar", "Uydurma Konu"] }]);
    expect(rows[0].t).toEqual(["Pisagor Bağıntısı", "Çarpanlar ve Katlar"]);
  });

  it("program ve gelişim haritası seçilen listeyi kullanır", () => {
    expect(subjectTopics("LGS", "maarif").Matematik).toContain("Pisagor Bağıntısı");
    expect(subjectTopics("LGS").Matematik).not.toContain("Pisagor Bağıntısı");
    const items = sanitizeItems("LGS", [{ id: "a", d: 0, s: "Matematik", k: "Pisagor Bağıntısı", a: "konu", m: 30 }]);
    expect(items[0]?.k).toBe("Pisagor Bağıntısı");
    expect(topicMap("LGS", "Matematik", [], [], "maarif").map((n) => n.topic)).toContain("Pisagor Bağıntısı");
  });
});
