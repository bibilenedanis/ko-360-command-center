import { createServerFn } from "@tanstack/react-start";
import { logError } from "./log.server";

/** Tarayıcıdaki hataları System Log'a iletir. */
export const reportClientError = createServerFn({ method: "POST" })
  .validator((d: unknown) => {
    const x = (d ?? {}) as { message?: unknown; stack?: unknown; path?: unknown };
    return { message: String(x.message ?? "Bilinmeyen hata").slice(0, 500), stack: String(x.stack ?? "").slice(0, 4000), path: String(x.path ?? "").slice(0, 300) };
  })
  .handler(async ({ data }) => {
    const e = new Error(data.message);
    e.name = "İstemci hatası";
    e.stack = data.stack || `${e.name}: ${data.message}`;
    await logError(e, data.path);
    return { ok: true };
  });

let sent = 0;
export function sendClientError(error: unknown) {
  if (typeof window === "undefined" || sent > 20) return;
  sent++;
  const err = error instanceof Error ? error : new Error(String(error));
  void reportClientError({ data: { message: err.message, stack: err.stack, path: window.location.pathname } }).catch(() => {});
}
