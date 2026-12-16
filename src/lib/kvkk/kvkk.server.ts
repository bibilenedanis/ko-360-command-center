import { clerkClient } from "@clerk/tanstack-react-start/server";
import { logAudit } from "@/lib/system/log.server";
import { getCurrentUser, invalidateUserCache } from "@/lib/auth/session.server";

export const KVKK_VERSION = "2026-12-taslak";

/** Oturumdaki kullanıcının KVKK onayını Clerk'e yazar. Veli için açık rıza zorunlu. */
export async function acceptKvkkForCurrentUser(parentConsent: boolean): Promise<{ ok: true }> {
  const user = await getCurrentUser();
  if (!user.signedIn) throw new Error("Oturum bulunamadı.");
  if (user.role === "parent" && !parentConsent) throw new Error("Veli açık rızası gerekli.");
  const kvkk: Record<string, unknown> = { at: new Date().toISOString(), version: KVKK_VERSION };
  if (user.role === "parent") kvkk.parentConsent = true;
  await clerkClient().users.updateUserMetadata(user.userId, { publicMetadata: { kvkk } });
  invalidateUserCache(user.userId);
  await logAudit("KVKK onayı", user.email, user.role === "parent" ? "veli açık rıza dahil" : user.role ?? "");
  return { ok: true };
}
