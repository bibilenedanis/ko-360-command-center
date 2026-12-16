import { describe, it, expect, beforeAll } from "vitest";
import { maskEmails } from "@/lib/system/log.server";

describe("log maskeleme", () => {
  it("e-posta adreslerini maskeler", () => {
    expect(maskEmails("veli: ayse.yilmaz@gmail.com gönderildi")).toBe("veli: ay***@gmail.com gönderildi");
    expect(maskEmails("a+b@x.co ve c@y.com")).toBe("a+***@x.co ve c***@y.com");
    expect(maskEmails("e-posta yok")).toBe("e-posta yok");
  });
});

describe("veli linki anahtarı", () => {
  beforeAll(() => { process.env.REPORT_SHARE_SECRET = "test-gizli"; process.env.CLERK_SECRET_KEY = "eski-gizli"; });
  it("32 haneli, deterministik ve rapora özel", { timeout: 60000 }, async () => {
    const { shareToken } = await import("@/lib/reports/reports.server");
    const a = shareToken("438a38ea-0000-0000-0000-000000000001");
    expect(a).toMatch(/^[0-9a-f]{32}$/);
    expect(shareToken("438a38ea-0000-0000-0000-000000000001")).toBe(a);
    expect(shareToken("438a38ea-0000-0000-0000-000000000002")).not.toBe(a);
  });
  it("gizli anahtar yoksa üretmez (tahmin edilebilir yedek yok)", async () => {
    const { shareToken } = await import("@/lib/reports/reports.server");
    const s1 = process.env.REPORT_SHARE_SECRET, s2 = process.env.CLERK_SECRET_KEY;
    delete process.env.REPORT_SHARE_SECRET; delete process.env.CLERK_SECRET_KEY;
    expect(() => shareToken("x")).toThrow();
    process.env.REPORT_SHARE_SECRET = s1; process.env.CLERK_SECRET_KEY = s2;
  });
});
