import { createFileRoute } from "@tanstack/react-router";
import { SignIn } from "@clerk/tanstack-react-start";

export const Route = createFileRoute("/sign-in/$")({
  head: () => ({
    meta: [
      { title: "Giriş Yap — Koç360" },
      { name: "description", content: "Koç360 koç paneline giriş yapın." },
    ],
  }),
  component: () => (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-extrabold tracking-tight text-primary">Koç360</h1>
          <p className="mt-1 text-xs font-mono font-semibold uppercase tracking-widest text-secondary">
            Koç Paneli
          </p>
        </div>
        <SignIn routing="path" path="/sign-in" forceRedirectUrl="/" />
      </div>
    </div>
  ),
});
