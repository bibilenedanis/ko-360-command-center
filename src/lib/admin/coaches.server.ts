import { createServerFn } from "@tanstack/react-start";
import { logAudit } from "@/lib/system/log.server";
import { clerkClient } from "@clerk/tanstack-react-start/server";
import { getRequest } from "@tanstack/react-start/server";
import { createNotionClient } from "@/lib/notion/client.server";
import { fetchStudents, invalidateNotionCache } from "@/lib/notion/queries.server";
import { transformStudentToListItem } from "@/lib/notion/transformers";
import { getCurrentUser } from "@/lib/auth/session.server";
import { getCoachEmail } from "@/lib/auth/scope";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateEmail(email: string): void {
  if (!EMAIL_REGEX.test(email)) {
    throw new Error("Geçersiz e-posta adresi.");
  }
}

async function requireAdmin(): Promise<void> {
  const user = await getCurrentUser();
  if (!user.signedIn || user.role !== "admin") {
    throw new Error("Bu işlem için Yönetici yetkisi gerekir.");
  }
}

function getOrigin(): string {
  const request = getRequest();
  const url = new URL(request.url);
  return `${url.protocol}//${url.host}`;
}

export const listCoachData = createServerFn({ method: "GET" }).handler(async () => {
  await requireAdmin();

  const [usersResult, invitationsResult, studentsResult] = await Promise.all([
    clerkClient().users.getUserList({ limit: 200 }),
    clerkClient().invitations.getInvitationList({ status: "pending" }),
    fetchStudents(),
  ]);

  const coaches = usersResult.data
    .filter((user) => user.publicMetadata.role === "coach")
    .map((user) => ({
      id: user.id,
      name: `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || (user.primaryEmailAddress?.emailAddress ?? "İsimsiz"),
      email: user.primaryEmailAddress?.emailAddress ?? "",
    }));

  const invitations = invitationsResult.data
    .filter((inv) => inv.publicMetadata?.role === "coach")
    .map((inv) => ({
      id: inv.id,
      email: inv.emailAddress,
      createdAt: inv.createdAt,
    }));

  let students: Array<{ id: string; name: string; coachEmail: string | null }> = [];
  if (studentsResult.ok) {
    students = studentsResult.data.map((page) => {
      const item = transformStudentToListItem(page);
      return {
        id: page.id,
        name: item.name,
        coachEmail: getCoachEmail(page),
      };
    });
  }

  return { coaches, invitations, students };
});

export const inviteCoach = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    if (!data || typeof data !== "object" || !("email" in data) || typeof data.email !== "string") {
      throw new Error("E-posta adresi gerekli.");
    }
    const email = data.email.trim();
    validateEmail(email);
    return { email };
  })
  .handler(async ({ data }) => {
    await requireAdmin();

    const origin = getOrigin();

    await clerkClient().invitations.createInvitation({
      emailAddress: data.email,
      publicMetadata: { role: "coach" },
      redirectUrl: `${origin}/sign-up`,
      ignoreExisting: true,
    });
    await logAudit("Koç daveti", data.email);

    return { success: true };
  });

export const revokeInvitation = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    if (!data || typeof data !== "object" || !("invitationId" in data) || typeof data.invitationId !== "string") {
      throw new Error("Davet kimliği gerekli.");
    }
    return data as { invitationId: string };
  })
  .handler(async ({ data }) => {
    await requireAdmin();

    await clerkClient().invitations.revokeInvitation(data.invitationId);
    await logAudit("Koç daveti iptal", data.invitationId);

    return { success: true };
  });

export const assignCoach = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    if (!data || typeof data !== "object" || !("studentId" in data) || typeof data.studentId !== "string") {
      throw new Error("Öğrenci kimliği gerekli.");
    }
    if (!("coachEmail" in data) || (data.coachEmail !== null && typeof data.coachEmail !== "string")) {
      throw new Error("Koç e-postası gerekli.");
    }
    return data as { studentId: string; coachEmail: string | null };
  })
  .handler(async ({ data }) => {
    await requireAdmin();

    const studentsResult = await fetchStudents();
    if (!studentsResult.ok) {
      throw new Error("Öğrenciler yüklenemedi.");
    }

    const studentPage = studentsResult.data.find((p) => p.id === data.studentId);
    if (!studentPage) {
      throw new Error("Öğrenci bulunamadı.");
    }

    const usersResult = await clerkClient().users.getUserList({ limit: 200 });
    const coachEmails = new Set(
      usersResult.data
        .filter((u) => u.publicMetadata.role === "coach")
        .map((u) => (u.primaryEmailAddress?.emailAddress ?? "").toLowerCase())
        .filter((email) => email.length > 0)
    );

    if (data.coachEmail !== null && !coachEmails.has(data.coachEmail.toLowerCase())) {
      throw new Error("Seçilen koç sistemde kayıtlı değil.");
    }

    const clientResult = createNotionClient();
    if (!clientResult.ok) {
      throw new Error(clientResult.message);
    }

    try {
      await clientResult.client.pages.update({
        page_id: data.studentId,
        properties: {
          "Koç E-posta": {
            email: data.coachEmail,
          },
        },
      });
      invalidateNotionCache();
    } catch (error) {
      if (error instanceof Error && (error.message.includes("property does not exist") || error.message.includes("validation"))) {
        throw new Error("Notion Öğrenciler tablosunda 'Koç E-posta' (E-posta tipi) alanı yok. Lütfen ekleyin.");
      }
      throw error;
    }

    return { success: true };
  });

export type CoachListData = Awaited<ReturnType<typeof listCoachData>>;
