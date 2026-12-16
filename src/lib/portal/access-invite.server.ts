import { createServerFn } from "@tanstack/react-start";
import { logAudit } from "@/lib/system/log.server";
import { getRequest } from "@tanstack/react-start/server";
import { clerkClient } from "@clerk/tanstack-react-start/server";
import { assertStudentAccess } from "@/lib/actions/access.server";
import { invalidateUserCache } from "@/lib/auth/session.server";
import { createNotionClient } from "@/lib/notion/client.server";
import { extractRelationIds } from "@/lib/notion/transformers";

type PortalRole = "student" | "parent";
const sameId = (a: string, b: string) => a.replace(/-/g, "") === b.replace(/-/g, "");

function origin(): string {
  const u = new URL(getRequest().url);
  return `${u.protocol}//${u.host}`;
}

function idsOf(meta: Record<string, unknown> | undefined): string[] {
  const v = meta?.studentIds;
  if (Array.isArray(v)) return v.filter((x): x is string => typeof x === "string");
  return typeof meta?.studentId === "string" ? [meta.studentId as string] : [];
}

async function parentEmails(student: any): Promise<string[]> {
  const ids = extractRelationIds(student.properties ?? {}, "Parents");
  const c = createNotionClient();
  if (!c.ok || !ids.length) return [];
  const pages = await Promise.all(ids.map((id) => c.client.pages.retrieve({ page_id: id }).catch(() => null)));
  return pages
    .map((p: any) => (p?.properties?.Email?.type === "email" ? p.properties.Email.email : null))
    .filter((e): e is string => !!e);
}

/** Öğrenci 360: bu öğrenciye bağlı öğrenci/veli hesapları ve bekleyen davetler. */
export const listPortalAccess = createServerFn({ method: "GET" })
  .validator((d: unknown) => {
    const x = d as { studentId?: unknown };
    if (typeof x?.studentId !== "string") throw new Error("Öğrenci gerekli.");
    return { studentId: x.studentId };
  })
  .handler(async ({ data }) => {
    const { student } = await assertStudentAccess(data.studentId);
    const clerk = clerkClient();
    const [users, invitations, suggested] = await Promise.all([
      clerk.users.getUserList({ limit: 200 }),
      clerk.invitations.getInvitationList({ status: "pending" } as any),
      parentEmails(student),
    ]);
    const userList = (users as any).data ?? users;
    const invList = (invitations as any).data ?? invitations;
    const accounts = userList
      .filter((u: any) => ["student", "parent"].includes(u.publicMetadata?.role) && idsOf(u.publicMetadata).some((id) => sameId(id, data.studentId)))
      .map((u: any) => ({ id: u.id, email: u.primaryEmailAddress?.emailAddress ?? "", role: u.publicMetadata.role as PortalRole }));
    const pending = invList
      .filter((i: any) => ["student", "parent"].includes(i.publicMetadata?.role) && idsOf(i.publicMetadata).some((id) => sameId(id, data.studentId)))
      .map((i: any) => ({ id: i.id, email: i.emailAddress, role: i.publicMetadata.role as PortalRole }));
    return { accounts, pending, suggestedParentEmail: suggested[0] ?? null };
  });

/** Koç, öğrenciyi veya veliyi e-postayla davet eder; hesap varsa öğrenci kaydı hesaba eklenir. */
export const invitePortalUser = createServerFn({ method: "POST" })
  .validator((d: unknown) => {
    const x = d as { studentId?: unknown; email?: unknown; role?: unknown };
    if (typeof x?.studentId !== "string") throw new Error("Öğrenci gerekli.");
    if (x.role !== "student" && x.role !== "parent") throw new Error("Rol geçersiz.");
    const email = typeof x.email === "string" ? x.email.trim().toLowerCase() : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Geçerli bir e-posta girin.");
    return { studentId: x.studentId, email, role: x.role as PortalRole };
  })
  .handler(async ({ data }) => {
    await assertStudentAccess(data.studentId);
    const clerk = clerkClient();
    const existing = await clerk.users.getUserList({ emailAddress: [data.email] });
    const list = (existing as any).data ?? existing;
    if (list.length) {
      const u = list[0];
      const role = u.publicMetadata?.role;
      if (role && role !== data.role) {
        throw new Error("Bu e-posta sistemde başka bir rolle kayıtlı (ör. koç). Farklı bir e-posta kullanın.");
      }
      if (data.role === "student" && idsOf(u.publicMetadata).some((id) => !sameId(id, data.studentId))) {
        throw new Error("Bu öğrenci hesabı başka bir öğrenci kaydına bağlı.");
      }
      const ids = Array.from(new Set([...idsOf(u.publicMetadata), data.studentId]));
      await clerk.users.updateUserMetadata(u.id, { publicMetadata: { role: data.role, studentIds: ids } });
      invalidateUserCache(u.id);
      await logAudit("Portal erişimi bağlama", `${data.email} → ${data.studentId}`, data.role);
      return { ok: true, mode: "linked" as const };
    }
    await clerk.invitations.createInvitation({
      emailAddress: data.email,
      publicMetadata: { role: data.role, studentIds: [data.studentId] },
      redirectUrl: `${origin()}/sign-up`,
      ignoreExisting: true,
    });
    await logAudit("Portal daveti", `${data.email} → ${data.studentId}`, data.role);
    return { ok: true, mode: "invited" as const };
  });

/** Erişimi kaldırır: bekleyen daveti iptal eder ya da hesaptan bu öğrenciyi çıkarır. */
export const removePortalAccess = createServerFn({ method: "POST" })
  .validator((d: unknown) => {
    const x = d as { studentId?: unknown; userId?: unknown; invitationId?: unknown };
    if (typeof x?.studentId !== "string") throw new Error("Öğrenci gerekli.");
    return { studentId: x.studentId, userId: typeof x.userId === "string" ? x.userId : null, invitationId: typeof x.invitationId === "string" ? x.invitationId : null };
  })
  .handler(async ({ data }) => {
    await assertStudentAccess(data.studentId);
    const clerk = clerkClient();
    if (data.invitationId) {
      const inv: any = (await clerk.invitations.getInvitationList({ status: "pending" } as any) as any);
      const found = ((inv.data ?? inv) as any[]).find((i) => i.id === data.invitationId);
      if (!found || !idsOf(found.publicMetadata).some((id) => sameId(id, data.studentId))) throw new Error("Davet bulunamadı.");
      await clerk.invitations.revokeInvitation(data.invitationId);
    }
    if (data.userId) {
      const u = await clerk.users.getUser(data.userId);
      const role = (u.publicMetadata as any)?.role;
      if (role !== "student" && role !== "parent") throw new Error("Bu hesap öğrenci/veli değil.");
      const ids = idsOf(u.publicMetadata as any).filter((id) => !sameId(id, data.studentId));
      await clerk.users.updateUserMetadata(u.id, { publicMetadata: { role, studentIds: ids } });
      invalidateUserCache(u.id);
      // Açık oturumlar hemen kapatılır; yeniden girişte güncel yetkiyle açılır (önbellek beklenmez).
      try {
        const list: any = await clerk.sessions.getSessionList({ userId: u.id, status: "active" } as any);
        for (const sess of (list.data ?? list) as any[]) await clerk.sessions.revokeSession(sess.id);
      } catch (err) {
        console.error("oturumlar kapatılamadı", err);
      }
    }
    await logAudit("Portal erişimi kaldırma", data.studentId, data.userId ?? data.invitationId ?? "");
    return { ok: true };
  });
