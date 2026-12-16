import type { RawNotionPage } from "@/lib/notion/queries.server";
import type { SessionUser } from "@/lib/auth/session";

export const COACH_EMAIL_PROPERTY = "Koç E-posta";

export function getCoachEmail(page: RawNotionPage): string | null {
  const prop = page.properties[COACH_EMAIL_PROPERTY];

  if (!prop || typeof prop !== "object") return null;

  const typedProp = prop as { type?: string; email?: string | null; rich_text?: Array<{ plain_text?: string }> };

  if (typedProp.type === "email" && typeof typedProp.email === "string") {
    const email = typedProp.email.trim().toLowerCase();
    return email.length > 0 ? email : null;
  }

  if (Array.isArray(typedProp.rich_text)) {
    const text = typedProp.rich_text.map((rt) => rt.plain_text ?? "").join("").trim().toLowerCase();
    return text.length > 0 ? text : null;
  }

  return null;
}

export function filterStudentsForUser(pages: RawNotionPage[], user: SessionUser): RawNotionPage[] {
  if (!user.signedIn) return [];

  if (user.role === "admin") return pages;

  if (user.role === "coach") {
    const coachEmail = user.email.toLowerCase();
    return pages.filter((page) => getCoachEmail(page) === coachEmail);
  }

  if (user.role === "student" || user.role === "parent") {
    const own = new Set((user.studentIds ?? []).map((id) => id.replace(/-/g, "")));
    return pages.filter((page) => own.has(page.id.replace(/-/g, "")));
  }

  return [];
}

export function filterRelatedToStudents(pages: RawNotionPage[], studentIds: Set<string>): RawNotionPage[] {
  if (studentIds.size === 0) return [];

  return pages.filter((page) => {
    const relation = page.properties["Student"];
    if (!relation || typeof relation !== "object") return false;

    const typedRelation = relation as { relation?: Array<{ id?: string }> };
    if (!Array.isArray(typedRelation.relation)) return false;

    return typedRelation.relation.some((item) => item.id && studentIds.has(item.id));
  });
}
