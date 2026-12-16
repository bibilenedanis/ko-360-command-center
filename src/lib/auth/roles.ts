export type Role = "admin" | "coach" | "student" | "parent";

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Yönetici",
  coach: "Koç",
  student: "Öğrenci",
  parent: "Veli",
};

export function isRole(value: unknown): value is Role {
  return (
    typeof value === "string" &&
    (value === "admin" || value === "coach" || value === "student" || value === "parent")
  );
}
