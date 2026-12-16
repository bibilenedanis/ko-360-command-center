import nodemailer from "nodemailer";
import { logError, logAudit } from "@/lib/system/log.server";

/** Brevo SMTP üzerinden e-posta. Yapılandırma yoksa sessizce atlar; hata akışı bozmaz. */
export function mailConfigured(): boolean {
  return !!process.env.SMTP_USER && !!process.env.SMTP_PASS;
}

let transport: ReturnType<typeof nodemailer.createTransport> | null = null;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Geçici hatalarda 3 deneme (0 / 1 sn / 3 sn). Kalıcı başarısızlık System Log'a "E-posta gönderilemedi" olarak yazılır. */
export async function sendMail(to: string, subject: string, text: string, html?: string, _opts?: { noAlert?: boolean }): Promise<boolean> {
  if (!mailConfigured() || !to.includes("@")) return false;
  transport ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp-relay.brevo.com",
    port: Number(process.env.SMTP_PORT || 587),
    secure: false,
    auth: { user: process.env.SMTP_USER!, pass: process.env.SMTP_PASS! },
  });
  let lastErr: unknown;
  for (const wait of [0, 1000, 3000]) {
    if (wait) await sleep(wait);
    try {
      await transport.sendMail({ from: process.env.MAIL_FROM || "Koç360 <info@bibilenedanis.com>", to, subject, text, html });
      await logAudit("E-posta", to, subject);
      return true;
    } catch (err: any) {
      lastErr = err;
      const code = Number(err?.responseCode ?? 0);
      if (code >= 500 && code < 600 && code !== 521) break; // kalıcı ret (adres/kimlik): tekrar deneme
    }
  }
  const e = new Error(`E-posta gönderilemedi: ${to} — ${lastErr instanceof Error ? lastErr.message : String(lastErr)}`);
  await logError(e, "mail");
  return false;
}

export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export function layout(title: string, bodyHtml: string): string {
  return `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#1a1a1a"><p style="font-size:20px;font-weight:800;margin:0 0 4px">Koç360</p><h2 style="font-size:17px;margin:12px 0">${esc(title)}</h2>${bodyHtml}<p style="font-size:11px;color:#888;margin-top:28px">Bu e-posta Koç360 tarafından gönderildi. <a href="${appOrigin()}/kvkk" style="color:#888">KVKK Aydınlatma Metni</a></p></div>`;
}

export function appOrigin(): string {
  return process.env.APP_ORIGIN || "https://koc360.bibilenedanis.com";
}
