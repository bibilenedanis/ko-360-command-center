import { describe, expect, it } from "vitest";
import { applyTemplate, mapKarne, mapTemplateRows, matchTopic, parseQuestionNumbers, resolveSubject } from "../src/lib/exams/topicmatch";

const karne = {"sinav":"ÖZDEBİR YAYINLARI - TYT DENEME 4","sonuclar":[{"ders":"Türkçe","soru":40,"dogru":31,"yanlis":5,"bos":4},{"ders":"Sosyal Bilimler","soru":20,"dogru":12,"yanlis":4,"bos":4},{"ders":"Temel Matematik","soru":40,"dogru":22,"yanlis":6,"bos":12},{"ders":"Fen Bilimleri","soru":20,"dogru":9,"yanlis":5,"bos":6}],"konular":[{"ders":"Türkçe","konu":"Paragraf","yanlis":3,"bos":0},{"ders":"Türkçe","konu":"Noktalama İşaretleri","yanlis":1,"bos":1},{"ders":"Türkçe","konu":"Filimsiler","yanlis":1,"bos":0},{"ders":"Tarih","konu":"Milli Mücadele","yanlis":2,"bos":0},{"ders":"Coğrafya","konu":"İklim Bilgisi","yanlis":1,"bos":0},{"ders":"Felsefe","konu":"Bilgi Felsefesi","yanlis":1,"bos":0},{"ders":"Matematik","konu":"Problemler","yanlis":3,"bos":4},{"ders":"Matematik","konu":"Fonksiyonlar","yanlis":2,"bos":0},{"ders":"Geometri","konu":"Üçgende Benzerlik","yanlis":1,"bos":2},{"ders":"Fizik","konu":"Elektrostatik","yanlis":2,"bos":0},{"ders":"Kimya","konu":"Mol Kavramı","yanlis":2,"bos":0},{"ders":"Biyoloji","konu":"Kalitim","yanlis":1,"bos":0},{"ders":"Fizik","konu":"Optik","yanlis":0,"bos":0}]};

describe("konu eşleme", () => {
  it("karne dökümünü kataloğa eşler, uydurmaz", () => {
    const m = mapKarne("TYT", karne);
    expect(m.rows.map((r) => r.s)).toEqual(["Türkçe", "Matematik"]);
    expect(m.groups.map((g) => g.name)).toEqual(["Sosyal Bilimler", "Fen Bilimleri"]);
    const t = m.topics.map((x) => `${x.s}/${x.t}`);
    expect(t).toEqual(expect.arrayContaining([
      "Türkçe/Paragraf", "Türkçe/Noktalama İşaretleri", "Türkçe/Fiilimsiler", "Tarih/Milli Mücadele", "Coğrafya/İklim Bilgisi",
      "Felsefe/Bilgi Felsefesi", "Matematik/Problemler", "Matematik/Fonksiyonlar", "Matematik/Geometri: Üçgende Benzerlik",
      "Fizik/Elektrostatik", "Kimya/Kimyanın Temel Kanunları ve Mol", "Biyoloji/Kalıtım",
    ]));
    expect(t).not.toContain("Fizik/Optik"); // tamamı doğru
    expect(t.length).toBe(12);
    expect(matchTopic("TYT", "Fizik", "Hareket")).toBe("Hareket ve Kuvvet");
    expect(matchTopic("LGS", "Türkçe", "Filsimseler")).toBe("Fiilimsiler");
    expect(matchTopic("LGS", "Fen Bilimleri", "Mevsimer ve İklim")).toBe("Mevsimler ve İklim");
  });
  it("belirsiz veya alakasız ad eşleşmez", () => {
    expect(matchTopic("AYT", "Fizik", "Hareket")).toBeNull();
    expect(matchTopic("TYT", "Kimya", "Uzay Yolculuğu")).toBeNull();
    expect(resolveSubject("LGS", "T.C. İnkılap Tarihi ve Atatürkçülük")).toEqual({ type: "subject", subject: "T.C. İnkılap Tarihi" });
    expect(resolveSubject("AYT", "Türk Dili ve Edebiyatı")).toEqual({ type: "subject", subject: "Edebiyat" });
  });
  it("soru numaraları ve şablon", () => {
    expect(parseQuestionNumbers("3, 7 12-14, 99, x", 40)).toEqual([3, 7, 12, 13, 14]);
    const map = Array(20).fill(null); map[2] = "Paragraf"; map[6] = "Paragraf"; map[11] = "Fiilimsiler";
    expect(applyTemplate(20, map, [3, 7], [12, 15])).toEqual({ d: 16, y: 2, topics: ["Paragraf", "Fiilimsiler"], missing: [15] });
  });
  it("konu tablosu dökümünden şablon", () => {
    const r = mapTemplateRows("LGS", { satirlar: [
      { ders: "Türkçe", soru_no: 1, konu: "Sözcükte Anlam" }, { ders: "Türkçe", soru_no: 2, konu: "Paragrafta Anlam" },
      { ders: "Matematik", soru_no: 1, konu: "Çarpanlar ve Katlar" }, { ders: "Fen", soru_no: 5, konu: "DNA ve Genetik Kod" },
      { ders: "Türkçe", soru_no: 30, konu: "Paragraf" },
    ] });
    expect(r.map["Türkçe"][0]).toBe("Sözcükte Anlam");
    expect(r.map["Türkçe"][1]).toBe("Paragraf");
    expect(r.map["Fen Bilimleri"][4]).toBe("DNA ve Genetik Kod");
    expect(r.unmatched.length).toBe(1);
  });
});

import { buildRecord, validateRows } from "../src/lib/exams/analysis";
describe("onay bekleyen konular", () => {
  it("öneri ve eşleşmeyen alanları saklanır, analize girmez", () => {
    const rows = validateRows("LGS", [{ s: "Türkçe", d: 15, y: 3, p: [{ t: "Paragraf", k: "karne" }, { t: "Uydurma", k: "foto" }], u: ["Mol Kavramı"] }]);
    expect(rows[0]).toEqual({ s: "Türkçe", q: 20, d: 15, y: 3, p: [{ t: "Paragraf", k: "karne" }], u: ["Mol Kavramı"] });
    const rec = buildRecord({ id: "x", title: "t", date: "2026-12-01", kind: "LGS", results: JSON.stringify({ v: 1, r: rows }), enteredBy: "Student" });
    expect(rec?.pending).toBe(true);
  });
});
