import { cn } from "@/lib/utils";
import { localizeStatus, formatShortDateTR } from "@/lib/ui/labels";
import type { StudentProfileRecord } from "@/lib/students/profile.server";
import { createTaskFromSession } from "@/lib/sessions/actions.server";
import { toast } from "sonner";
import { useRouter } from "@tanstack/react-router";
import { useState } from "react";

interface SessionTasksPanelProps {
  sessionId: string;
  commitments: string;
  overdue: StudentProfileRecord[];
  upcoming: StudentProfileRecord[];
  other: StudentProfileRecord[];
}

function priorityTone(detail: string | null): "high" | "medium" | "low" | "none" {
  const d = (detail ?? "").toLowerCase();
  if (d.includes("high") || d.includes("yüksek") || d === "kr") return "high";
  if (d.includes("medium") || d.includes("orta") || d === "or") return "medium";
  if (d.includes("low") || d.includes("düşük") || d === "ds") return "low";
  return "none";
}

function PriorityBadge({ detail }: { detail: string | null }) {
  const tone = priorityTone(detail);
  const label = detail ? localizeStatus(detail) || detail : "—";
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded px-2 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider",
        tone === "high" && "bg-destructive/10 text-destructive",
        tone === "medium" && "bg-primary/10 text-primary",
        tone === "low" && "bg-surface-high text-on-surface-variant",
        tone === "none" && "bg-surface-high text-on-surface-variant",
      )}
    >
      {label}
    </span>
  );
}

function StatusBadge({ status }: { status: string | null }) {
  if (!status) return <span className="text-[10px] font-mono text-on-surface-variant">—</span>;
  return (
    <span className="inline-flex shrink-0 items-center rounded bg-surface-high px-2 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider text-on-surface-variant">
      {localizeStatus(status)}
    </span>
  );
}

function TaskRow({
  task,
  overdue,
}: {
  task: StudentProfileRecord;
  overdue?: boolean;
}) {
  return (
    <tr className={cn("border-b border-outline-variant last:border-0", overdue && "bg-destructive/5")}>
      <td className="py-3 pr-3">
        <p className={cn("text-sm font-medium leading-snug", overdue ? "text-destructive" : "text-on-surface")}>
          {task.title}
        </p>
        {task.date && (
          <p className={cn("mt-0.5 text-[10px] font-mono", overdue ? "text-destructive" : "text-on-surface-variant")}>
            {overdue ? "Gecikmiş • " : "Son Tarih: "}
            {formatShortDateTR(task.date)}
          </p>
        )}
      </td>
      <td className="py-3 pr-3 align-middle">
        <PriorityBadge detail={task.detail} />
      </td>
      <td className="py-3 align-middle">
        <StatusBadge status={task.status} />
      </td>
    </tr>
  );
}

function extractCandidates(commitments: string): string[] {
  return commitments
    .split("\n")
    .map((line) => line.replace(/^[\s\-•*\d.)]+/, "").trim())
    .filter((line) => line.length > 0)
    .slice(0, 10);
}

export function SessionTasksPanel({
  sessionId,
  commitments,
  overdue,
  upcoming,
  other,
}: SessionTasksPanelProps) {
  const router = useRouter();
  const total = overdue.length + upcoming.length + other.length;
  const candidates = extractCandidates(commitments);
  const [addedSet, setAddedSet] = useState<Set<string>>(new Set());
  const [pendingText, setPendingText] = useState<string | null>(null);
  const [manualTitle, setManualTitle] = useState("");
  const [manualDueDate, setManualDueDate] = useState("");
  const [manualPending, setManualPending] = useState(false);

  async function handleConvertToTask(title: string) {
    setPendingText(title);
    try {
      await createTaskFromSession({ data: { sessionId, title, dueDate: undefined } });
      toast.success("Görev eklendi.");
      setAddedSet((prev) => new Set(prev).add(title));
      await router.invalidate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Görev eklenemedi.");
    } finally {
      setPendingText(null);
    }
  }

  async function handleManualAdd() {
    const title = manualTitle.trim();
    if (!title) return;
    setManualPending(true);
    try {
      await createTaskFromSession({
        data: { sessionId, title, dueDate: manualDueDate || undefined },
      });
      toast.success("Görev eklendi.");
      setManualTitle("");
      setManualDueDate("");
      await router.invalidate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Görev eklenemedi.");
    } finally {
      setManualPending(false);
    }
  }

  return (
    <section className="border border-outline-variant bg-surface-lowest">
      <div className="flex items-center justify-between border-b border-outline-variant px-5 py-3.5">
        <h2 className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.08em] text-on-surface-variant">
          <span className="inline-block h-2 w-2 bg-primary" />
          Görevler
        </h2>
        <div className="flex items-center gap-2">
          {overdue.length > 0 && (
            <span className="border border-destructive/40 bg-destructive/10 px-2 py-0.5 text-[10px] font-mono font-semibold uppercase tracking-wider text-destructive">
              {overdue.length} gecikmiş
            </span>
          )}
          <span className="text-[11px] font-mono tabular-nums text-on-surface-variant">
            {total}
          </span>
        </div>
      </div>

      <div className="px-5 py-4 border-b border-outline-variant">
        <h3 className="mb-3 text-[11px] font-bold uppercase tracking-[0.08em] text-on-surface-variant">
          Aksiyonları göreve çevir
        </h3>
        {candidates.length > 0 ? (
          <div className="space-y-2">
            {candidates.map((text) => {
              const isAdded = addedSet.has(text);
              const isPending = pendingText === text;
              return (
                <div key={text} className="flex items-center justify-between gap-3 px-3 py-2 bg-surface-high rounded">
                  <span className="flex-1 min-w-0 text-sm text-on-surface break-words">{text}</span>
                  {isAdded ? (
                    <span className="shrink-0 text-primary text-sm">✓ Eklendi</span>
                  ) : (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleConvertToTask(text)}
                      className="shrink-0 border border-outline-variant px-2 py-1 text-[11px] font-mono font-semibold uppercase tracking-wider hover:bg-surface-high disabled:opacity-50"
                    >
                      {isPending ? "Ekleniyor…" : "Göreve çevir"}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-on-surface-variant">
            "Taahhütler ve Çalışmalar" alanına her satıra bir aksiyon yazıp kaydedin; burada göreve çevirebilirsiniz.
          </p>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          <input
            type="text"
            placeholder="Yeni görev"
            value={manualTitle}
            onChange={(e) => setManualTitle(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleManualAdd()}
            className="flex-1 min-w-0 border border-outline-variant bg-surface-lowest px-3 py-2 text-sm"
          />
          <input
            type="date"
            value={manualDueDate}
            onChange={(e) => setManualDueDate(e.target.value)}
            aria-label="Son tarih"
            className="w-[140px] border border-outline-variant bg-surface-lowest px-3 py-2 text-sm"
          />
          <button
            type="button"
            disabled={manualPending || !manualTitle.trim()}
            onClick={handleManualAdd}
            className="bg-primary text-on-primary px-3 py-2 text-[11px] font-mono font-semibold uppercase tracking-wider disabled:opacity-50"
          >
            {manualPending ? "Ekleniyor…" : "Ekle"}
          </button>
        </div>
      </div>

      {total > 0 ? (
        <div className="px-5 py-4">
          <div className="max-h-[340px] overflow-y-auto">
            <table className="w-full text-left">
              <thead className="sticky top-0 bg-surface-lowest">
                <tr className="border-b border-outline-variant">
                  <th className="pb-2 pr-3 text-[10px] font-mono font-bold uppercase tracking-wider text-on-surface-variant">
                    Görev
                  </th>
                  <th className="pb-2 pr-3 text-[10px] font-mono font-bold uppercase tracking-wider text-on-surface-variant">
                    Öncelik
                  </th>
                  <th className="pb-2 text-[10px] font-mono font-bold uppercase tracking-wider text-on-surface-variant">
                    Durum
                  </th>
                </tr>
              </thead>
              <tbody>
              {overdue.map((t) => (
                <TaskRow key={t.id} task={t} overdue />
              ))}
              {upcoming.map((t) => (
                <TaskRow key={t.id} task={t} />
              ))}
              {other.map((t) => (
                <TaskRow key={t.id} task={t} />
              ))}
            </tbody>
            </table>
          </div>
        </div>
      ) : (
        <p className="px-5 py-5 text-sm text-on-surface-variant">
          Bu öğrenci için açık görev yok.
        </p>
      )}
    </section>
  );
}