import { createFileRoute } from "@tanstack/react-router";
import { SignUp } from "@clerk/tanstack-react-start";

export const Route = createFileRoute("/sign-up/$")({
  head: () => ({
    meta: [
      { title: "Hesap Oluştur — Koç360" },
      { name: "description", content: "Koç360 davetinizi kabul edip hesabınızı oluşturun." },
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
        <SignUp routing="path" path="/sign-up" signInUrl="/sign-in" forceRedirectUrl="/" />
      </div>
    </div>
  ),
});
