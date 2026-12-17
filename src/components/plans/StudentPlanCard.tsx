import { useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { toast } from "sonner";
import { DAYS, addDays, completion, dayIndex, type PlanItem, type StudyPlan } from "@/lib/plans/plan";
import { setPlanItemDone } from "@/lib/plans/plans.server";
import { firstClick } from "@/lib/ui/double-submit";
import { formatShortDateTR } from "@/lib/ui/labels";
import { cn } from "@/lib/utils";

function label(i: PlanItem) {
  const parts = [i.k ? `${i.s} · ${i.k}` : i.s, i.a];
  return parts.join(" — ");
}

function Row({ planId, item }: { planId: string; item: PlanItem }) {
  const router = useRouter();
  const [done, setDone] = useState(!!item.done);
  const [busy, setBusy] = useState(false);
  return (
    <li className="flex items-start gap-3 py-2">
      <button
        type="button"
        disabled={busy}
        aria-label={done ? "Yapılmadı olarak işaretle" : "Yapıldı olarak işaretle"}
        onClick={async () => {
          if (busy || !firstClick("plan-" + item.id)) return;
          const next = !done;
          setDone(next);
          setBusy(true);
          try {
            await setPlanItemDone({ data: { planId, itemId: item.id, done: next } });
            void router.invalidate();
          } catch (e) {
            setDone(!next);
            toast.error(e instanceof Error ? e.message : "İşlem başarısız.");
          } finally {
            setBusy(false);
          }
        }}
        className={cn("mt-0.5 h-6 w-6 shrink-0 rounded border border-outline-variant text-xs", done ? "bg-primary text-on-primary" : "bg-surface-lowest")}
      >
        {done && "✓"}
      </button>
      <div className="min-w-0 flex-1">
        <p className={cn("text-sm", done ? "text-on-surface-variant line-through" : "text-on-surface")}>{label(item)}</p>
        <p className="text-[11px] font-mono text-on-surface-variant">
          {[item.q ? `${item.q} soru` : null, item.m ? `${item.m} dk` : null, item.r || null].filter(Boolean).join(" · ")}
        </p>
        {item.n && <p className="text-[11px] text-on-surface-variant">{item.n}</p>}
      </div>
    </li>
  );
}

export function StudentPlanCard({ plan, today }: { plan: StudyPlan | null; today: string }) {
  const todayIdx = dayIndex(today);
  const [open, setOpen] = useState<number>(todayIdx);
  if (!plan) {
    return (
      <section className="border border-outline-variant bg-surface-lowest">
        <div className="border-b border-outline-variant px-4 py-3"><h2 className="text-[11px] font-bold uppercase tracking-[0.08em] text-on-surface-variant">Bu haftaki programım</h2></div>
        <p className="px-4 py-3 text-sm text-on-surface-variant">Koçun bu hafta için henüz program onaylamadı.</p>
      </section>
    );
  }
  const c = completion(plan.items);
  return (
    <section className="border border-outline-variant bg-surface-lowest">
      <div className="flex items-center justify-between border-b border-outline-variant px-4 py-3">
        <h2 className="text-[11px] font-bold uppercase tracking-[0.08em] text-on-surface-variant">Bu haftaki programım</h2>
        <span className="text-[11px] font-mono tabular-nums text-on-surface-variant">{c.done}/{c.total} · %{c.pct}</span>
      </div>
      <div className="divide-y divide-[color:var(--outline-variant)] px-4">
        {DAYS.map((day, d) => {
          const list = plan.items.filter((i) => i.d === d);
          if (!list.length) return null;
          const dd = list.filter((i) => i.done).length;
          return (
            <div key={day} className="py-2">
              <button type="button" onClick={() => setOpen(open === d ? -1 : d)} className="flex w-full items-baseline justify-between text-left">
                <span className={cn("text-sm font-semibold", d === todayIdx ? "text-primary" : "text-on-surface")}>
                  {open === d ? "▾" : "▸"} {day}{d === todayIdx ? " (bugün)" : ""} <span className="font-mono text-[11px] font-normal text-on-surface-variant">{formatShortDateTR(addDays(plan.weekStart, d))}</span>
                </span>
                <span className="font-mono text-[11px] tabular-nums text-on-surface-variant">{dd}/{list.length}</span>
              </button>
              {open === d && (
                <ul className="divide-y divide-[color:var(--outline-variant)]">
                  {list.map((i) => <Row key={i.id} planId={plan.id} item={i} />)}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
