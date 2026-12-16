import { Client } from "@notionhq/client";

/** Hata izleme + denetim izi: Notion "System Log" veritabanına yazar. Asla hata fırlatmaz. */
type Entry = { type: "Error" | "Audit"; name: string; action?: string; actor?: string; target?: string; detail?: string; path?: string };

const cut = (s: string | undefined, n = 1900) => maskEmails(s ?? "").slice(0, n);

/** Log metinlerindeki e-posta adreslerini maskeler (ca***@alanadi.com). İşlemi yapan kişi (Actor) maskelenmez. */
export function maskEmails(s: string): string {
  return s.replace(/([A-Za-z0-9._%+-]{1,2})[A-Za-z0-9._%+-]*@([A-Za-z0-9.-]+\.[A-Za-z]{2,})/g, "$1***@$2");
}
let raw: Client | null = null;
const recent = new Map<string, number>();

export function systemLogConfigured(): boolean {
  return !!process.env.NOTION_SYSTEM_LOG_DATABASE_ID && !!process.env.NOTION_TOKEN;
}

export async function writeSystemLog(e: Entry): Promise<boolean> {
  try {
    const db = process.env.NOTION_SYSTEM_LOG_DATABASE_ID;
    const token = process.env.NOTION_TOKEN;
    if (!db || !token) return false;
    // Aynı hata 5 dk içinde tekrar yazılmaz (sel önleme).
    if (e.type === "Error") {
      const key = e.name + e.path;
      const last = recent.get(key);
      if (last && Date.now() - last < 300_000) return false;
      recent.set(key, Date.now());
      if (recent.size > 500) recent.clear();
    }
    raw ??= new Client({ auth: token, timeoutMs: 8000 });
    const properties: Record<string, any> = {
      Name: { title: [{ text: { content: cut(e.name, 200) } }] },
      Type: { select: { name: e.type } },
      At: { date: { start: new Date().toISOString() } },
    };
    if (e.action) properties.Action = { select: { name: cut(e.action, 90) } };
    if (e.actor && e.actor.includes("@")) properties.Actor = { email: e.actor };
    if (e.target) properties.Target = { rich_text: [{ text: { content: cut(e.target) } }] };
    if (e.detail) properties.Detail = { rich_text: [{ text: { content: cut(e.detail) } }] };
    if (e.path) properties.Path = { rich_text: [{ text: { content: cut(e.path, 300) } }] };
    await raw.pages.create({ parent: { database_id: db }, properties });
    return true;
  } catch (err) {
    console.error("system log yazılamadı", err);
    return false;
  }
}

/** Bugün aynı işlem (ör. günlük özet) bu hedef için yapıldı mı? Cron tekrarında çift e-postayı önler. */
export async function auditExists(action: string, target: string, sinceIso: string): Promise<boolean> {
  const db = process.env.NOTION_SYSTEM_LOG_DATABASE_ID;
  const token = process.env.NOTION_TOKEN;
  if (!db || !token) return false;
  const res = await fetch(`https://api.notion.com/v1/databases/${db}/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Notion-Version": "2022-06-28", "Content-Type": "application/json" },
    body: JSON.stringify({
      page_size: 1,
      filter: { and: [
        { property: "Action", select: { equals: action } },
        { property: "Target", rich_text: { equals: maskEmails(target) } },
        { property: "At", date: { on_or_after: sinceIso } },
      ] },
    }),
  });
  if (!res.ok) {
    const t = await res.text();
    // Notion, hiç kullanılmamış bir seçenekle filtrelemeyi 400 ile reddeder: bu "kayıt yok" demektir.
    if (res.status === 400 && /select option .* not found/i.test(t)) return false;
    throw new Error(`System Log sorgulanamadı (${res.status})`);
  }
  const j: any = await res.json();
  return (j.results?.length ?? 0) > 0;
}

// Hata uyarısı: yöneticiye e-posta. Aynı hata 30 dk'da bir, toplam saatte en çok 6 e-posta.
const alerted = new Map<string, number>();
let alertWindow = { start: 0, count: 0 };
async function alertAdmin(msg: string, path?: string, stack?: string) {
  if (path === "mail") return; // e-posta hatası için e-posta denenmez (döngü önleme)
  const to = process.env.ALERT_EMAIL || "cagdas.kocak@bibilenedanis.com";
  const now = Date.now();
  const key = msg + path;
  if ((alerted.get(key) ?? 0) > now - 1_800_000) return;
  if (now - alertWindow.start > 3_600_000) alertWindow = { start: now, count: 0 };
  if (alertWindow.count >= 6) return;
  alerted.set(key, now);
  alertWindow.count++;
  try {
    const { sendMail, esc } = await import("@/lib/mail/mail.server");
    await sendMail(to, `Koç360 hata: ${msg.slice(0, 80)}`, `${msg}\nSayfa: ${path ?? "-"}\n\n${stack ?? ""}`,
      `<p><b>${esc(msg)}</b></p><p>Sayfa: ${esc(path ?? "-")}</p><pre style="font-size:11px;white-space:pre-wrap">${esc((stack ?? "").slice(0, 1500))}</pre>`, { noAlert: true });
  } catch {}
}

export async function logError(error: unknown, path?: string): Promise<void> {
  const msg = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  const stack = error instanceof Error ? error.stack : undefined;
  if (/erişim yetkiniz yok|Oturum açmanız gerekiyor/i.test(msg)) return; // beklenen yetki reddi, hata değil
  const written = await writeSystemLog({ type: "Error", name: msg.slice(0, 200), detail: stack ?? msg, path });
  if (written) await alertAdmin(msg, path, stack);
}

async function currentActor(): Promise<string | undefined> {
  try {
    const { getCurrentUser } = await import("@/lib/auth/session.server");
    const u = await getCurrentUser();
    return u.signedIn ? u.email : undefined;
  } catch {
    return undefined;
  }
}

export async function logAudit(action: string, target: string, detail?: string): Promise<void> {
  await writeSystemLog({ type: "Audit", name: `${action} — ${target}`.slice(0, 200), action, target, detail, actor: await currentActor() });
}

const titleOf = (props: any): string => {
  for (const v of Object.values(props ?? {}) as any[]) if (v?.title?.[0]) return v.title.map((t: any) => t.text?.content ?? t.plain_text ?? "").join("");
  return "";
};

/** Notion istemcisinin yazma çağrılarını denetim izine bağlar (değerler değil, alan adları yazılır). */
export function withAudit(client: Client): Client {
  if (!systemLogConfigured()) return client;
  const pages = client.pages as any;
  const create = pages.create.bind(pages);
  const update = pages.update.bind(pages);
  pages.create = async (args: any) => {
    const res = await create(args);
    const db = args?.parent?.database_id ?? args?.parent?.data_source_id ?? args?.parent?.page_id ?? "";
    await logAudit("Oluşturma", db ? `${titleOf(args?.properties) || res?.id} (${db})` : titleOf(args?.properties) || res?.id, `Alanlar: ${Object.keys(args?.properties ?? {}).join(", ")}`);
    return res;
  };
  pages.update = async (args: any) => {
    const res = await update(args);
    const action = args?.archived === true || args?.in_trash === true ? "Silme" : "Güncelleme";
    await logAudit(action, String(args?.page_id ?? ""), `Alanlar: ${Object.keys(args?.properties ?? {}).join(", ") || "-"}`);
    return res;
  };
  const blocks = client.blocks as any;
  const del = blocks.delete.bind(blocks);
  blocks.delete = async (args: any) => {
    const res = await del(args);
    await logAudit("Blok silme", String(args?.block_id ?? ""));
    return res;
  };
  const append = blocks.children.append.bind(blocks.children);
  blocks.children.append = async (args: any) => {
    const res = await append(args);
    await logAudit("İçerik ekleme", String(args?.block_id ?? ""));
    return res;
  };
  return client;
}
