import { curriculumForGrade } from "@/lib/exams/catalog";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { toast } from "sonner";
import { ACTIVITIES, DAYS, GENERAL_EXAM, addDays, completion, mondayOf, newItemId, subjectTopics, trackFromGrade, type PlanItem, type StudyPlan, type Track } from "@/lib/plans/plan";
import { deletePlanDraft, generatePlanDraft, savePlan } from "@/lib/plans/plans.server";
import { formatShortDateTR } from "@/lib/ui/labels";
import { cn } from "@/lib/utils";

const todayIstanbul = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date());
const input = "w-full border border-outline-variant bg-surface-lowest px-2 py-1.5 text-sm text-on-surface";
const btn = "border border-outline-variant px-3 py-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-on-surface hover:bg-surface-high disabled:opacity-50";
const btnPrimary = "bg-primary px-3 py-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-on-primary disabled:opacity-50";

function Section({ title, right, children }: { title: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="border border-outline-variant bg-surface-lowest">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant px-4 py-3">
        <h2 className="text-[11px] font-bold uppercase tracking-[0.08em] text-on-surface-variant">{title}</h2>
        {right}
      </div>
      <div className="px-4 py-3">{children}</div>
    </section>
  );
}

export function PlanTab({ studentId, plans, grade, examKinds }: { studentId: string; plans: StudyPlan[]; grade: string | null; examKinds: string[] }) {
  const router = useRouter();
  const thisWeek = mondayOf(todayIstanbul());
  const weeks = [addDays(thisWeek, -7), thisWeek, addDays(thisWeek, 7)];
  const [week, setWeek] = useState(thisWeek);
  const plan = plans.find((p) => p.weekStart === week) ?? null;
  const [track, setTrack] = useState<Track>(plan?.track ?? trackFromGrade(grade, examKinds) ?? "LGS");
  const [items, setItems] = useState<PlanItem[]>(plan?.items ?? []);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    setItems(plan?.items ?? []);
    if (plan) setTrack(plan.track);
    setDirty(false);
  }, [plan?.id, plan?.items, week]);

  const topics = useMemo(() => subjectTopics(track, curriculumForGrade(grade)), [track, grade]);
  const subjects = [...Object.keys(topics), GENERAL_EXAM];
  const comp = completion(items);

  const run = async (key: string, fn: () => Promise<unknown>, ok: string) => {
    if (busy) return;
    setBusy(key);
    try {
      await fn();
      toast.success(ok);
      setDirty(false);
      await router.invalidate();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "İşlem başarısız.");
    } finally {
      setBusy(null);
    }
  };

  const update = (id: string, patch: Partial<PlanItem>) => {
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...patch } : i)));
    setDirty(true);
  };
  const remove = (id: string) => { setItems((prev) => prev.filter((i) => i.id !== id)); setDirty(true); };
  const add = (d: number) => { setItems((prev) => [...prev, { id: newItemId(), d, s: Object.keys(topics)[0], a: "Soru" }]); setDirty(true); };

  const weekPicker = (
    <div className="flex gap-1">
      {weeks.map((w, i) => (
        <button key={w} type="button" onClick={() => setWeek(w)} className={cn("border px-2 py-1 text-[11px] font-mono", w === week ? "border-primary bg-primary text-on-primary" : "border-outline-variant text-on-surface-variant")}>
          {["Geçen hafta", "Bu hafta", "Gelecek hafta"][i]}
        </button>
      ))}
    </div>
  );

  const generate = () =>
    run("ai", async () => {
      const r = await generatePlanDraft({ data: { studentId, weekStart: week, track, planId: plan?.id } });
      if (r.aiFailed) toast.message("AI yanıt vermedi; kural tabanlı taslak oluşturuldu.");
    }, "Taslak hazır. Düzenleyip onaylayın.");

  if (!plan) {
    return (
      <Section title={`Haftalık program · ${formatShortDateTR(week)} haftası`} right={weekPicker}>
        <p className="text-sm text-on-surface-variant">Bu hafta için program yok. AI, deneme sonuçlarındaki eksik konulara göre taslak önerir; eksik yoksa sınava kalan süreye göre genel program kurar. Öğrenci, siz onaylayana kadar görmez.</p>
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className="text-xs text-on-surface-variant">Hedef sınav
            <select value={track} onChange={(e) => setTrack(e.target.value as Track)} className={input}>
              <option value="LGS">LGS</option>
              <option value="YKS">YKS (TYT/AYT)</option>
            </select>
          </label>
          <button type="button" disabled={!!busy} onClick={generate} className={btnPrimary}>{busy === "ai" ? "AI hazırlıyor… (1 dk sürebilir)" : "AI ile taslak oluştur"}</button>
          <button type="button" disabled={!!busy} onClick={() => run("bos", () => savePlan({ data: { studentId, weekStart: week, track, items: [] } }), "Boş taslak açıldı.")} className={btn}>Boş program</button>
        </div>
      </Section>
    );
  }

  return (
    <div className="space-y-4">
      <Section
        title={`Haftalık program · ${formatShortDateTR(week)} haftası`}
        right={
          <div className="flex flex-wrap items-center gap-2">
            {weekPicker}
            <span className={cn("border px-2 py-0.5 text-[10px] font-mono font-semibold uppercase tracking-wider", plan.status === "Approved" ? "border-emerald-700/40 bg-emerald-50 text-emerald-800" : "border-outline-variant bg-surface-high text-on-surface")}>
              {plan.status === "Approved" ? "Onaylı · öğrenci görüyor" : "Taslak · öğrenci görmüyor"}
            </span>
          </div>
        }
      >
        {plan.rationale && (
          <div className="mb-3 border-l-2 border-primary bg-surface-low px-3 py-2 text-xs text-on-surface">
            <p className="font-mono text-[10px] uppercase tracking-wider text-on-surface-variant">{plan.source === "AI" ? "AI önerisi" : plan.source === "Rules" ? "Kural tabanlı öneri" : "Not"}</p>
            <p className="mt-0.5 whitespace-pre-line">{plan.rationale}</p>
          </div>
        )}
        {plan.status === "Approved" && (
          <p className="mb-3 text-xs text-on-surface-variant">Öğrenci {comp.done}/{comp.total} maddeyi tamamladı (%{comp.pct}).</p>
        )}
        <div className="space-y-4">
          {DAYS.map((day, d) => {
            const list = items.filter((i) => i.d === d);
            return (
              <div key={day}>
                <div className="flex items-center justify-between border-b border-outline-variant pb-1">
                  <p className="text-sm font-semibold text-on-surface">{day} <span className="font-mono text-[11px] font-normal text-on-surface-variant">{formatShortDateTR(addDays(week, d))}</span></p>
                  <button type="button" onClick={() => add(d)} className="text-[11px] font-mono text-primary">+ satır</button>
                </div>
                {list.length === 0 && <p className="py-1.5 text-xs text-on-surface-variant">Boş gün.</p>}
                <ul className="divide-y divide-[color:var(--outline-variant)]">
                  {list.map((it) => (
                    <li key={it.id} className="grid grid-cols-2 gap-2 py-2 md:grid-cols-[9rem_1fr_6rem_1fr_4.5rem_4.5rem_2rem]">
                      <select aria-label="Ders" value={it.s} onChange={(e) => update(it.id, { s: e.target.value, k: undefined, a: e.target.value === GENERAL_EXAM ? "Deneme" : it.a })} className={input}>
                        {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                      <select aria-label="Konu" value={it.k ?? ""} onChange={(e) => update(it.id, { k: e.target.value || undefined })} className={input} disabled={it.s === GENERAL_EXAM}>
                        <option value="">Konu (genel)</option>
                        {(topics[it.s] ?? []).map((t) => <option key={t} value={t}>{t}</option>)}
                      </select>
                      <select aria-label="Etkinlik" value={it.a} onChange={(e) => update(it.id, { a: e.target.value as PlanItem["a"] })} className={input}>
                        {ACTIVITIES.map((a) => <option key={a} value={a}>{a}</option>)}
                      </select>
                      <input aria-label="Kaynak" value={it.r ?? ""} onChange={(e) => update(it.id, { r: e.target.value || undefined })} placeholder="Kaynak (kitap, sayfa)" maxLength={80} className={input} />
                      <input aria-label="Soru" type="number" min={0} max={300} value={it.q ?? ""} onChange={(e) => update(it.id, { q: e.target.value ? Number(e.target.value) : undefined })} placeholder="Soru" className={cn(input, "tabular-nums")} />
                      <input aria-label="Dakika" type="number" min={0} max={300} value={it.m ?? ""} onChange={(e) => update(it.id, { m: e.target.value ? Number(e.target.value) : undefined })} placeholder="Dk" className={cn(input, "tabular-nums")} />
                      <button type="button" aria-label="Satırı sil" onClick={() => remove(it.id)} className="text-on-surface-variant hover:text-destructive">✕{it.done ? <span className="ml-1 text-emerald-700">✓</span> : null}</button>
                      {it.n && <p className="col-span-2 text-[11px] text-on-surface-variant md:col-span-7">{it.n}</p>}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
        <div className="mt-4 flex flex-wrap gap-2 border-t border-outline-variant pt-3">
          <button type="button" disabled={!!busy || !dirty} onClick={() => run("kaydet", () => savePlan({ data: { studentId, weekStart: week, track, items, planId: plan.id } }), "Program kaydedildi.")} className={btn}>
            {busy === "kaydet" ? "Kaydediliyor…" : "Kaydet"}
          </button>
          {plan.status === "Draft" && (
            <>
              <button type="button" disabled={!!busy || !items.length} onClick={() => run("onay", async () => {
                const r = await savePlan({ data: { studentId, weekStart: week, track, items, planId: plan.id, approve: true } });
                if (!r.notified) toast.message("Öğrencinin portal hesabı yok ya da e-posta gönderilemedi; program panelde görünür.");
              }, "Program onaylandı; öğrenci görebilir.")} className={btnPrimary}>
                {busy === "onay" ? "Onaylanıyor…" : "Onayla ve öğrenciye aç"}
              </button>
              <button type="button" disabled={!!busy} onClick={() => { if (!dirty || confirm("Kaydedilmemiş değişiklikler kaybolacak. AI yeniden taslak hazırlasın mı?")) generate(); }} className={btn}>
                {busy === "ai" ? "AI hazırlıyor…" : "AI ile yeniden öner"}
              </button>
              <button type="button" disabled={!!busy} onClick={() => { if (confirm("Taslak silinsin mi?")) run("sil", () => deletePlanDraft({ data: { planId: plan.id } }), "Taslak silindi."); }} className="px-2 text-[11px] font-mono text-destructive disabled:opacity-50">Taslağı sil</button>
            </>
          )}
        </div>
      </Section>
    </div>
  );
}
