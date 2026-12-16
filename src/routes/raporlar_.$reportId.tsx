import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { firstClick } from "@/lib/ui/double-submit";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell/AppShell";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { REPORT_TYPES, REPORT_STATUSES, labelOf } from "@/lib/ui/options";
import { REPORT_SECTIONS } from "@/lib/reports/sections";
import { getReport, saveReport, refreshReportStats, setReportStatus } from "@/lib/reports/reports.server";

const fmt = (iso: string | null | undefined) => {
  if (!iso) return "—";
  const d = new Date(iso.slice(0, 10) + "T12:00:00");
  return d.toLocaleDateString("tr-TR", { day: "numeric", month: "short", year: "numeric" });
};

const statusBadge = (status: string) => {
  const label = labelOf(REPORT_STATUSES, status);
  switch (status) {
    case "Draft":
      return <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-mono font-semibold uppercase tracking-wider bg-surface-high text-on-surface-variant border border-outline-variant">{label}</span>;
    case "Ready":
      return <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-primary border border-primary/40 bg-transparent">{label}</span>;
    case "Shared":
      return <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-mono font-semibold uppercase tracking-wider bg-primary text-on-primary">{label}</span>;
    case "Archived":
      return <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-mono font-semibold uppercase tracking-wider opacity-60 text-on-surface-variant border border-outline-variant bg-surface-high">{label}</span>;
    default:
      return <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-mono font-semibold uppercase tracking-wider bg-surface-high text-on-surface-variant border border-outline-variant">{label}</span>;
  }
};

const SECTION_HINTS: Record<string, string> = {
  "Genel Değerlendirme": "Dönemin kısa özeti…",
  "Güçlü Yönler": "Öğrencinin bu dönem iyi gittiği alanlar…",
  "Gelişim Alanları": "Desteğe ihtiyaç duyduğu alanlar…",
  "Önümüzdeki Dönem Planı": "Hedefler ve somut adımlar…",
  "Veliye Not": "Veliye kısa, anlaşılır not…",
};

export const Route = createFileRoute("/raporlar_/$reportId")({
  loader: ({ params }) => getReport({ data: { reportId: params.reportId } }),
  head: () => ({ meta: [{ title: "Rapor — Koç360" }] }),
  component: RaporPage,
});

function RaporPage() {
  const report = Route.useLoaderData();
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const router = useRouter();
  const [mode, setMode] = useState<"edit" | "coach" | "parent">(
    report.status === "Shared" || report.status === "Archived" ? "coach" : "edit",
  );
  const [sections, setSections] = useState<Record<string, string>>(report.sections || {});
  const [dirty, setDirty] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusAction, setStatusAction] = useState<"ready" | "shared" | "draft" | null>(null);

  useEffect(() => {
    setSections(report.sections || {});
    setDirty(false);
  }, [report.sections]);

  const handleSave = async () => {
    if (saving || !firstClick("rapor-kaydet")) return;
    setSaving(true);
    try {
      await saveReport({ data: { reportId: report.id, sections } });
      toast.success("Rapor kaydedildi.");
      setDirty(false);
      router.invalidate();
    } catch (err: any) {
      toast.error(err.message || "Kaydetme başarısız.");
    } finally {
      setSaving(false);
    }
  };

  const handleRefreshStats = async () => {
    setRefreshing(true);
    try {
      const res = await refreshReportStats({ data: { reportId: report.id } });
      if (res.ok && res.text) {
        setSections((prev) => ({ ...prev, "Dönem Verileri": res.text }));
        setDirty(true);
        toast.success("Veriler yenilendi.");
      }
    } catch (err: any) {
      toast.error(err.message || "Yenileme başarısız.");
    } finally {
      setRefreshing(false);
    }
  };

  const handleStatusChange = async (newStatus: "Draft" | "Ready" | "Shared") => {
    if (statusAction || !firstClick("rapor-durum")) return;
    setStatusAction(newStatus === "Draft" ? "draft" : newStatus === "Ready" ? "ready" : "shared");
    try {
      if (dirty && newStatus !== "Draft") {
        await saveReport({ data: { reportId: report.id, sections } });
      }
      const res = await setReportStatus({ data: { reportId: report.id, status: newStatus } });
      if (newStatus === "Ready") toast.success("Rapor onaylandı.");
      else if (newStatus === "Shared") toast.success(res.mailed ? `Rapor paylaşıma açıldı, veliye e-posta gitti (${res.mailed}).` : "Rapor paylaşıma açıldı.");
      else if (newStatus === "Draft") toast.success("Rapor taslağa alındı.");
      router.invalidate();
    } catch (err: any) {
      toast.error(err.message || "İşlem başarısız.");
    } finally {
      setStatusAction(null);
    }
  };

  const copyLink = async () => {
    if (report.shareUrlPath) {
      await navigator.clipboard.writeText(window.location.origin + report.shareUrlPath);
      toast.success("Link kopyalandı.");
    }
  };

  const isLocked = report.status === "Shared" || report.status === "Archived";
  useEffect(() => {
    if (isLocked && mode === "edit") setMode("coach");
  }, [isLocked, mode]);

  return (
    <AppShell>
      <style>{`
        @media print {
          aside, nav, header button, .no-print { display: none !important; }
          body { background: white; }
          .print-only { display: block !important; }
        }
      `}</style>
      <div className="space-y-6 p-4 sm:p-6">
        <Link to="/raporlar" className="inline-flex items-center gap-1 text-sm text-on-surface-variant hover:text-on-surface no-print">
          ← Raporlar
        </Link>

        <header className="flex flex-col xl:flex-row xl:items-end xl:justify-between gap-4 no-print">
          <div className="shrink-0">
            <p className="text-xs font-mono uppercase tracking-[0.18em] text-on-surface-variant">{report.studentName}</p>
            <h1 className="mt-2 text-3xl font-semibold text-on-surface">{labelOf(REPORT_TYPES, report.reportType)} Rapor</h1>
            <p className="mt-2 text-sm text-on-surface-variant">{fmt(report.periodStart)} – {fmt(report.periodEnd)}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {statusBadge(report.status)}
            <div className="flex flex-wrap items-center gap-2 sm:ml-auto w-full sm:w-auto">
              <div className="flex flex-wrap items-center gap-1 border border-outline-variant bg-surface-lowest rounded-sm p-1 no-print" role="radiogroup" aria-label="Görünüm modu">
                <button
                  role="radio"
                  aria-checked={mode === "edit"}
                  onClick={() => !isLocked && setMode("edit")}
                  disabled={isLocked}
                  className={`px-3 py-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider rounded-sm transition-colors ${
                    mode === "edit"
                      ? "bg-primary text-on-primary"
                      : "text-on-surface-variant hover:bg-surface-high"
                  } ${isLocked ? "opacity-50 cursor-not-allowed" : ""}`}
                >
                  Düzenle
                </button>
                <button
                  role="radio"
                  aria-checked={mode === "coach"}
                  onClick={() => setMode("coach")}
                  className={`px-3 py-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider rounded-sm transition-colors ${
                    mode === "coach"
                      ? "bg-primary text-on-primary"
                      : "text-on-surface-variant hover:bg-surface-high"
                  }`}
                >
                  Koç görünümü
                </button>
                <button
                  role="radio"
                  aria-checked={mode === "parent"}
                  onClick={() => setMode("parent")}
                  className={`px-3 py-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider rounded-sm transition-colors ${
                    mode === "parent"
                      ? "bg-primary text-on-primary"
                      : "text-on-surface-variant hover:bg-surface-high"
                  }`}
                >
                  Veli görünümü
                </button>
              </div>

              {report.status === "Draft" && (
                <button
                  onClick={() => handleStatusChange("Ready")}
                  disabled={saving || statusAction !== null}
                  className="bg-primary text-on-primary px-4 py-2 text-[11px] font-mono font-semibold uppercase tracking-wider disabled:opacity-50 no-print"
                >
                  {statusAction === "ready" ? "Onaylanıyor…" : "Onayla"}
                </button>
              )}

              {report.status === "Ready" && (
                <>
                  <button
                    onClick={() => handleStatusChange("Shared")}
                    disabled={saving || statusAction !== null}
                    className="bg-primary text-on-primary px-4 py-2 text-[11px] font-mono font-semibold uppercase tracking-wider disabled:opacity-50 no-print"
                  >
                    {statusAction === "shared" ? "Yayınlanıyor…" : "Yayınla ve paylaş"}
                  </button>
                  <button
                    onClick={() => handleStatusChange("Draft")}
                    disabled={statusAction !== null}
                    className="inline-flex items-center gap-1 border border-outline-variant px-3 py-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-on-surface hover:bg-surface-high disabled:opacity-50 no-print"
                  >
                    Taslağa geri al
                  </button>
                </>
              )}

              {report.status === "Shared" && (
                <div className="flex flex-wrap items-center gap-2 no-print">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      readOnly
                      value={origin + (report.shareUrlPath || "")}
                      className="w-64 sm:w-80 border border-outline-variant bg-surface-lowest px-3 py-2 text-sm text-on-surface"
                      aria-label="Paylaşım linki"
                    />
                    <button
                      onClick={copyLink}
                      className="inline-flex items-center gap-1 border border-outline-variant px-3 py-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-on-surface hover:bg-surface-high disabled:opacity-50"
                    >
                      Linki kopyala
                    </button>
                    <a
                      href={origin + (report.shareUrlPath || "")}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 border border-outline-variant px-3 py-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-on-surface hover:bg-surface-high"
                    >
                      Veli sayfasını aç
                    </a>
                  </div>
                  <button
                    onClick={() => handleStatusChange("Ready")}
                    disabled={statusAction !== null}
                    className="inline-flex items-center gap-1 border border-outline-variant px-3 py-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-on-surface hover:bg-surface-high disabled:opacity-50"
                  >
                    Paylaşımı kapat
                  </button>
                </div>
              )}

              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1 border border-outline-variant px-3 py-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-on-surface hover:bg-surface-high no-print"
              >
                PDF indir
              </button>
            </div>
          </div>
        </header>

        {isLocked && mode === "edit" && (
          <div className="border border-outline-variant bg-surface-lowest p-4 rounded-sm no-print">
            <p className="text-sm text-on-surface-variant">Paylaşılan rapor kilitli. Düzenlemek için taslağa geri alın.</p>
            <button
              onClick={() => handleStatusChange("Draft")}
              disabled={statusAction !== null}
              className="mt-2 inline-flex items-center gap-1 border border-outline-variant px-3 py-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-on-surface hover:bg-surface-high disabled:opacity-50"
            >
              Taslağa geri al
            </button>
          </div>
        )}

        {mode === "edit" && !isLocked && (
          <div className="space-y-4">
            {REPORT_SECTIONS.map((section) => (
              <div key={section} className="border border-outline-variant bg-surface-lowest p-4">
                <label className="block text-xs font-mono uppercase tracking-wider text-on-surface-variant mb-2">{section}</label>
                {section === "Dönem Verileri" ? (
                  <>
                    <textarea
                      readOnly
                      value={sections[section] || ""}
                      onChange={(e) => {
                        setSections((prev) => ({ ...prev, [section]: e.target.value }));
                        setDirty(true);
                      }}
                      className="w-full border border-outline-variant bg-surface-low px-3 py-2 text-sm text-on-surface min-h-[120px] font-sans"
                      placeholder={SECTION_HINTS[section]}
                    />
                    <div className="flex items-center gap-2 mt-2">
                      <button
                        onClick={handleRefreshStats}
                        disabled={refreshing}
                        className="inline-flex items-center gap-1 border border-outline-variant px-3 py-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-on-surface hover:bg-surface-high disabled:opacity-50"
                      >
                        {refreshing ? "Yenileniyor…" : "Verileri yenile"}
                      </button>
                      <p className="text-xs text-on-surface-variant">Notion'daki görüşme, görev, hedef ve değerlendirme kayıtlarından otomatik hesaplanır.</p>
                    </div>
                  </>
                ) : (
                  <textarea
                    value={sections[section] || ""}
                    onChange={(e) => {
                      setSections((prev) => ({ ...prev, [section]: e.target.value }));
                      setDirty(true);
                    }}
                    className="w-full border border-outline-variant bg-surface-lowest px-3 py-2 text-sm text-on-surface min-h-[120px] font-sans"
                    placeholder={SECTION_HINTS[section]}
                  />
                )}
              </div>
            ))}

            <div className="sticky bottom-0 sm:static flex items-center justify-between gap-4 p-4 border-t border-outline-variant bg-surface-lowest/80 backdrop-blur-sm no-print">
              {dirty && <p className="text-sm text-destructive">Kaydedilmemiş değişiklik var</p>}
              <button
                onClick={handleSave}
                disabled={saving}
                className="bg-primary text-on-primary px-4 py-2 text-[11px] font-mono font-semibold uppercase tracking-wider disabled:opacity-50"
              >
                {saving ? "Kaydediliyor…" : "Kaydet"}
              </button>
            </div>
          </div>
        )}

        {mode === "coach" && (
          <article className="prose prose-invert max-w-none space-y-6">
            {REPORT_SECTIONS.map((section) => (
              <section key={section}>
                <h2 className="text-lg font-semibold text-on-surface mb-2">{section}</h2>
                <div className="text-on-surface-variant whitespace-pre-wrap">
                  {sections[section] ? sections[section].split("\n").map((p, i) => <p key={i}>{p || <em>—</em>}</p>) : <em>—</em>}
                </div>
              </section>
            ))}
          </article>
        )}

        {mode === "parent" && (
          <>
            <div className="mb-4 p-3 border border-primary/40 bg-primary/5 text-sm text-primary no-print">
              Veli bu görünümü görür.
            </div>
            <article className="prose prose-invert max-w-none space-y-6">
              {REPORT_SECTIONS.map((section) => (
                <section key={section}>
                  <h2 className="text-lg font-semibold text-on-surface mb-2">{section}</h2>
                  <div className="text-on-surface-variant whitespace-pre-wrap">
                    {sections[section] ? sections[section].split("\n").map((p, i) => <p key={i}>{p || <em>—</em>}</p>) : <em>—</em>}
                  </div>
                </section>
              ))}
            </article>
          </>
        )}

        <div className="hidden print:block print-only">
          <article className="prose max-w-none space-y-6">
            <header className="mb-8 text-center">
              <p className="font-bold text-xl">Koç360</p>
              <p className="text-sm text-gray-600">Öğrenci Koçluk Raporu</p>
            </header>
            <h1 className="text-2xl font-semibold mb-2">{report.studentName} için {labelOf(REPORT_TYPES, report.reportType)} Rapor</h1>
            <p className="text-sm text-gray-600 mb-8">{fmt(report.periodStart)} – {fmt(report.periodEnd)}</p>
            {REPORT_SECTIONS.map((section) => (
              <section key={section}>
                <h2 className="text-lg font-semibold mb-2">{section}</h2>
                <div className="whitespace-pre-wrap text-gray-700">
                  {sections[section] ? sections[section].split("\n").map((p, i) => <p key={i}>{p || <em>—</em>}</p>) : <em>—</em>}
                </div>
              </section>
            ))}
            <footer className="mt-12 pt-4 border-t text-xs text-gray-500 text-center">
              Bu rapor koçunuz tarafından Koç360 ile hazırlanmıştır.
            </footer>
          </article>
        </div>
      </div>
    </AppShell>
  );
}
