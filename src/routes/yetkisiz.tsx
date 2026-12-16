import { createFileRoute } from "@tanstack/react-router";
import { useClerk } from "@clerk/tanstack-react-start";

export const Route = createFileRoute("/yetkisiz")({
  head: () => ({
    meta: [
      { title: "Yetkisiz Erişim — Koç360" },
      { name: "description", content: "Bu panele erişim yetkiniz bulunmuyor." },
    ],
  }),
  component: () => {
    const clerk = useClerk();

    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="max-w-md text-center">
          <h1 className="text-3xl font-bold text-foreground">Erişim Reddedildi</h1>
          <p className="mt-4 text-secondary">
            Bu panele erişim yetkin yok. Yöneticinden davet iste.
          </p>
          <div className="mt-6">
            <button
              onClick={() => clerk.signOut({ redirectUrl: "/sign-in" })}
              className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Çıkış Yap
            </button>
          </div>
        </div>
      </div>
    );
  },
});
