import { TaskCompleteButton, TaskStatusSelect } from "./actions";
import type { StudentProfileRecord } from "@/lib/students/profile.server";
import { Icon } from "@/components/icon";
import { cn } from "@/lib/utils";
import { PanelHeader } from "./PanelHeader";
import { localizeStatus, formatShortDateTR, localizeEnum } from "@/lib/ui/labels";

interface TasksPanelProps {
  items: StudentProfileRecord[];
  overdueCount: number;
}

function isOverdue(item: StudentProfileRecord): boolean {
  if (!item.date) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(item.date);
  due.setHours(0, 0, 0, 0);
  return due < today;
}

function isDone(item: StudentProfileRecord): boolean {
  const s = item.status?.toLowerCase() ?? "";
  return ["done", "completed", "tamam", "kapali", "kapalı"].includes(s);
}

export function TasksPanel({ items, overdueCount }: TasksPanelProps) {
  const active = items.filter((i) => !isDone(i));
  const done = items.filter((i) => isDone(i));

  return (
    <section className="border border-outline-variant bg-surface-lowest">
      <PanelHeader
        title="Görevler"
        count={items.length}
        badge={
          overdueCount > 0
            ? { label: `${overdueCount} gecikmiş`, tone: "danger" }
            : undefined
        }
      />

      {items.length > 0 ? (
        <div className="divide-y divide-[color:var(--outline-variant)]">
          {active.map((item) => {
            const overdue = isOverdue(item);
            const dateLabel = item.date ? formatShortDateTR(item.date) : null;
            return (
              <div
                key={item.id}
                id={`gorev-${item.id}`}
                className={cn("flex items-center gap-3 px-5 py-3.5 scroll-mt-24 target:ring-2 target:ring-primary target:ring-inset", overdue && "bg-destructive/5")}
              >
                <TaskCompleteButton taskId={item.id} done={false} />
                <div className="min-w-0 flex-1">
                  <p
                    className={cn(
                      "text-sm font-medium leading-snug",
                      overdue ? "text-destructive" : "text-on-surface",
                    )}
                  >
                    {item.title}
                  </p>
                  {(item.detail || dateLabel) && (
                    <p
                      className={cn(
                        "mt-0.5 text-[11px] font-mono",
                        overdue ? "text-destructive" : "text-on-surface-variant",
                      )}
                    >
                      {overdue && dateLabel ? "Gecikmiş • " : ""}
                      {[localizeEnum(item.detail), !overdue ? dateLabel : null]
                        .filter(Boolean)
                        .join("  •  ")}
                    </p>
                  )}
                </div>
                <TaskStatusSelect taskId={item.id} value={item.status} />
              </div>
            );
          })}
          {done.map((item) => (
            <div
              key={item.id}
              id={`gorev-${item.id}`}
              className="flex items-center gap-3 px-5 py-3.5 opacity-50 scroll-mt-24"
            >
              <TaskCompleteButton taskId={item.id} done />
              <p className="flex-1 text-sm text-on-surface line-through decoration-on-surface-variant/40">
                {item.title}
              </p>
              <TaskStatusSelect taskId={item.id} value={item.status} />
            </div>
          ))}
        </div>
      ) : (
        <p className="px-5 py-5 text-sm text-on-surface-variant">
          Bu öğrenci için görev yok.
        </p>
      )}
    </section>
  );
}
