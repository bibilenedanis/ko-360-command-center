import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { firstClick } from "@/lib/ui/double-submit";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell/AppShell";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { REPORT_TYPES, REPORT_STATUSES, labelOf } from "@/lib/ui/options";
import { listReports, createReport } from "@/lib/reports/reports.server";

function fmt(iso: string) {
  if (!iso) return "—";
  const d = new Date(iso.slice(0, 10) + "T12:00:00");
  return d.toLocaleDateString("tr-TR", { day: "numeric", month: "short", year: "numeric" });
}

function StatusBadge({ status }: { status: string }) {
  const label = labelOf(REPORT_STATUSES, status);
  const base = "inline-flex items-center px-2 py-0.5 text-[10px] font-mono font-semibold uppercase tracking-wider rounded";
  switch (status) {
    case "Draft": return <span className={`${base} bg-surface-high text-on-surface-variant`}>{label}</span>;
    case "Ready": return <span className={`${base} text-primary border border-primary/40 bg-transparent`}>{label}</span>;
    case "Shared": return <span className={`${base} bg-primary text-on-primary`}>{label}</span>;
    case "Archived": return <span className={`${base} opacity-60 bg-surface-high text-on-surface-variant`}>{label}</span>;
    default: return <span className={`${base} bg-surface-high text-on-surface-variant`}>{label}</span>;
  }
}

export const Route = createFileRoute("/raporlar")({
  validateSearch: (search: Record<string, unknown>): { yeni?: number } => (search.yeni ? { yeni: 1 } : {}),
  loader: () => listReports(),
  head: () => ({ meta: [{ title: "Raporlar — Koç360" }] }),
  component: RaporlarPage,
});

function RaporlarPage() {
  const { items, students } = Route.useLoaderData();
  const router = useRouter();
  const [filter, setFilter] = useState<string>("all");
  const search = Route.useSearch();
  const [sheetOpen, setSheetOpen] = useState(!!search.yeni);
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });
  const weekAgo = new Date(Date.now() - 6 * 864e5).toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });
  const [form, setForm] = useState({ studentId: "", reportType: "Weekly", periodStart: weekAgo, periodEnd: today });
  const [pending, setPending] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pending || !firstClick("rapor-olustur")) return;
    setPending(true);
    try {
      const res = await createReport({ data: { studentId: form.studentId, reportType: form.reportType, periodStart: form.periodStart, periodEnd: form.periodEnd } });
      toast.success("Taslak oluşturuldu.");
      setSheetOpen(false);
      router.navigate({ to: "/raporlar/$reportId", params: { reportId: res.id } });
    } catch (err: any) {
      toast.error(err?.message ?? "Bir hata oluştu.");
    } finally {
      setPending(false);
    }
  };

  const counts = items.reduce((acc: Record<string, number>, r) => {
    acc.all++;
    acc[r.status] = (acc[r.status] ?? 0) + 1;
    return acc;
  }, { all: 0, Draft: 0, Ready: 0, Shared: 0, Archived: 0 });

  const filtered = filter === "all" ? items : items.filter(r => r.status === filter);

  return (
    <AppShell>
      <div className="p-4 sm:p-6 space-y-6">
        <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <p className="text-xs font-mono uppercase tracking-[0.18em] text-on-surface-variant">Raporlama</p>
            <h1 className="mt-2 text-3xl font-semibold text-on-surface">Raporlar</h1>
            <p className="mt-2 text-sm text-on-surface-variant">Öğrenci raporlarını hazırlayın, onaylayın ve veliyle paylaşın.</p>
          </div>
          <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
            <SheetTrigger asChild>
              <button className="bg-primary text-on-primary px-4 py-2 text-[11px] font-mono font-semibold uppercase tracking-wider disabled:opacity-50" disabled={pending}>+ Yeni rapor</button>
            </SheetTrigger>
            <SheetContent className="w-full max-w-md">
              <SheetHeader>
                <SheetTitle className="text-on-surface">Yeni rapor taslağı</SheetTitle>
              </SheetHeader>
              <form onSubmit={handleSubmit} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-mono uppercase tracking-wider text-on-surface-variant mb-1">Öğrenci *</label>
                  <select value={form.studentId} onChange={e => setForm(f => ({ ...f, studentId: e.target.value }))} className="w-full border border-outline-variant bg-surface-lowest px-3 py-2 text-sm text-on-surface" required>
                    <option value="">Seçiniz</option>
                    {students.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-mono uppercase tracking-wider text-on-surface-variant mb-1">Rapor türü</label>
                  <select value={form.reportType} onChange={e => setForm(f => ({ ...f, reportType: e.target.value }))} className="w-full border border-outline-variant bg-surface-lowest px-3 py-2 text-sm text-on-surface">
                    {REPORT_TYPES.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-on-surface-variant mb-1">Başlangıç *</label>
                    <input type="date" value={form.periodStart} onChange={e => setForm(f => ({ ...f, periodStart: e.target.value }))} className="w-full border border-outline-variant bg-surface-lowest px-3 py-2 text-sm text-on-surface" required />
                  </div>
                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-on-surface-variant mb-1">Bitiş *</label>
                    <input type="date" value={form.periodEnd} onChange={e => setForm(f => ({ ...f, periodEnd: e.target.value }))} className="w-full border border-outline-variant bg-surface-lowest px-3 py-2 text-sm text-on-surface" required />
                  </div>
                </div>
                <div className="flex justify-end pt-2">
                  <button type="submit" disabled={pending} className="bg-primary text-on-primary px-4 py-2 text-[11px] font-mono font-semibold uppercase tracking-wider disabled:opacity-50">Taslak oluştur</button>
                </div>
              </form>
            </SheetContent>
          </Sheet>
        </header>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Durum filtresi">
          {["all", "Draft", "Ready", "Shared", "Archived"].map(key => (
            <button key={key} onClick={() => setFilter(key)} className={`px-3 py-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider rounded border transition-colors ${filter === key ? "bg-primary text-on-primary border-primary" : "bg-surface-lowest text-on-surface border-outline-variant hover:bg-surface-high"}`}>
              {key === "all" ? "Tümü" : labelOf(REPORT_STATUSES, key)} <span className="ml-1 opacity-70">({counts[key as keyof typeof counts]})</span>
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="border border-outline-variant bg-surface-lowest p-8 text-center text-on-surface-variant">
            Henüz rapor yok. İlk raporu "Yeni rapor" ile oluşturun.
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map(r => (
              <Link key={r.id} to="/raporlar/$reportId" params={{ reportId: r.id }} className="block border border-outline-variant bg-surface-lowest p-4 hover:bg-surface-low transition-colors">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-on-surface truncate">{r.studentName}</p>
                    <p className="text-sm text-on-surface-variant truncate mt-0.5">{r.title}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-sm text-on-surface-variant">
                    <span className="text-[11px] font-mono uppercase tracking-wider">{labelOf(REPORT_TYPES, r.reportType)}</span>
                    <span className="hidden sm:inline">•</span>
                    <span className="hidden sm:inline">{fmt(r.periodStart)} – {fmt(r.periodEnd)}</span>
                    <StatusBadge status={r.status} />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}