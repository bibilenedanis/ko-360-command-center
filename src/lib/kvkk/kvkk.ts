import { createServerFn } from "@tanstack/react-start";
import { acceptKvkkForCurrentUser } from "./kvkk.server";

export const acceptKvkk = createServerFn({ method: "POST" })
  .validator((d: { parentConsent?: boolean }) => ({ parentConsent: d?.parentConsent === true }))
  .handler(async ({ data }) => acceptKvkkForCurrentUser(data.parentConsent));
