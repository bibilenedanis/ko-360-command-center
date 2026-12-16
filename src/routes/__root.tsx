import { guardPath, isPublicPath } from "@/lib/auth/guard";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  redirect,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { KvkkNotice } from "@/components/kvkk/KvkkNotice";
import { sendClientError } from "@/lib/system/report";
import { ClerkProvider } from "@clerk/tanstack-react-start";
import { trTR } from "@clerk/localizations";
import { getSessionUser } from "@/lib/auth/session";
import type { SessionUser } from "@/lib/auth/session";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Sayfa bulunamadı</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Aradığınız sayfa mevcut değil veya taşınmış olabilir.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Ana sayfaya git
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  const msg = error instanceof Error ? error.message : String(error ?? "");
  const denied = /yetki|bulunamadı|Oturum/i.test(msg);
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
    if (!denied) sendClientError(error);
  }, [error, denied]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          {denied ? "Bu kayda erişemiyorsun" : "Bu sayfa yüklenemedi"}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {denied ? msg : "Sunucuda bir hata oluştu. Sayfayı yenilemeyi deneyin veya ana sayfaya dönün."}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Tekrar dene
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Ana sayfaya git
          </a>
        </div>
      </div>
    </div>
  );
}

// Tarayıcıda oturum bilgisi 2 dk saklanır; her sayfa geçişinde sunucuya gidilmez.
let clientUserCache: { at: number; user: SessionUser } | null = null;
async function getSessionUserCached(): Promise<SessionUser> {
  if (typeof window === "undefined") return getSessionUser();
  if (clientUserCache && Date.now() - clientUserCache.at < 120_000) return clientUserCache.user;
  const user = await getSessionUser();
  if (user.signedIn) clientUserCache = { at: Date.now(), user };
  return user;
}

export const Route = createRootRouteWithContext<{
  queryClient: QueryClient;
  sessionUser?: SessionUser;
}>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Koç360 — Koç Paneli" },
      { name: "description", content: "Koç360 günlük koçluk komut merkezi." },
      { name: "author", content: "Koç360" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.ico", sizes: "any" },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400;600;700;800&family=JetBrains+Mono:wght@500;600&display=swap",
      },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=swap",
      },
    ],
  }),
  beforeLoad: async ({ location }): Promise<{ sessionUser?: SessionUser }> => {
    const path = location.pathname;

    if (isPublicPath(path)) return {};

    const sessionUser = await getSessionUserCached();
    const target = guardPath(path, sessionUser);
    if (target === "/sign-in") throw redirect({ to: "/sign-in/$", params: { _splat: "" } });
    if (target) throw redirect({ to: target as any });

    return { sessionUser };
  },
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="tr">
      <head>
        <HeadContent />
      </head>
      <body>
        <ClerkProvider localization={trTR} afterSignOutUrl="/sign-in" signInUrl="/sign-in" signUpUrl="/sign-up">
          {children}
        </ClerkProvider>
        <Toaster />
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient, sessionUser } = Route.useRouteContext();
  useEffect(() => {
    const onErr = (e: ErrorEvent) => sendClientError(e.error ?? e.message);
    const onRej = (e: PromiseRejectionEvent) => sendClientError(e.reason);
    window.addEventListener("error", onErr);
    window.addEventListener("unhandledrejection", onRej);
    return () => { window.removeEventListener("error", onErr); window.removeEventListener("unhandledrejection", onRej); };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <Outlet />
      <KvkkNotice user={sessionUser} />
    </QueryClientProvider>
  );
}
