import { Fragment } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/app-shell/AppShell";
import { getSchedule, type ScheduleSession, type ScheduleTask } from "@/lib/schedule/schedule.server";
import { NewSessionButton, TaskCompleteButton, SessionStatusSelect } from "@/components/student-360/actions";
import { SESSION_TYPES, DELIVERY_METHODS, PRIORITIES, labelOf } from "@/lib/ui/options";
import { cn } from "@/lib/utils";

function addDays(iso: string, n: number): string {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function mondayOf(iso: string): string {
  const d = new Date(iso + "T00:00:00Z");
  const day = d.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  return addDays(iso, diff);
}

function monthRange(iso: string): { first: string; last: string } {
  const d = new Date(iso + "T00:00:00Z");
  const first = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0));
  return {
    first: first.toISOString().slice(0, 10),
    last: last.toISOString().slice(0, 10),
  };
}

function dayLabel(iso: string): string {
  return new Date(iso + "T00:00:00Z").toLocaleDateString("tr-TR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
}

function shortDayLabel(iso: string): string {
  return new Date(iso + "T00:00:00Z").toLocaleDateString("tr-TR", {
    weekday: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function timeOf(iso: string): string {
  if (iso.length === 10) return "Saat yok";
  return new Date(iso).toLocaleTimeString("tr-TR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Istanbul",
  });
}

function istDay(iso: string): string {
  if (iso.length === 10) return iso;
  return new Date(iso).toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });
}

function todayIstanbul(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });
}

export const Route = createFileRoute("/schedule")({
  validateSearch: (s: Record<string, unknown>) => ({
    gorunum: s.gorunum === "hafta" || s.gorunum === "ay" ? s.gorunum : "bugun",
    tarih: typeof s.tarih === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.tarih) ? s.tarih : undefined,
  }) as { gorunum: "bugun" | "hafta" | "ay"; tarih?: string },
  loaderDeps: ({ search }) => search,
  loader: async ({ deps }) => {
    const anchor = deps.tarih ?? todayIstanbul();
    let from: string, to: string;

    if (deps.gorunum === "bugun") {
      from = to = anchor;
    } else if (deps.gorunum === "hafta") {
      const mon = mondayOf(anchor);
      from = mon;
      to = addDays(mon, 6);
    } else {
      const range = monthRange(anchor);
      from = range.first;
      to = range.last;
    }

    const data = await getSchedule({ data: { from, to } });
    return { ...data, from, to, anchor };
  },
  head: () => ({ meta: [{ title: "Takvim — Koç360" }] }),
  component: TakvimPage,
});

function TakvimPage() {
  const data = Route.useLoaderData();
  const search = Route.useSearch();
  const { gorunum, tarih } = search;
  const { sessions, tasks, overdueTasks, students, from, to, anchor } = data;

  const prevAnchor = (() => {
    if (gorunum === "bugun") return addDays(anchor, -1);
    if (gorunum === "hafta") return addDays(anchor, -7);
    const d = new Date(anchor + "T00:00:00Z");
    d.setUTCMonth(d.getUTCMonth() - 1);
    return d.toISOString().slice(0, 10);
  })();

  const nextAnchor = (() => {
    if (gorunum === "bugun") return addDays(anchor, 1);
    if (gorunum === "hafta") return addDays(anchor, 7);
    const d = new Date(anchor + "T00:00:00Z");
    d.setUTCMonth(d.getUTCMonth() + 1);
    return d.toISOString().slice(0, 10);
  })();

  const rangeLabel = (() => {
    if (gorunum === "bugun") return dayLabel(anchor);
    if (gorunum === "hafta") return `${dayLabel(from)} — ${dayLabel(to)}`;
    return new Date(anchor + "T00:00:00Z").toLocaleDateString("tr-TR", { month: "long", year: "numeric", timeZone: "UTC" });
  })();

  const sessionsByDay = new Map<string, ScheduleSession[]>();
  for (const s of sessions) {
    const d = istDay(s.date);
    if (!sessionsByDay.has(d)) sessionsByDay.set(d, []);
    sessionsByDay.get(d)!.push(s);
  }
  for (const arr of sessionsByDay.values()) {
    arr.sort((a, b) => a.date.localeCompare(b.date));
  }

  const tasksByDay = new Map<string, ScheduleTask[]>();
  for (const t of tasks) {
    const d = istDay(t.dueDate);
    if (!tasksByDay.has(d)) tasksByDay.set(d, []);
    tasksByDay.get(d)!.push(t);
  }

  const overdueByDay = new Map<string, ScheduleTask[]>();
  for (const t of overdueTasks) {
    const d = istDay(t.dueDate);
    if (!overdueByDay.has(d)) overdueByDay.set(d, []);
    overdueByDay.get(d)!.push(t);
  }

  const isToday = (d: string) => d === todayIstanbul();

  if (gorunum === "bugun") {
    const daySessions = sessionsByDay.get(anchor) || [];
    const dayTasks = tasksByDay.get(anchor) || [];
    const dayOverdue = overdueByDay.get(anchor) || [];

    return (
      <AppShell>
        <div className="space-y-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Planlama</p>
              <h1 className="text-3xl font-bold tracking-tight">Takvim</h1>
              <p className="text-muted-foreground mt-1">Görüşmeleriniz ve son tarihli görevler.</p>
            </div>
            <div className="flex-shrink-0">
              <NewSessionButton students={students} />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
            <div className="flex items-center gap-1 border rounded-md p-1 bg-background">
              {(["bugun", "hafta", "ay"] as const).map((g) => (
                <Link
                  key={g}
                  to="/schedule"
                  search={({ gorunum: _, ...rest }) => ({ gorunum: g, ...rest })}
                  className={cn(
                    "px-3 py-1.5 rounded text-sm font-medium transition-colors",
                    gorunum === g
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground hover:bg-accent"
                  )}
                >
                  {g === "bugun" && "Bugün"}
                  {g === "hafta" && "Hafta"}
                  {g === "ay" && "Ay"}
                </Link>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/schedule"
                search={{ gorunum, tarih: prevAnchor }}
                className="p-2 rounded-lg hover:bg-accent transition-colors"
                aria-label="Önceki"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
              </Link>
              <span className="px-3 py-1 text-sm font-medium whitespace-nowrap">{rangeLabel}</span>
              <Link
                to="/schedule"
                search={{ gorunum, tarih: nextAnchor }}
                className="p-2 rounded-lg hover:bg-accent transition-colors"
                aria-label="Sonraki"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
              </Link>
              <Link
                to="/schedule"
                search={{ gorunum: "bugun" }}
                className="px-3 py-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
              >
                Bugün
              </Link>
            </div>
          </div>

          <h2 className="text-xl font-semibold">{dayLabel(anchor)}</h2>

          <div className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">
              <h3 className="font-semibold text-lg">Görüşmeler</h3>
              {daySessions.length === 0 ? (
                <div className="rounded-lg border p-8 text-center text-muted-foreground">Bu gün planlı görüşme yok.</div>
              ) : (
                <div className="space-y-3">
                  {daySessions.map((session) => (
                    <div key={session.id} className="rounded-lg border p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                      <div className="flex items-center gap-4 min-w-0 flex-1">
                        <span className="font-mono text-sm text-muted-foreground whitespace-nowrap">{timeOf(session.date)}</span>
                        <Link
                          to="/students/$studentId" params={{ studentId: session.studentId }}
                          className="font-medium hover:underline truncate"
                        >
                          {session.studentName}
                        </Link>
                        <div className="flex items-center gap-2 flex-wrap">
                          {session.type && (
                            <span className="px-2 py-0.5 text-xs rounded bg-secondary">{labelOf(SESSION_TYPES, session.type)}</span>
                          )}
                          {session.delivery && (
                            <span className="px-2 py-0.5 text-xs rounded bg-secondary">{labelOf(DELIVERY_METHODS, session.delivery)}</span>
                          )}
                          {session.duration && (
                            <span className="px-2 py-0.5 text-xs rounded bg-secondary">{session.duration} dk</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 flex-wrap">
                        <SessionStatusSelect sessionId={session.id} value={session.status} />
                        <Link
                          to="/sessions/$sessionId" params={{ sessionId: session.id }}
                          className="px-3 py-1.5 text-sm bg-primary text-primary-foreground rounded hover:opacity-90 transition-opacity"
                        >
                          Görüşmeyi aç
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-6">
              <div>
                <h3 className="font-semibold text-lg">Bugün son tarihli görevler</h3>
                {dayTasks.length === 0 ? (
                  <p className="text-muted-foreground mt-2">Bugün son tarihli görev yok.</p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {dayTasks.map((task) => (
                      <li key={task.id} className="flex items-start gap-3 p-3 rounded-lg border">
                        <TaskCompleteButton taskId={task.id} done={task.status === "Done"} />
                        <div className="flex-1 min-w-0">
                          <p className={cn("font-medium", task.status === "Done" && "line-through text-muted-foreground")}>
                            {task.title}
                          </p>
                          <p className="text-xs text-muted-foreground">{task.studentName}</p>
                        </div>
                        {task.priority && (
                          <span className="px-2 py-0.5 text-xs rounded bg-secondary">{labelOf(PRIORITIES, task.priority)}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {dayOverdue.length > 0 && (
                <div>
                  <h3 className="font-semibold text-lg text-destructive">Gecikmiş görevler</h3>
                  <ul className="mt-2 space-y-2">
                    {dayOverdue.map((task) => (
                      <li key={task.id} className="flex items-start gap-3 p-3 rounded-lg border border-destructive/20 bg-destructive/5">
                        <TaskCompleteButton taskId={task.id} done={task.status === "Done"} />
                        <div className="flex-1 min-w-0">
                          <p className={cn("font-medium", task.status === "Done" && "line-through text-muted-foreground")}>
                            {task.title}
                          </p>
                          <p className="text-xs text-muted-foreground">{task.studentName}</p>
                        </div>
                        {task.priority && (
                          <span className="px-2 py-0.5 text-xs rounded bg-secondary">{labelOf(PRIORITIES, task.priority)}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      </AppShell>
    );
  }

  if (gorunum === "hafta") {
    const days: string[] = [];
    for (let i = 0; i < 7; i++) days.push(addDays(from, i));

    return (
      <AppShell>
        <div className="space-y-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Planlama</p>
              <h1 className="text-3xl font-bold tracking-tight">Takvim</h1>
              <p className="text-muted-foreground mt-1">Görüşmeleriniz ve son tarihli görevler.</p>
            </div>
            <div className="flex-shrink-0">
              <NewSessionButton students={students} />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
            <div className="flex items-center gap-1 border rounded-md p-1 bg-background">
              {(["bugun", "hafta", "ay"] as const).map((g) => (
                <Link
                  key={g}
                  to="/schedule"
                  search={({ gorunum: _, ...rest }) => ({ gorunum: g, ...rest })}
                  className={cn(
                    "px-3 py-1.5 rounded text-sm font-medium transition-colors",
                    gorunum === g
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground hover:bg-accent"
                  )}
                >
                  {g === "bugun" && "Bugün"}
                  {g === "hafta" && "Hafta"}
                  {g === "ay" && "Ay"}
                </Link>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/schedule"
                search={{ gorunum, tarih: prevAnchor }}
                className="p-2 rounded-lg hover:bg-accent transition-colors"
                aria-label="Önceki hafta"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
              </Link>
              <span className="px-3 py-1 text-sm font-medium whitespace-nowrap">{rangeLabel}</span>
              <Link
                to="/schedule"
                search={{ gorunum, tarih: nextAnchor }}
                className="p-2 rounded-lg hover:bg-accent transition-colors"
                aria-label="Sonraki hafta"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
              </Link>
              <Link
                to="/schedule"
                search={{ gorunum: "bugun" }}
                className="px-3 py-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
              >
                Bugün
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-7 gap-3">
            {days.map((day) => {
              const daySessions = sessionsByDay.get(day) || [];
              const dayTasks = tasksByDay.get(day) || [];
              const dayOverdue = overdueByDay.get(day) || [];
              const today = isToday(day);

              return (
                <div
                  key={day}
                  className={cn(
                    "border border-outline-variant p-3 flex flex-col lg:min-h-[180px]",
                    today && "border-primary bg-primary/5"
                  )}
                >
                  <Link
                    to="/schedule"
                    search={{ gorunum: "bugun", tarih: day }}
                    className={cn("font-medium text-sm mb-2 hover:underline", today && "text-primary")}
                  >
                    {shortDayLabel(day)}
                  </Link>
                  <div className="space-y-1.5 flex-1 overflow-hidden">
                    {daySessions.map((session) => (
                      <Link
                        key={session.id}
                        to="/sessions/$sessionId" params={{ sessionId: session.id }}
                        className="block text-xs p-1.5 rounded bg-secondary hover:bg-secondary/80 truncate"
                      >
                        <span className="font-mono text-[10px] text-muted-foreground mr-1">{timeOf(session.date)}</span>
                        {session.studentName}
                      </Link>
                    ))}
                    {dayTasks.map((task) => (
                      <div
                        key={task.id}
                        className={cn(
                          "text-xs p-1.5 rounded bg-muted truncate",
                          task.status === "Done" && "line-through text-muted-foreground"
                        )}
                      >
                        <span className="font-medium text-muted-foreground mr-1">Görev:</span>
                        {task.title}
                      </div>
                    ))}
                    {dayOverdue.map((task) => (
                      <div
                        key={task.id}
                        className="text-xs p-1.5 rounded bg-destructive/10 text-destructive truncate line-through"
                      >
                        <span className="font-medium mr-1">Gecikmiş:</span>
                        {task.title}
                      </div>
                    ))}
                    {daySessions.length === 0 && dayTasks.length === 0 && dayOverdue.length === 0 && (
                      <p className="text-xs text-muted-foreground italic">Boş</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </AppShell>
    );
  }

  const { first, last } = monthRange(anchor);
  const start = mondayOf(first);
  const end = addDays(mondayOf(last), 6);

  const weeks: string[][] = [];
  let current = start;
  while (current <= end) {
    const week: string[] = [];
    for (let i = 0; i < 7; i++) {
      week.push(current);
      current = addDays(current, 1);
    }
    weeks.push(week);
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm text-muted-foreground">Planlama</p>
            <h1 className="text-3xl font-bold tracking-tight">Takvim</h1>
            <p className="text-muted-foreground mt-1">Görüşmeleriniz ve son tarihli görevler.</p>
          </div>
          <div className="flex-shrink-0">
            <NewSessionButton students={students} />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
          <div className="flex items-center gap-1 border rounded-md p-1 bg-background">
            {(["bugun", "hafta", "ay"] as const).map((g) => (
              <Link
                key={g}
                to="/schedule"
                search={({ gorunum: _, ...rest }) => ({ gorunum: g, ...rest })}
                className={cn(
                  "px-3 py-1.5 rounded text-sm font-medium transition-colors",
                  gorunum === g
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground hover:bg-accent"
                )}
              >
                {g === "bugun" && "Bugün"}
                {g === "hafta" && "Hafta"}
                {g === "ay" && "Ay"}
              </Link>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/schedule"
              search={{ gorunum, tarih: prevAnchor }}
              className="p-2 rounded-lg hover:bg-accent transition-colors"
              aria-label="Önceki ay"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
            </Link>
            <span className="px-3 py-1 text-sm font-medium whitespace-nowrap">{rangeLabel}</span>
            <Link
              to="/schedule"
              search={{ gorunum, tarih: nextAnchor }}
              className="p-2 rounded-lg hover:bg-accent transition-colors"
              aria-label="Sonraki ay"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
            </Link>
            <Link
              to="/schedule"
              search={{ gorunum: "bugun" }}
              className="px-3 py-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              Bugün
            </Link>
          </div>
        </div>

        <div className="rounded-lg border overflow-hidden">
          <div className="grid grid-cols-7 border-b bg-muted/50">
            {["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"].map((d) => (
              <div key={d} className="text-center text-xs font-medium text-muted-foreground py-2">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {weeks.map((week, wi) => (
              <Fragment key={wi}>
                {week.map((day) => {
                  const inMonth = day >= first && day <= last;
                  const today = isToday(day);
                  const daySessions = sessionsByDay.get(day) || [];
                  const dayTasks = tasksByDay.get(day) || [];
                  const dayOverdue = overdueByDay.get(day) || [];

                  return (
                    <Link
                      key={day}
                      to="/schedule"
                      search={{ gorunum: "bugun", tarih: day }}
                      className={cn(
                        "relative min-h-[100px] p-2 border-r border-b flex flex-col transition-colors hover:bg-accent",
                        !inMonth && "text-muted-foreground/50 bg-muted/30",
                        today && "bg-primary/5 border-primary"
                      )}
                    >
                      <span className={cn("text-sm font-medium", today && "text-primary")}>
                        {new Date(day + "T00:00:00Z").getUTCDate()}
                      </span>
                      <div className="flex flex-col gap-1 mt-1 flex-1 overflow-hidden">
                        {daySessions.length > 0 && (
                          <span className="text-xs px-1.5 py-0.5 rounded bg-primary/10 text-primary">
                            {daySessions.length} görüşme
                          </span>
                        )}
                        {(dayTasks.length > 0 || dayOverdue.length > 0) && (
                          <span className="text-xs px-1.5 py-0.5 rounded bg-secondary">
                            {dayTasks.length + dayOverdue.length} görev
                          </span>
                        )}
                      </div>
                    </Link>
                  );
                })}
              </Fragment>
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
