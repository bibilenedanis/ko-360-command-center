import { createServerFn } from "@tanstack/react-start";
import { getCurrentUser } from "./session.server";
import type { SessionUser } from "./session.server";

export type { SessionUser };

export const getSessionUser = createServerFn({ method: "GET" }).handler(
  async (): Promise<SessionUser> => {
    return await getCurrentUser();
  }
);
