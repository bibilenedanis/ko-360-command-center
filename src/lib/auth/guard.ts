import type { SessionUser } from "@/lib/auth/session";

export const PUBLIC_PATHS = ["/sign-in", "/sign-up", "/yetkisiz", "/veli/", "/kvkk"];

export function isPublicPath(path: string): boolean {
  return PUBLIC_PATHS.some((p) => path.startsWith(p));
}

/** Bu kullanıcı bu yola girebilir mi? Giremezse gideceği yol, girebilirse null. */
export function guardPath(path: string, user: SessionUser): string | null {
  if (isPublicPath(path)) return null;
  if (!user.signedIn) return "/sign-in";
  if (user.role === "student") return path.startsWith("/ogrenci") ? null : "/ogrenci";
  if (user.role === "parent") return path.startsWith("/veli-paneli") ? null : "/veli-paneli";
  if (user.role !== "admin" && user.role !== "coach") return "/yetkisiz";
  if (path.startsWith("/ogrenci") || path.startsWith("/veli-paneli")) return "/";
  if ((path.startsWith("/notion-") || path.startsWith("/yonetim")) && user.role !== "admin") return "/yetkisiz";
  return null;
}
