import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/app-shell/AppShell";
import { PlaceholderPage } from "@/components/app-shell/PlaceholderPage";

export const Route = createFileRoute("/yardim")({
  head: () => ({
    meta: [
      { title: "Yardım — Koç360" },
      { name: "description", content: "Koç360 yardım ve destek merkezi." },
      { property: "og:title", content: "Yardım — Koç360" },
      { property: "og:description", content: "Koç360 yardım ve destek merkezi." },
    ],
  }),
  component: () => (
    <AppShell>
      <PlaceholderPage
        title="Yardım"
        description="Sık sorulan sorular, rehberler ve destek ile iletişim yakında."
      />
    </AppShell>
  ),
});
