import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/app-shell/AppShell";
import { PlaceholderPage } from "@/components/app-shell/PlaceholderPage";

export const Route = createFileRoute("/ayarlar")({
  head: () => ({
    meta: [
      { title: "Ayarlar — Koç360" },
      { name: "description", content: "Koç360 ayarlarınızı yönetin." },
      { property: "og:title", content: "Ayarlar — Koç360" },
      { property: "og:description", content: "Koç360 ayarlarınızı yönetin." },
    ],
  }),
  component: () => (
    <AppShell>
      <PlaceholderPage
        title="Ayarlar"
        description="Hesap tercihleri, bildirimler ve panel ayarları yakında eklenecek."
      />
    </AppShell>
  ),
});
