import { createFileRoute, Link, useRouteContext } from "@tanstack/react-router";
import { UserProfile } from "@clerk/tanstack-react-start";
import { AppShell } from "@/components/app-shell/AppShell";
import { getSystemStatus } from "@/lib/system/status.server";
import { ROLE_LABELS } from "@/lib/auth/roles";

export const Route = createFileRoute("/ayarlar")({
  loader: () => getSystemStatus(),
  head: () => ({ meta: [{ title: "Ayarlar — Koç360" }] }),
  component: AyarlarPage
});

function AyarlarPage() {
  const { sessionUser: su } = useRouteContext({ from: "__root__" });
  const sessionUser = su && su.signedIn ? su : null;
  const systemStatus = Route.useLoaderData();

  return (
    <AppShell>
      <div className="space-y-6 p-6">
        <header>
          <p className="text-xs font-mono uppercase tracking-[0.18em] text-on-surface-variant">Hesap</p>
          <h1 className="mt-2 text-3xl font-semibold text-on-surface">Ayarlar</h1>
          <p className="mt-2 text-sm text-on-surface-variant">Profiliniz, güvenlik ve sistem durumu.</p>
        </header>

        {/* Profil */}
        <section className="border border-outline-variant bg-surface-lowest rounded-xl p-5 space-y-4">
          <h2 className="text-[11px] font-mono font-semibold uppercase tracking-wider text-on-surface-variant">Profil</h2>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <dt className="text-[11px] font-mono font-semibold uppercase tracking-wider text-on-surface-variant">Ad Soyad</dt>
              <dd className="mt-1 text-on-surface">{sessionUser?.name ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-mono font-semibold uppercase tracking-wider text-on-surface-variant">E-posta</dt>
              <dd className="mt-1 text-on-surface">{sessionUser?.email ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-mono font-semibold uppercase tracking-wider text-on-surface-variant">Rol</dt>
              <dd className="mt-1 text-on-surface">
                {sessionUser?.role ? ROLE_LABELS[sessionUser.role] : "Atanmamış"}
              </dd>
            </div>
          </dl>
        </section>

        {/* Deneme şablonları */}
        {(sessionUser?.role === "admin" || sessionUser?.role === "coach") && (
          <section className="border border-outline-variant bg-surface-lowest rounded-xl p-5 space-y-2">
            <h2 className="text-[11px] font-mono font-semibold uppercase tracking-wider text-on-surface-variant">Deneme şablonları</h2>
            <p className="text-sm text-on-surface-variant">Yayınların soru–konu tablolarını bir kez girin; öğrenci yalnız yanlış soru numaralarını yazar.</p>
            <Link to="/sablonlar" className="inline-block text-sm font-mono text-primary">Şablonları yönet →</Link>
          </section>
        )}

        {/* Hesap ve güvenlik */}
        <section className="border border-outline-variant bg-surface-lowest rounded-xl p-5 space-y-4">
          <h2 className="text-[11px] font-mono font-semibold uppercase tracking-wider text-on-surface-variant">Hesap ve güvenlik</h2>
          <p className="text-sm text-on-surface-variant">
            Adınızı, e-postanızı ve oturumlarınızı buradan yönetebilirsiniz.{" "}
            <Link to="/kvkk" className="text-primary hover:underline">KVKK Aydınlatma Metni</Link>
          </p>
          <div className="overflow-x-auto">
            <UserProfile
              routing="hash"
              appearance={{
                elements: {
                  rootBox: "w-full",
                  cardBox: "w-full shadow-none border border-outline-variant"
                }
              }}
            />
          </div>
        </section>

        {/* Sistem durumu */}
        <section className="border border-outline-variant bg-surface-lowest rounded-xl p-5 space-y-4">
          <h2 className="text-[11px] font-mono font-semibold uppercase tracking-wider text-on-surface-variant">Sistem durumu</h2>
          <dl className="space-y-3">
            <div className="flex items-center justify-between">
              <dt className="text-[11px] font-mono font-semibold uppercase tracking-wider text-on-surface-variant">Notion veri bağlantısı</dt>
              <dd className="flex items-center gap-2">
                <span
                  className={`w-2 h-2 rounded-full ${systemStatus.notion ? "bg-emerald-500" : "bg-red-500"}`}
                />
                <span className="text-sm text-on-surface">
                  {systemStatus.notion ? "Bağlı" : "Bağlı değil"}
                </span>
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-[11px] font-mono font-semibold uppercase tracking-wider text-on-surface-variant">AI taslak üretimi</dt>
              <dd className="text-sm text-on-surface">
                {systemStatus.ai ? "Etkin" : "Kapalı — sunucuda AI anahtarı tanımlı değil"}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-[11px] font-mono font-semibold uppercase tracking-wider text-on-surface-variant">Sürüm</dt>
              <dd className="text-sm text-on-surface">{systemStatus.version}</dd>
            </div>
          </dl>
          {sessionUser?.role === "admin" && (
            <div className="pt-2 border-t border-outline-variant space-y-2">
              <Link
                to="/yonetim"
                className="inline-flex items-center gap-2 text-sm text-primary hover:underline"
              >
                Koç ve öğrenci yönetimi
              </Link>
              <Link
                to="/notion-health"
                className="inline-flex items-center gap-2 text-sm text-primary hover:underline"
              >
                Notion bağlantı kontrolü
              </Link>
            </div>
          )}
        </section>

        {/* Bildirimler */}
        <section className="border border-outline-variant bg-surface-lowest rounded-xl p-5 space-y-4">
          <h2 className="text-[11px] font-mono font-semibold uppercase tracking-wider text-on-surface-variant">Bildirimler</h2>
          <p className="text-sm text-on-surface-variant">
            E-posta bildirimleri bir sonraki sürümde gelecek.
          </p>
        </section>
      </div>
    </AppShell>
  );
}
