import { describe, it, expect, vi, beforeEach } from "vitest";

const sendSpy = vi.fn();
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail: sendSpy }) } }));
const logError = vi.fn(async () => {});
const logAudit = vi.fn(async () => {});
vi.mock("@/lib/system/log.server", () => ({ logError, logAudit }));

process.env.SMTP_USER = "test"; process.env.SMTP_PASS = "test";
const err = (msg: string, responseCode?: number) => Object.assign(new Error(msg), responseCode ? { responseCode } : {});

describe("Brevo hata senaryosu", () => {
  beforeEach(() => { sendSpy.mockReset(); logError.mockClear(); logAudit.mockClear(); });

  it("geçici bağlantı hatası 2 kez, sonra başarı → 3 deneme, tek başarılı gönderim, hata kaydı yok", { timeout: 20000 }, async () => {
    sendSpy.mockRejectedValueOnce(err("ECONNRESET")).mockRejectedValueOnce(err("ETIMEDOUT")).mockResolvedValueOnce({ messageId: "x" });
    const { sendMail } = await import("@/lib/mail/mail.server");
    expect(await sendMail("veli@example.com", "Konu", "Metin")).toBe(true);
    expect(sendSpy).toHaveBeenCalledTimes(3);
    expect(logAudit).toHaveBeenCalledTimes(1);
    expect(logError).not.toHaveBeenCalled();
  });

  it("sağlayıcı 421 (geçici ret) hep → 3 deneme, false, tek hata kaydı, alıcı maskelenecek metinde", { timeout: 20000 }, async () => {
    sendSpy.mockRejectedValue(err("421 Service not available", 421));
    const { sendMail } = await import("@/lib/mail/mail.server");
    expect(await sendMail("veli@example.com", "Konu", "Metin")).toBe(false);
    expect(sendSpy).toHaveBeenCalledTimes(3);
    expect(logError).toHaveBeenCalledTimes(1);
    expect(String((logError.mock.calls[0] as any)[0].message)).toContain("E-posta gönderilemedi");
    expect(logAudit).not.toHaveBeenCalled();
  });

  it("kalıcı ret 535 (kimlik) → tek deneme, tekrar gönderim yok, hata kaydı", { timeout: 20000 }, async () => {
    sendSpy.mockRejectedValue(err("535 Authentication failed", 535));
    const { sendMail } = await import("@/lib/mail/mail.server");
    expect(await sendMail("veli@example.com", "Konu", "Metin")).toBe(false);
    expect(sendSpy).toHaveBeenCalledTimes(1);
    expect(logError).toHaveBeenCalledTimes(1);
  });
});
