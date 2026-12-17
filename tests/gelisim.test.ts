import { describe, expect, it } from "vitest";
import { topicMap, streaks, badges, mapSubjects } from "@/lib/progress/progress";
import type { ExamRecord } from "@/lib/exams/analysis";

const ex = (date: string, t: string[], s = "Matematik"): ExamRecord => ({ id: date, title: date, date, kind: "LGS", rows: [{ s, q: 20, d: 10, y: 5, t }], net: 8.33, totalQuestions: 20, enteredBy: "Coach" });
const state = (nodes: ReturnType<typeof topicMap>, topic: string) => nodes.find((n) => n.topic === topic)!.state;

describe("konu haritası", () => {
  it("veri yoksa ölçülmedi; yüzde yok", () => {
    const n = topicMap("LGS", "Matematik", [], []);
    expect(n.length).toBe(12);
    expect(n.every((x) => x.state === "olculmedi")).toBe(true);
  });
  it("son denemede yanlış → eksik", () => {
    expect(state(topicMap("LGS", "Matematik", [ex("2026-12-01", ["Üslü İfadeler"])], []), "Üslü İfadeler")).toBe("eksik");
  });
  it("sonraki iki işaretli denemede temiz → toparlandı", () => {
    const e = [ex("2026-11-01", ["Üslü İfadeler"]), ex("2026-11-15", ["Eşitsizlikler"]), ex("2026-12-01", ["Eşitsizlikler"])];
    const n = topicMap("LGS", "Matematik", e, []);
    expect(state(n, "Üslü İfadeler")).toBe("toparlandi");
    expect(state(n, "Eşitsizlikler")).toBe("eksik");
  });
  it("konusu işaretlenmemiş deneme ölçüm sayılmaz", () => {
    const e = [ex("2026-11-01", ["Üslü İfadeler"]), ex("2026-11-15", []), ex("2026-12-01", [])];
    expect(state(topicMap("LGS", "Matematik", e, []), "Üslü İfadeler")).toBe("eksik");
  });
  it("eksik çıktıktan sonra programda çalışıldı → çalışıldı", () => {
    const e = [ex("2026-12-02", ["Üslü İfadeler"])];
    const n = topicMap("LGS", "Matematik", e, [{ s: "Matematik", k: "Üslü İfadeler", weekStart: "2026-12-07" }]);
    expect(state(n, "Üslü İfadeler")).toBe("calisildi");
    const old = topicMap("LGS", "Matematik", e, [{ s: "Matematik", k: "Üslü İfadeler", weekStart: "2026-11-23" }]);
    expect(state(old, "Üslü İfadeler")).toBe("eksik");
  });
  it("haritada yalnız denemede girilen dersler", () => {
    expect(mapSubjects([ex("2026-12-01", [])], null)).toEqual([{ kind: "LGS", subjects: ["Matematik"] }]);
    expect(mapSubjects([], "LGS")[0].subjects.length).toBe(6);
  });
});

describe("seri ve rozet", () => {
  it("bugün girilmediyse dünden sayar", () => {
    expect(streaks(["2026-12-14", "2026-12-15", "2026-12-16"], "2026-12-17")).toEqual({ current: 3, best: 3 });
    expect(streaks(["2026-12-10", "2026-12-11", "2026-12-17"], "2026-12-17")).toEqual({ current: 1, best: 2 });
    expect(streaks([], "2026-12-17")).toEqual({ current: 0, best: 0 });
  });
  it("net rekoru yalnız öncekileri geçince", () => {
    const a = { ...ex("2026-11-01", []), net: 10 };
    const b = { ...ex("2026-12-01", []), net: 12 };
    const get = (xs: ExamRecord[]) => badges({ logDates: [], today: "2026-12-17", exams: xs, plan: null, tasksDone: 0, toparlandi: 0 }).find((x) => x.id === "net-rekoru")!.earned;
    expect(get([a, b])).toBe(true);
    expect(get([b, { ...a, date: "2026-12-10" }])).toBe(false);
  });
});
