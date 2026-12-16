import { GoalStatusSelect } from "./actions";
import type { StudentProfileRecord } from "@/lib/students/profile.server";
import { PanelHeader } from "./PanelHeader";
import { localizeStatus, localizeEnum } from "@/lib/ui/labels";

interface GoalsPanelProps {
  items: StudentProfileRecord[];
}

export function GoalsPanel({ items }: GoalsPanelProps) {
  return (
    <section className="border border-outline-variant bg-surface-lowest">
      <PanelHeader title="Hedefler" count={items.length} />

      {items.length > 0 ? (
        <div className="divide-y divide-[color:var(--outline-variant)]">
          {items.map((item) => (
            <div key={item.id} className="px-5 py-4">
              <div className="flex items-start justify-between gap-4">
                <p className="font-medium leading-snug text-on-surface">
                  {item.title}
                </p>
                <GoalStatusSelect goalId={item.id} value={item.status} />
              </div>
              {(item.detail || item.date) && (
                <p className="mt-1.5 text-xs text-on-surface-variant">
                  {[localizeEnum(item.detail), item.date].filter(Boolean).join("  •  ")}
                </p>
              )}
            </div>
          ))}
        </div>
      ) : (
        <p className="px-5 py-5 text-sm text-on-surface-variant">
          Bu öğrenci için aktif hedef yok.
        </p>
      )}
    </section>
  );
}
