import { createServerFn } from "@tanstack/react-start";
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
    };

export const getSessionUser = createServerFn({ method: "GET" }).handler(
  async (): Promise<SessionUser> => {
    const { userId } = await auth();

    if (!userId) {
      return { signedIn: false };
    }

    const user = await clerkClient().users.getUser(userId);
    const rawRole = user.publicMetadata.role;
    const role = isRole(rawRole) ? rawRole : null;

    const firstName = user.firstName ?? "";
    const lastName = user.lastName ?? "";
    const name = `${firstName} ${lastName}`.trim() || (user.primaryEmailAddress?.emailAddress ?? "Kullanıcı");
    const email = user.primaryEmailAddress?.emailAddress ?? "";

    return { signedIn: true, userId, role, name, email };
  }
);
