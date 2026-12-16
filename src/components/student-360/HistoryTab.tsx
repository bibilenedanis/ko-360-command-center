import type { StudentProfileData, StudentProfileRecord } from "@/lib/students/profile.server";
import { PanelHeader } from "./PanelHeader";
import { formatDateTR, formatMonthYearTR, localizeEnum } from "@/lib/ui/labels";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/icon";
import { Link } from "@tanstack/react-router";

type HistoryItemType = "goal" | "sprint" | "session" | "assessment" | "task" | "aiRecommendation";

interface HistoryItem {
  id: string;
  date: string | null;
  type: HistoryItemType;
  typeLabel: string;
  title: string;
  status: string | null;
  detail: string | null;
}

const TYPE_LABELS: Record<HistoryItemType, string> = {
  goal: "Hedef",
  sprint: "Sprint",
  session: "Görüşme",
  assessment: "Değerlendirme",
  task: "Görev",
  aiRecommendation: "AI Önerisi",
};

const TYPE_ICONS: Record<HistoryItemType, string> = {
  goal: "flag",
  sprint: "bolt",
  session: "event",
  assessment: "assignment",
  task: "check_circle",
  aiRecommendation: "psychology",
};

function toHistoryItems(data: StudentProfileData): HistoryItem[] {
  const items: HistoryItem[] = [];

  data.goals.forEach((g) => {
    if (g.date) {
      items.push({
        id: g.id,
        date: g.date,
        type: "goal",
        typeLabel: TYPE_LABELS.goal,
        title: g.title,
        status: g.status,
        detail: g.detail,
      });
    }
  });

  data.sprints.forEach((s) => {
    if (s.date) {
      items.push({
        id: s.id,
        date: s.date,
        type: "sprint",
        typeLabel: TYPE_LABELS.sprint,
        title: s.title,
        status: s.status,
        detail: s.detail,
      });
    }
  });

  data.sessions.forEach((s) => {
    if (s.date) {
      items.push({
        id: s.id,
        date: s.date,
        type: "session",
        typeLabel: TYPE_LABELS.session,
        title: s.title,
        status: s.status,
        detail: s.detail,
      });
    }
  });

  data.assessments.forEach((a) => {
    if (a.date) {
      items.push({
        id: a.id,
        date: a.date,
        type: "assessment",
        typeLabel: TYPE_LABELS.assessment,
        title: a.title,
        status: a.status,
        detail: a.detail,
      });
    }
  });

  data.tasks.forEach((t) => {
    if (t.date) {
      items.push({
        id: t.id,
        date: t.date,
        type: "task",
        typeLabel: TYPE_LABELS.task,
        title: t.title,
        status: t.status,
        detail: t.detail,
      });
    }
  });

  data.aiRecommendations.forEach((ai) => {
    if (ai.date) {
      items.push({
        id: ai.id,
        date: ai.date,
        type: "aiRecommendation",
        typeLabel: TYPE_LABELS.aiRecommendation,
        title: ai.title,
        status: ai.status,
        detail: ai.detail,
      });
    }
  });

  return items
    .sort((a, b) => {
      const da = a.date ? new Date(a.date).getTime() : -Infinity;
      const db = b.date ? new Date(b.date).getTime() : -Infinity;
      return db - da;
    })
    .slice(0, 100);
}

function getStatusBadgeClass(status: string | null): string {
  if (!status) return "border-outline-variant bg-surface-high text-on-surface";
  const s = status.toLowerCase();
  if (s.includes("tamam") || s.includes("done") || s.includes("bitti")) {
    return "border-emerald/50 bg-emerald/10 text-emerald";
  }
  if (s.includes("devam") || s.includes("progress") || s.includes("ing")) {
    return "border-primary/50 bg-primary/10 text-primary";
  }
  if (s.includes("plan") || s.includes("pending") || s.includes("bekle")) {
    return "border-amber/50 bg-amber/10 text-amber";
  }
  if (s.includes("iptal") || s.includes("cancel") || s.includes("red")) {
    return "border-destructive/50 bg-destructive/10 text-destructive";
  }
  return "border-outline-variant bg-surface-high text-on-surface";
}

interface HistoryTabProps {
  data: StudentProfileData;
}

export function HistoryTab({ data }: HistoryTabProps) {
  const items = toHistoryItems(data);
  const count = items.length;

  if (count === 0) {
    return (
      <section className="border border-outline-variant bg-surface-lowest">
        <PanelHeader title="Geçmiş" count={0} />
        <p className="px-5 py-5 text-sm text-on-surface-variant">
          Henüz kayıt yok.
        </p>
      </section>
    );
  }

  const grouped = new Map<string, HistoryItem[]>();
  items.forEach((item) => {
    if (!item.date) return;
    const key = formatMonthYearTR(item.date);
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key)!.push(item);
  });

  return (
    <section className="border border-outline-variant bg-surface-lowest">
      <PanelHeader title="Geçmiş" count={count} />

      <div className="divide-y divide-[color:var(--outline-variant)]">
        {Array.from(grouped.entries()).map(([month, monthItems]) => (
          <div key={month}>
            <div className="px-5 py-2.5 text-[11px] font-bold uppercase tracking-[0.08em] text-on-surface-variant bg-surface-low">
              {month}
            </div>
            {monthItems.map((item) => (
              <Link
                key={item.id}
                to="/sessions/$sessionId"
                params={{ sessionId: item.id }}
                disabled={item.type !== "session"}
                className={cn(
                  "flex items-start gap-3 px-5 py-3.5 transition-colors hover:bg-surface-low",
                  "group",
                )}
              >
                <div className="flex w-12 shrink-0 flex-col items-center border border-outline-variant bg-surface-high px-1 py-1">
                  <span className="text-[9px] font-mono uppercase text-on-surface-variant">
                    {formatDateTR(item.date!).split(" ")[1]}
                  </span>
                  <span className="text-sm font-bold leading-tight text-on-surface">
                    {formatDateTR(item.date!).split(" ")[0]}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Icon
                      name={TYPE_ICONS[item.type]}
                      className="text-[16px] text-on-surface-variant"
                    />
                    <span className={cn("border px-1.5 py-0.5 text-[10px] font-mono font-semibold uppercase tracking-wider rounded", getStatusBadgeClass(item.status))}>
                      {item.typeLabel}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-medium leading-snug text-on-surface">
                    {item.title}
                  </p>
                  {(item.detail || item.status) && (
                    <p className="mt-0.5 text-[11px] text-on-surface-variant">
                      {[localizeEnum(item.detail), localizeEnum(item.status)].filter(Boolean).join("  •  ")}
                    </p>
                  )}
                </div>
                <Icon
                  name="chevron_right"
                  className="shrink-0 text-[16px] text-on-surface-variant opacity-0 group-hover:opacity-100 transition-opacity"
                />
              </Link>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
