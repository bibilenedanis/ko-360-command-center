import { auth, clerkClient } from "@clerk/tanstack-react-start/server";
import { Role, isRole } from "./roles";

export type SessionUser =
  | { signedIn: false }
  | {
      signedIn: true;
      userId: string;
      role: Role | null;
      name: string;
      email: string;
      /** Öğrenci/veli hesabının bağlı olduğu öğrenci kayıtları (Clerk publicMetadata.studentIds). */
      studentIds: string[];
      /** KVKK aydınlatma metnini onayladı mı (Clerk publicMetadata.kvkk). */
      kvkkAccepted: boolean;
    };

const USER_CACHE_TTL_MS = 60_000;
const userCache = new Map<string, { at: number; value: SessionUser }>();

/** Rol veya ad değişince çağrılır. */
export function invalidateUserCache(userId?: string) {
  if (userId) userCache.delete(userId);
  else userCache.clear();
}

export async function getCurrentUser(): Promise<SessionUser> {
  const { userId } = await auth();

  if (!userId) {
    return { signedIn: false };
  }

  const cached = userCache.get(userId);
  if (cached && Date.now() - cached.at < USER_CACHE_TTL_MS) {
    return cached.value;
  }

  const user = await clerkClient().users.getUser(userId);
  const rawRole = user.publicMetadata.role;
  const role = isRole(rawRole) ? rawRole : null;

  const firstName = user.firstName ?? "";
  const lastName = user.lastName ?? "";
  const name = `${firstName} ${lastName}`.trim() || (user.primaryEmailAddress?.emailAddress ?? "Kullanıcı");
  const email = user.primaryEmailAddress?.emailAddress ?? "";

  const meta = user.publicMetadata as { studentIds?: unknown; studentId?: unknown };
  const studentIds = Array.isArray(meta.studentIds)
    ? meta.studentIds.filter((x): x is string => typeof x === "string")
    : typeof meta.studentId === "string" ? [meta.studentId] : [];

  const kvkk = (user.publicMetadata as { kvkk?: { at?: unknown } }).kvkk;
  const kvkkAccepted = typeof kvkk?.at === "string";

  const value: SessionUser = { signedIn: true, userId, role, name, email, studentIds, kvkkAccepted };
  userCache.set(userId, { at: Date.now(), value });
  return value;
}
