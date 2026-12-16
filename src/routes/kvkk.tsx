import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/kvkk")({
  head: () => ({ meta: [{ title: "KVKK Aydınlatma Metni — Koç360" }] }),
  component: KvkkPage,
});

function KvkkPage() {
  return (
    <div className="min-h-screen bg-background px-4 py-10">
      <article className="mx-auto max-w-2xl space-y-4 text-sm leading-relaxed text-foreground">
        <Link to="/" className="text-lg font-extrabold tracking-tight">Koç360</Link>
        <h1 className="text-2xl font-bold">Kişisel Verilerin Korunması Aydınlatma Metni</h1>
        <p className="rounded-md bg-surface-high px-3 py-2 text-xs text-secondary">Taslak metindir; hukuki inceleme sonrası güncellenecektir.</p>
        <h2 className="font-semibold">Veri sorumlusu</h2>
        <p>Bibilenedanış Danışmanlık ("Şirket"), 6698 sayılı Kişisel Verilerin Korunması Kanunu ("KVKK") kapsamında veri sorumlusudur.</p>
        <h2 className="font-semibold">İşlenen veriler</h2>
        <p>Öğrenci ve veliye ait ad soyad, e-posta, telefon; öğrencinin sınıf, sınav hedefi, deneme sonuçları, çalışma kayıtları, koçluk görüşme notları, görev ve hedefleri; hesap ve giriş bilgileri.</p>
        <h2 className="font-semibold">Amaç ve hukuki sebep</h2>
        <p>Veriler, eğitim koçluğu hizmetinin sunulması, öğrencinin gelişiminin takibi, veliye raporlanması ve hizmetle ilgili iletişim amaçlarıyla; KVKK m.5/2-c (sözleşmenin ifası) ve m.5/2-f (meşru menfaat) ile, gerektiğinde velinin açık rızasına (m.5/1) dayanılarak işlenir. 18 yaşından küçük öğrencilerin verileri veli rızası ile işlenir.</p>
        <h2 className="font-semibold">Aktarım</h2>
        <p>Veriler hizmetin sunulması için kullanılan altyapı sağlayıcılarına (kimlik doğrulama, barındırma, veri saklama ve yapay zekâ destekli öneri hizmetleri) aktarılabilir; bu sağlayıcıların bir kısmı yurt dışında bulunur ve aktarım KVKK m.9'a uygun şekilde yapılır. Yapay zekâ çıktıları yalnızca öneridir; kararı koç verir.</p>
        <h2 className="font-semibold">Saklama süresi</h2>
        <p>Veriler koçluk hizmeti süresince ve yasal saklama süreleri boyunca saklanır, ardından silinir veya anonim hale getirilir.</p>
        <h2 className="font-semibold">Haklarınız</h2>
        <p>KVKK m.11 uyarınca verilerinize erişme, düzeltilmesini veya silinmesini isteme, işlemeye itiraz etme ve rızanızı geri alma haklarına sahipsiniz. Talepleriniz için: cagdas.kocak@bibilenedanis.com</p>
      </article>
    </div>
  );
}
