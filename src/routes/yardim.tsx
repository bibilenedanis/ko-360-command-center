import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/app-shell/AppShell";

export const Route = createFileRoute("/yardim")({
  head: () => ({ meta: [{ title: "Yardım — Koç360" }] }),
  component: YardimPage
});

function YardimPage() {
  return (
    <AppShell>
      <div className="space-y-6 p-6">
        <header>
          <p className="text-xs font-mono uppercase tracking-[0.18em] text-on-surface-variant">Destek</p>
          <h1 className="mt-2 text-3xl font-semibold text-on-surface">Yardım</h1>
          <p className="mt-2 text-sm text-on-surface-variant">Koç360'ı kullanırken en sık sorulan sorular.</p>
        </header>

        {/* Hızlı başlangıç */}
        <section className="border border-outline-variant bg-surface-lowest rounded-xl p-5 space-y-4">
          <h2 className="text-[11px] font-mono font-semibold uppercase tracking-wider text-on-surface-variant">Hızlı başlangıç</h2>
          <ol className="list-decimal list-inside space-y-3 text-sm text-on-surface-variant">
            <li>Öğrenciler &gt; Yeni öğrenci ile öğrenciyi ve velisini ekleyin.</li>
            <li>Öğrenci 360 &gt; Hedefler sekmesinde hedef, sprint ve görevleri oluşturun.</li>
            <li>Takvim'den görüşme planlayın; görüşme günü "Görüşmeyi aç" ile notlarınızı alın.</li>
            <li>Görüşmedeki taahhütleri tek dokunuşla göreve çevirin.</li>
            <li>Raporlar'da rapor oluşturun, onaylayın ve veli linkini paylaşın.</li>
          </ol>
        </section>

        {/* SSS */}
        <section className="space-y-4">
          <h2 className="text-[11px] font-mono font-semibold uppercase tracking-wider text-on-surface-variant">Sık sorulan sorular</h2>
          <div className="space-y-3">
            <details className="border border-outline-variant bg-surface-lowest rounded-xl">
              <summary className="font-medium cursor-pointer px-5 py-4 select-none">Koç olarak hangi öğrencileri görürüm?</summary>
              <div className="px-5 pb-4 text-sm text-on-surface-variant">
                Yalnızca size atanmış öğrencileri. Atamayı yönetici Yönetim sayfasından yapar.
              </div>
            </details>
            <details className="border border-outline-variant bg-surface-lowest rounded-xl">
              <summary className="font-medium cursor-pointer px-5 py-4 select-none">Yeni koç nasıl eklenir?</summary>
              <div className="px-5 pb-4 text-sm text-on-surface-variant">
                Yönetici, Yönetim sayfasından koçun e-postasına davet gönderir. Koç davetteki bağlantıyla hesabını oluşturur.
              </div>
            </details>
            <details className="border border-outline-variant bg-surface-lowest rounded-xl">
              <summary className="font-medium cursor-pointer px-5 py-4 select-none">Görevi nasıl tamamlandı yaparım?</summary>
              <div className="px-5 pb-4 text-sm text-on-surface-variant">
                Öğrenci 360 &gt; Hedefler sekmesinde veya Takvim'in Bugün görünümünde görevin solundaki kutuya dokunun.
              </div>
            </details>
            <details className="border border-outline-variant bg-surface-lowest rounded-xl">
              <summary className="font-medium cursor-pointer px-5 py-4 select-none">AI önerileri nasıl çalışır?</summary>
              <div className="px-5 pb-4 text-sm text-on-surface-variant">
                AI yalnızca öneri yapar; karar sizindir. Öneriyi kabul edip isterseniz göreve çevirebilir ya da reddedebilirsiniz.
              </div>
            </details>
            <details className="border border-outline-variant bg-surface-lowest rounded-xl">
              <summary className="font-medium cursor-pointer px-5 py-4 select-none">Veli raporu nasıl görür?</summary>
              <div className="px-5 pb-4 text-sm text-on-surface-variant">
                Raporu onaylayıp "Yayınla ve paylaş" dediğinizde özel bir link oluşur. Veli bu linkle giriş yapmadan raporu görür; paylaşımı kapattığınızda link çalışmaz.
              </div>
            </details>
            <details className="border border-outline-variant bg-surface-lowest rounded-xl">
              <summary className="font-medium cursor-pointer px-5 py-4 select-none">Verilerim nerede saklanıyor?</summary>
              <div className="px-5 pb-4 text-sm text-on-surface-variant">
                Tüm kayıtlar Koç360'ın Notion çalışma alanında tutulur; uygulama bu verileri okur ve yazar.
              </div>
            </details>
            <details className="border border-outline-variant bg-surface-lowest rounded-xl">
              <summary className="font-medium cursor-pointer px-5 py-4 select-none">Rapordaki "Dönem Verileri" nereden geliyor?</summary>
              <div className="px-5 pb-4 text-sm text-on-surface-variant">
                Seçtiğiniz tarih aralığındaki görüşme, görev, hedef ve değerlendirme kayıtlarından otomatik hesaplanır; uydurma veri kullanılmaz.
              </div>
            </details>
          </div>
        </section>

        {/* Footer card */}
        <section className="border border-outline-variant bg-surface-lowest rounded-xl p-5">
          <p className="text-sm text-on-surface-variant">
            Sorun mu var? Yöneticinize yazın:{' '}
            <a
              href="mailto:cagdas.kocak@bibilenedanis.com"
              className="text-primary hover:underline"
            >
              cagdas.kocak@bibilenedanis.com
            </a>
          </p>
        </section>
      </div>
    </AppShell>
  );
}
