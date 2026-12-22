import { curriculumForGrade } from "@/lib/exams/catalog";
import { useMemo, useState } from "react";
import { ExamForm } from "@/components/exams/ExamForm";
import { StudentPlanCard } from "@/components/plans/StudentPlanCard";
import { GelisimAlani } from "@/components/portal/GelisimAlani";
import { ExamAnalysisPanel } from "@/components/exams/ExamAnalysisPanel";
import { analyzeExams } from "@/lib/exams/analysis";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { firstClick } from "@/lib/ui/double-submit";
import { toast } from "sonner";
import { getStudentPortal, setOwnTaskDone, addDailyLog } from "@/lib/portal/portal.server";
import { PortalShell, Card, Stat, Empty, ProgressBar, MOOD_LABELS } from "@/components/portal/PortalShell";
import { formatShortDateTR, localizeEnum, localizeSessionType } from "@/lib/ui/labels";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/ogrenci")({
  head: () => ({ meta: [{ title: "Öğrenci Paneli — Koç360" }] }),
  loader: () => getStudentPortal(),
  component: OgrenciPage,
  errorComponent: ({ error }) => (
    <div className="mx-auto max-w-md p-8 text-center text-sm text-on-surface-variant">{(error as Error).message}</div>
  ),
});

type Data = Awaited<ReturnType<typeof getStudentPortal>>;

function OgrenciPage() {
  const d = Route.useLoaderData() as Data;
  const open = d.tasks.filter((t) => !t.done).sort((a, b) => (a.date ?? "9").localeCompare(b.date ?? "9"));
  const doneRecent = d.tasks.filter((t) => t.done).slice(0, 5);
  const upcoming = d.sessions.filter((s) => s.date && s.date.slice(0, 10) >= d.today && s.status === "Scheduled").slice(0, 3);
  const firstName = d.student.name.split(" ")[0];
  const examAnalysis = useMemo(() => analyzeExams(d.exams), [d.exams]);
  const [examOpen, setExamOpen] = useState(false);

  return (
    <PortalShell title="Öğrenci Paneli" userName={d.userName}>
      <div>
        <h1 className="text-2xl font-semibold text-on-surface">Merhaba {firstName}</h1>
        <p className="mt-1 text-sm text-on-surface-variant">
          {open.length ? `${open.length} açık görevin var${d.week.overdue ? `, ${d.week.overdue} tanesi gecikmiş` : ""}.` : "Açık görevin yok, harika."}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Bu hafta görev" value={`${d.week.tasksDone}/${d.week.tasksTotal}`} />
        <Stat label="Gecikmiş" value={d.week.overdue} tone={d.week.overdue ? "danger" : undefined} />
        <Stat label="7 gün çalışma" value={`${d.week.minutes} dk`} />
        <Stat label="7 gün soru" value={d.week.questions} />
      </div>

      <StudentPlanCard plan={d.plan} today={d.today} />

      <DailyLogForm today={d.today} />

      <GelisimAlani curriculum={curriculumForGrade(d.student.grade)} exams={d.exams} studied={d.studied} plan={d.plan} logDates={d.logs.map((l) => l.date)} today={d.today} tasksDone={d.tasks.filter((t) => t.done).length} />

      <Card title="Görevlerim">
        {open.length ? (
          <ul className="divide-y divide-[color:var(--outline-variant)]">
            {open.map((t) => <TaskRow key={t.id} id={t.id} title={t.title} date={t.date} done={false} overdue={t.overdue} />)}
          </ul>
        ) : <Empty>Açık görev yok.</Empty>}
        {doneRecent.length > 0 && (
          <details className="mt-3">
            <summary className="cursor-pointer text-[11px] font-mono uppercase tracking-wider text-on-surface-variant">Tamamlananlar</summary>
            <ul className="mt-2 divide-y divide-[color:var(--outline-variant)]">
              {doneRecent.map((t) => <TaskRow key={t.id} id={t.id} title={t.title} date={t.date} done overdue={false} />)}
            </ul>
          </details>
        )}
      </Card>

      <Card title="Hedeflerim">
        {d.goals.length ? (
          <ul className="space-y-3">
            {d.goals.map((g) => (
              <li key={g.id}>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-sm font-medium text-on-surface">{g.title}</p>
                  <span className="shrink-0 text-[11px] font-mono text-on-surface-variant">{localizeEnum(g.status)}{g.date ? ` · ${formatShortDateTR(g.date)}` : ""}</span>
                </div>
                <ProgressBar value={g.progress} />
              </li>
            ))}
          </ul>
        ) : <Empty>Koçun henüz hedef eklemedi.</Empty>}
        {d.sprints.length > 0 && (
          <div className="mt-4 border-t border-outline-variant pt-3">
            <p className="text-[11px] font-mono uppercase tracking-wider text-on-surface-variant">Aktif sprint</p>
            {d.sprints.slice(0, 2).map((s) => (
              <div key={s.id} className="mt-2">
                <p className="text-sm text-on-surface">{s.title}{s.date ? <span className="text-on-surface-variant"> · bitiş {formatShortDateTR(s.date)}</span> : null}</p>
                {s.detail && <p className="text-xs text-on-surface-variant">{s.detail}</p>}
                <ProgressBar value={s.progress} />
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card title="Yaklaşan görüşmeler">
        {upcoming.length ? (
          <ul className="space-y-2">
            {upcoming.map((s) => (
              <li key={s.id} className="flex justify-between gap-3 text-sm">
                <span className="text-on-surface">{s.title}</span>
                <span className="shrink-0 font-mono text-[12px] text-on-surface-variant">{formatShortDateTR(s.date!)} · {localizeSessionType(s.detail)}</span>
              </li>
            ))}
          </ul>
        ) : <Empty>Planlı görüşme yok.</Empty>}
      </Card>

      <Card
        title="Deneme ekle"
        right={<button type="button" onClick={() => setExamOpen((v) => !v)} className="text-[11px] font-mono text-primary">{examOpen ? "Kapat" : "Aç"}</button>}
      >
        {examOpen ? (
          <ExamForm curriculum={curriculumForGrade(d.student.grade)} today={d.today} onSaved={() => setExamOpen(false)} />
        ) : (
          <p className="text-sm text-on-surface-variant">Deneme sonucunu ders ders doğru ve yanlış olarak gir; netin otomatik hesaplanır.</p>
        )}
      </Card>

      <ExamAnalysisPanel curriculum={curriculumForGrade(d.student.grade)} exams={d.exams} analysis={examAnalysis} canDelete={(e) => e.enteredBy === "Student"} />

      <Card title="Günlük geçmişim">
        {d.logs.length ? (
          <ul className="divide-y divide-[color:var(--outline-variant)]">
            {d.logs.map((l) => (
              <li key={l.id} className="py-2 text-sm">
                <div className="flex justify-between gap-3">
                  <span className="font-medium text-on-surface">{formatShortDateTR(l.date)}</span>
                  <span className="font-mono text-[12px] text-on-surface-variant">
                    {[l.minutes != null ? `${l.minutes} dk` : null, l.questions != null ? `${l.questions} soru` : null, l.mood ? MOOD_LABELS[l.mood] : null].filter(Boolean).join(" · ")}
                  </span>
                </div>
                {(l.subjects || l.note) && <p className="mt-0.5 text-xs text-on-surface-variant">{[l.subjects, l.note].filter(Boolean).join(" — ")}</p>}
              </li>
            ))}
          </ul>
        ) : <Empty>Henüz günlük girişin yok. Bugün ne çalıştığını yukarıdan ekle.</Empty>}
      </Card>
    </PortalShell>
  );
}

function TaskRow({ id, title, date, done, overdue }: { id: string; title: string; date: string | null; done: boolean; overdue: boolean }) {
  const router = useRouter();
  const [local, setLocal] = useState(done);
  const [busy, setBusy] = useState(false);
  return (
    <li className={cn("flex items-center gap-3 py-2.5", overdue && "bg-destructive/5 -mx-4 px-4")}>
      <button
        type="button"
        disabled={busy}
        aria-label={local ? "Yeniden aç" : "Tamamlandı olarak işaretle"}
        onClick={async () => {
          if (busy || !firstClick("gorev-" + id)) return;
          const next = !local;
          setLocal(next);
          setBusy(true);
          try {
            await setOwnTaskDone({ data: { taskId: id, done: next } });
            toast.success(next ? "Görev tamamlandı." : "Görev yeniden açıldı.");
            void router.invalidate();
          } catch (e) {
            setLocal(!next);
            toast.error(e instanceof Error ? e.message : "İşlem başarısız.");
          } finally {
            setBusy(false);
          }
        }}
        className={cn("h-6 w-6 shrink-0 border border-outline-variant rounded text-xs", local ? "bg-primary text-on-primary" : "bg-surface-lowest")}
      >
        {local && "✓"}
      </button>
      <div className="min-w-0 flex-1">
        <p className={cn("text-sm", local ? "line-through text-on-surface-variant" : overdue ? "text-destructive font-medium" : "text-on-surface font-medium")}>{title}</p>
        {date && <p className={cn("text-[11px] font-mono", overdue ? "text-destructive" : "text-on-surface-variant")}>{overdue ? "Gecikti · " : "Son tarih "}{formatShortDateTR(date)}</p>}
      </div>
    </li>
  );
}

function DailyLogForm({ today }: { today: string }) {
  const router = useRouter();
  const [f, setF] = useState({ date: today, minutes: "", questions: "", subjects: "", mood: "", note: "" });
  const [busy, setBusy] = useState(false);
  const input = "w-full border border-outline-variant bg-surface-lowest px-3 py-2 text-sm text-on-surface";
  return (
    <Card title="Bugün ne çalıştın?">
      <form
        className="grid grid-cols-1 gap-3 sm:grid-cols-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy || !firstClick("gunluk")) return;
          setBusy(true);
          try {
            await addDailyLog({ data: f });
            toast.success("Günlük kaydedildi. Koçun görecek.");
            setF({ date: today, minutes: "", questions: "", subjects: "", mood: "", note: "" });
            void router.invalidate();
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Kaydedilemedi.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <label className="min-w-0 text-sm text-on-surface-variant">Tarih<input type="date" max={today} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} className={input} required /></label>
        <label className="min-w-0 text-sm text-on-surface-variant">Nasıldı?
          <select value={f.mood} onChange={(e) => setF({ ...f, mood: e.target.value })} className={input}>
            <option value="">Seç</option>
            {Object.entries(MOOD_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label className="min-w-0 text-sm text-on-surface-variant">Çalışma (dakika)<input type="number" inputMode="numeric" min={0} max={1440} value={f.minutes} onChange={(e) => setF({ ...f, minutes: e.target.value })} className={input} placeholder="90" /></label>
        <label className="min-w-0 text-sm text-on-surface-variant">Çözülen soru<input type="number" inputMode="numeric" min={0} value={f.questions} onChange={(e) => setF({ ...f, questions: e.target.value })} className={input} placeholder="40" /></label>
        <label className="col-span-1 text-sm text-on-surface-variant sm:col-span-2">Dersler<input value={f.subjects} onChange={(e) => setF({ ...f, subjects: e.target.value })} className={input} placeholder="Matematik, Türkçe paragraf" /></label>
        <label className="col-span-1 text-sm text-on-surface-variant sm:col-span-2">Not<textarea value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} className={input} rows={2} placeholder="Zorlandığın konu, sorun..." /></label>
        <button type="submit" disabled={busy} className="col-span-1 bg-primary px-3 py-2.5 text-[12px] font-mono font-semibold uppercase tracking-wider text-on-primary disabled:opacity-50 sm:col-span-2">
          {busy ? "Kaydediliyor…" : "Günlüğü kaydet"}
        </button>
      </form>
    </Card>
  );
}
