import { useMemo, useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { toast } from "sonner";
import { EXAM_CATALOG, EXAM_KINDS, calcNet, type ExamKind } from "@/lib/exams/catalog";
import { saveExam } from "@/lib/exams/exams.server";
import { firstClick } from "@/lib/ui/double-submit";
import { cn } from "@/lib/utils";

interface RowState {
  d: string;
  y: string;
  q: string;
  t: string[];
  open: boolean;
}

const input = "w-full border border-outline-variant bg-surface-lowest px-2 py-1.5 text-sm text-on-surface tabular-nums";

function emptyRows(kind: ExamKind): Record<string, RowState> {
  return Object.fromEntries(EXAM_CATALOG[kind].map((s) => [s.name, { d: "", y: "", q: String(s.questions), t: [], open: false }]));
}

const fmt = (n: number) => n.toLocaleString("tr-TR", { maximumFractionDigits: 2 });

/** Ders bazlı deneme girişi. Koç için studentId verilir; öğrenci kendi hesabıyla girer. */
export function ExamForm({ studentId, today, defaultKind = "LGS", onSaved }: { studentId?: string; today: string; defaultKind?: ExamKind; onSaved?: () => void }) {
  const router = useRouter();
  const [kind, setKind] = useState<ExamKind>(defaultKind);
  const [date, setDate] = useState(today);
  const [name, setName] = useState("");
  const [rows, setRows] = useState<Record<string, RowState>>(() => emptyRows(defaultKind));
  const [busy, setBusy] = useState(false);

  const subjects = EXAM_CATALOG[kind];
  const totalNet = useMemo(
    () => subjects.reduce((a, s) => {
      const r = rows[s.name];
      if (!r || (r.d === "" && r.y === "")) return a;
      return a + calcNet(kind, Number(r.d || 0), Number(r.y || 0));
    }, 0),
    [rows, subjects, kind],
  );

  const set = (s: string, patch: Partial<RowState>) => setRows((prev) => ({ ...prev, [s]: { ...prev[s], ...patch } }));

  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy || !firstClick("deneme")) return;
        setBusy(true);
        try {
          const payload = subjects.map((s) => ({ s: s.name, d: rows[s.name].d, y: rows[s.name].y, q: rows[s.name].q, t: rows[s.name].t }));
          const res = await saveExam({ data: { kind, date, name, rows: payload, studentId } });
          toast.success(`Deneme kaydedildi. Toplam net ${fmt(res.net)}.`);
          setRows(emptyRows(kind));
          setName("");
          onSaved?.();
          void router.invalidate();
        } catch (err) {
          toast.error(err instanceof Error ? err.message : "Kaydedilemedi.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <label className="text-xs text-on-surface-variant">Sınav
          <select
            value={kind}
            onChange={(e) => { const k = e.target.value as ExamKind; setKind(k); setRows(emptyRows(k)); }}
            className={input}
          >
            {EXAM_KINDS.map((k) => <option key={k} value={k}>{k}</option>)}
          </select>
        </label>
        <label className="text-xs text-on-surface-variant">Tarih
          <input type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} className={input} required />
        </label>
        <label className="col-span-2 text-xs text-on-surface-variant">Deneme adı (isteğe bağlı)
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} className={input} placeholder="Ör. Özdebir Türkiye Geneli 3" />
        </label>
      </div>

      <div className="border border-outline-variant">
        <div className="grid grid-cols-[1fr_3.5rem_3.5rem_3.5rem_3.5rem] gap-2 border-b border-outline-variant bg-surface-low px-3 py-2 text-[10px] font-mono uppercase tracking-wider text-on-surface-variant">
          <span>Ders</span><span className="text-center">Doğru</span><span className="text-center">Yanlış</span><span className="text-center">Soru</span><span className="text-right">Net</span>
        </div>
        <ul className="divide-y divide-[color:var(--outline-variant)]">
          {subjects.map((s) => {
            const r = rows[s.name];
            const filled = r.d !== "" || r.y !== "";
            const net = filled ? calcNet(kind, Number(r.d || 0), Number(r.y || 0)) : null;
            const over = Number(r.d || 0) + Number(r.y || 0) > Number(r.q || 0);
            return (
              <li key={s.name} className="px-3 py-2">
                <div className="grid grid-cols-[1fr_3.5rem_3.5rem_3.5rem_3.5rem] items-center gap-2">
                  <span className="text-sm text-on-surface">{s.name}</span>
                  <input aria-label={`${s.name} doğru`} type="number" inputMode="numeric" min={0} max={100} value={r.d} onChange={(e) => set(s.name, { d: e.target.value })} className={cn(input, "text-center", over && "border-destructive")} />
                  <input aria-label={`${s.name} yanlış`} type="number" inputMode="numeric" min={0} max={100} value={r.y} onChange={(e) => set(s.name, { y: e.target.value })} className={cn(input, "text-center", over && "border-destructive")} />
                  <input aria-label={`${s.name} soru sayısı`} type="number" inputMode="numeric" min={1} max={100} value={r.q} onChange={(e) => set(s.name, { q: e.target.value })} className={cn(input, "text-center text-on-surface-variant")} />
                  <span className="text-right font-mono text-sm tabular-nums text-on-surface">{net === null ? "—" : fmt(net)}</span>
                </div>
                {filled && (
                  <div className="mt-1.5">
                    <button type="button" onClick={() => set(s.name, { open: !r.open })} className="text-[11px] font-mono text-primary">
                      {r.open ? "▾" : "▸"} Eksik konular{r.t.length ? ` (${r.t.length})` : ""}
                    </button>
                    {r.open && (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {s.topics.map((t) => {
                          const on = r.t.includes(t);
                          return (
                            <button
                              key={t}
                              type="button"
                              aria-pressed={on}
                              onClick={() => set(s.name, { t: on ? r.t.filter((x) => x !== t) : [...r.t, t] })}
                              className={cn("border px-2 py-0.5 text-[11px]", on ? "border-primary bg-primary text-on-primary" : "border-outline-variant text-on-surface-variant")}
                            >
                              {t}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <div className="flex items-center justify-between border-t border-outline-variant bg-surface-low px-3 py-2">
          <span className="text-[11px] font-mono uppercase tracking-wider text-on-surface-variant">Toplam net</span>
          <span className="font-mono text-base font-semibold tabular-nums text-on-surface">{fmt(Math.round(totalNet * 100) / 100)}</span>
        </div>
      </div>
      <p className="text-[11px] text-on-surface-variant">
        Boş bırakılan dersler kaydedilmez. {kind === "LGS" ? "3 yanlış 1 doğruyu götürür." : "4 yanlış 1 doğruyu götürür."} Yanlış yapılan konular işaretlenirse konu eksikleri raporlanır.
      </p>
      <button type="submit" disabled={busy} className="w-full bg-primary px-3 py-2.5 text-[12px] font-mono font-semibold uppercase tracking-wider text-on-primary disabled:opacity-50">
        {busy ? "Kaydediliyor…" : "Denemeyi kaydet"}
      </button>
    </form>
  );
}
