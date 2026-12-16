import { describe, it, expect, vi } from "vitest";

// Notion kesintisini taklit eder: her çağrı 503 hatası verir.
vi.mock("@/lib/notion/client.server", () => {
  const fail = () => Promise.reject(Object.assign(new Error("service_unavailable"), { code: "service_unavailable", status: 503 }));
  return { createNotionClient: () => ({ ok: true, client: { pages: { retrieve: fail, update: fail, create: fail } } }) };
});
vi.mock("@/lib/system/log.server", () => ({ logError: vi.fn(async () => {}), logAudit: vi.fn(async () => {}) }));

describe("Notion kesintisi", () => {
  it("AI özeti kaydedilemezse 'saved: false' döner, sahte başarı vermez ve hata kaydı yazılır", { timeout: 60000 }, async () => {
    const { createSessionBrief } = await import("@/lib/sessions/repository.server");
    const log = await import("@/lib/system/log.server");
    const r = await createSessionBrief({
      sessionId: "s1", studentId: "st1",
      brief: { currentSituation: "a", progressSinceLastSession: "b", risks: [], opportunities: [], recommendedDiscussionTopics: ["c"], recommendedActions: ["d"], coachChecklist: [], confidence: 0.4 },
      promptVersion: "t", provider: "test", model: "test", confidence: 0.4, generationDuration: 1,
    } as any);
    expect(r.saved).toBe(false);
    expect(log.logError).toHaveBeenCalled();
  });
});
