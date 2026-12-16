import { createFileRoute } from "@tanstack/react-router";
import { getPublicReport } from "@/lib/reports/reports.server";
import { REPORT_TYPES, labelOf } from "@/lib/ui/options";

const fmt = (iso?: string | null) => {
  if (!iso) return "—";
  const d = new Date(iso.slice(0, 10) + "T12:00:00");
  return d.toLocaleDateString("tr-TR", { day: "numeric", month: "short", year: "numeric" });
};

export const Route = createFileRoute("/veli/rapor/$reportId")({
  validateSearch: (s: Record<string, unknown>) => ({ t: typeof s.t === "string" ? s.t : "" }),
  loaderDeps: ({ search }) => ({ t: search.t }),
  loader: ({ params, deps }) => getPublicReport({ data: { reportId: params.reportId, token: deps.t } }),
  head: () => ({
    meta: [
      { title: "Öğrenci Raporu — Koç360" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: VeliRaporPage,
});

function VeliRaporPage() {
  const data = Route.useLoaderData();

  if (!data.ok) {
    const messages: Record<string, string> = {
      invalid: "Bu bağlantı geçersiz.",
      not_found: "Rapor bulunamadı.",
      not_shared: "Bu rapor artık paylaşımda değil. Lütfen koçunuzla iletişime geçin.",
    };
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-low p-4">
        <div className="w-full max-w-md bg-surface-lowest border border-outline-variant rounded-xl p-8 text-center">
          <p className="text-on-surface text-lg">{messages[data.reason] || "Bir hata oluştu."}</p>
        </div>
      </div>
    );
  }

  const { title, studentFirstName, reportType, reportTypeLabel, periodStart, periodEnd, sections } = data;

  const printReport = () => window.print();

  return (
    <>
      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { background: white !important; }
          .print-only { display: block !important; }
        }
      `}</style>
      <div className="min-h-screen bg-surface-low p-4">
        <div className="w-full max-w-2xl mx-auto bg-white border border-outline-variant rounded-xl overflow-hidden">
          <div className="p-6 border-b border-outline-variant flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <p className="text-xl font-bold text-on-surface">Koç360</p>
              <p className="text-sm text-on-surface-variant mt-1">Öğrenci Koçluk Raporu</p>
            </div>
            <button
              onClick={printReport}
              className="no-print inline-flex items-center gap-1 border border-outline-variant px-3 py-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-on-surface hover:bg-surface-high"
            >
              Yazdır / PDF
            </button>
          </div>

          <div className="p-6 space-y-6">
            <header className="border-b border-outline-variant pb-4">
              <h1 className="text-2xl font-semibold text-on-surface">
                {studentFirstName} için {reportTypeLabel} Rapor
              </h1>
              <p className="mt-2 text-sm text-on-surface-variant">
                {fmt(periodStart)} – {fmt(periodEnd)}
              </p>
            </header>

            <div className="space-y-6 prose prose-sm max-w-none text-on-surface">
              {Object.entries(sections).map(([key, value]) => {
                if (!value || !value.trim()) return null;
                const isParentNote = key === "Veliye Not";
                return (
                  <section key={key} className={isParentNote ? "border-l-4 border-primary pl-4" : ""}>
                    <h2 className="text-lg font-semibold text-on-surface mb-2">{key}</h2>
                    <div className="whitespace-pre-wrap text-on-surface leading-relaxed">{value}</div>
                  </section>
                );
              })}
            </div>

            <footer className="pt-6 border-t border-outline-variant">
              <p className="text-xs text-on-surface-variant text-center">
                Bu rapor koçunuz tarafından Koç360 ile hazırlanmıştır.
              </p>
            </footer>
          </div>

          <div className="print-only hidden p-6 space-y-6">
            <header className="border-b border-outline-variant pb-4">
              <h1 className="text-2xl font-semibold">
                {studentFirstName} için {reportTypeLabel} Rapor
              </h1>
              <p className="mt-2 text-sm text-gray-600">
                {fmt(periodStart)} – {fmt(periodEnd)}
              </p>
            </header>
            <div className="space-y-6">
              {Object.entries(sections).map(([key, value]) => {
                if (!value || !value.trim()) return null;
                const isParentNote = key === "Veliye Not";
                return (
                  <section key={key} className={isParentNote ? "border-l-4 border-primary pl-4" : ""}>
                    <h2 className="text-lg font-semibold mb-2">{key}</h2>
                    <div className="whitespace-pre-wrap leading-relaxed">{value}</div>
                  </section>
                );
              })}
            </div>
            <footer className="pt-6 border-t border-outline-variant">
              <p className="text-xs text-gray-500 text-center">
                Bu rapor koçunuz tarafından Koç360 ile hazırlanmıştır.
              </p>
            </footer>
          </div>
        </div>
      </div>
    </>
  );
}
