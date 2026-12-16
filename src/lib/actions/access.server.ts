import { getCurrentUser, type SessionUser } from "@/lib/auth/session.server";
import { getCoachEmail } from "@/lib/auth/scope";
import { createNotionClient } from "@/lib/notion/client.server";
import { fetchStudents, resolveDataSourceId, type RawNotionPage } from "@/lib/notion/queries.server";
import { extractRelationIds } from "@/lib/notion/transformers";

export type StaffUser = Extract<SessionUser, { signedIn: true }> & { role: "admin" | "coach" };

/** Yalnız yönetici veya koç. */
export async function requireStaff(): Promise<StaffUser> {
  const user = await getCurrentUser();
  if (!user.signedIn || (user.role !== "admin" && user.role !== "coach")) {
    throw new Error("Bu işlem için yetkiniz yok.");
  }
  return user as StaffUser;
}

/** Yalnız yönetici (teşhis sayfaları vb.). */
export async function requireAdmin(): Promise<StaffUser> {
  const user = await requireStaff();
  if (user.role !== "admin") throw new Error("Bu işlem için yetkiniz yok.");
  return user;
}

/** Öğrenciye erişim: yönetici hepsine, koç yalnız "Koç E-posta" kendisi olan öğrenciye. */
export async function assertStudentAccess(studentId: string): Promise<{ user: StaffUser; student: RawNotionPage }> {
  const user = await requireStaff();
  const res = await fetchStudents();
  if (!res.ok) throw new Error("Öğrenciler yüklenemedi.");
  const student = res.data.find((p) => p.id === studentId);
  if (!student) throw new Error("Öğrenci bulunamadı.");
  if (user.role === "coach" && getCoachEmail(student) !== user.email.toLowerCase()) {
    throw new Error("Bu öğrenci için yetkiniz yok.");
  }
  return { user, student };
}

/**
 * Var olan bir Notion sayfasını değiştirmeden önce: sayfa beklenen veritabanında mı,
 * bağlı öğrenciye erişim var mı? Öğrenci kimliğini döndürür.
 */
export async function assertPageAccess(pageId: string, databaseId: string | undefined): Promise<{ user: StaffUser; studentId: string; page: any }> {
  if (!databaseId) throw new Error("Veritabanı yapılandırılmamış.");
  const c = createNotionClient();
  if (!c.ok) throw new Error(c.message);
  const dataSourceId = await resolveDataSourceId(databaseId);
  let page: any;
  try {
    page = await c.client.pages.retrieve({ page_id: pageId });
  } catch {
    throw new Error("Kayıt bulunamadı.");
  }
  const parent = page?.parent;
  const okParent =
    (parent?.type === "data_source_id" && parent.data_source_id === dataSourceId) ||
    (parent?.type === "database_id" && parent.database_id.replace(/-/g, "") === databaseId.replace(/-/g, ""));
  if (!okParent) throw new Error("Kayıt bulunamadı.");
  const studentId = extractRelationIds(page.properties ?? {}, "Student")[0];
  if (!studentId) throw new Error("Kayda bağlı öğrenci yok.");
  const { user } = await assertStudentAccess(studentId);
  return { user, studentId, page };
}

export function titleProp(text: string) {
  return { title: [{ text: { content: text } }] };
}
export function textProp(text: string | undefined | null) {
  const t = (text ?? "").trim();
  return { rich_text: t ? [{ text: { content: t.slice(0, 1990) } }] : [] };
}
export function selectProp(value: string | undefined | null) {
  return { select: value ? { name: value } : null };
}
export function dateProp(start: string | undefined | null, end?: string | null) {
  return { date: start ? { start, ...(end ? { end } : {}) } : null };
}
export function numberProp(n: number | undefined | null) {
  return { number: typeof n === "number" && Number.isFinite(n) ? n : null };
}
export function relationProp(ids: (string | undefined | null)[]) {
  return { relation: ids.filter((x): x is string => !!x).map((id) => ({ id })) };
}

/** Görüşme sayfası: Sessions veritabanında mı ve bağlı öğrenciye erişim var mı? */
export async function assertSessionAccess(sessionId: string) {
  return assertPageAccess(sessionId, process.env.NOTION_SESSIONS_DATABASE_ID);
}
