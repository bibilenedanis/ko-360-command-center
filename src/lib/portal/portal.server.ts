import { createServerFn } from "@tanstack/react-start";
import { getCurrentUser, type SessionUser } from "@/lib/auth/session.server";
import { loadStudentProfile } from "@/lib/students/profile.server";
import { createNotionClient } from "@/lib/notion/client.server";
import { getNotionConfig } from "@/lib/notion/config.server";
import { invalidateNotionCache, resolveDataSourceId, type RawNotionPage } from "@/lib/notion/queries.server";
import { extractDate, extractRelationIds, extractSelect, extractTitle } from "@/lib/notion/transformers";
import { queryAllReports, shareToken } from "@/lib/reports/reports.server";
import { DAILY_LOGS_DB } from "./daily-logs.server";
import { mondayOf } from "@/lib/plans/plan";
import { studiedTopics } from "@/lib/progress/progress";
export type { DailyLog } from "./daily-logs.server";

type PortalUser = Extract<SessionUser, { signedIn: true }>;

async function requirePortal(role: "student" | "parent"): Promise<PortalUser> {
  const user = await getCurrentUser();
  if (!user.signedIn || user.role !== role) throw new Error("Bu sayfa için yetkiniz yok.");
  if (!user.studentIds.length) throw new Error("Hesabınız henüz bir öğrenciye bağlanmamış. Koçunuzla iletişime geçin.");
  return user;
}

const sameId = (a: string, b: string) => a.replace(/-/g, "") === b.replace(/-/g, "");

function todayIstanbul(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date());
}
function daysAgo(n: number): string {
  const d = new Date(Date.now() - n * 86400000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(d);
}

async function studentSummary(studentId: string, user: SessionUser, withStudied = false) {
  const profile = await loadStudentProfile(studentId, user);
  const today = todayIstanbul();
  const done = (s: string | null) => s === "Done" || s === "Completed";
  const tasks = profile.tasks.map((t) => ({ ...t, done: done(t.status), overdue: !done(t.status) && !!t.date && t.date.slice(0, 10) < today }));
  const weekStart = daysAgo(6);
  const weekTasks = tasks.filter((t) => t.date && t.date.slice(0, 10) >= weekStart && t.date.slice(0, 10) <= today);
  const logs = profile.dailyLogs;
  const weekLogs = logs.filter((l) => l.date >= weekStart);
  return {
    student: { id: profile.student.id, name: profile.student.name, grade: profile.student.grade ?? null },
    goals: profile.goals.filter((g) => g.status !== "Cancelled"),
    sprints: profile.sprints.filter((s) => s.status === "Active" || s.status === "In Progress" || s.status === "Planned"),
    sessions: profile.sessions,
    assessments: profile.assessments.slice(0, 5),
    tasks,
    logs,
    plan: profile.plans.find((pl) => pl.status === "Approved" && pl.weekStart === mondayOf(today)) ?? null,
    exams: [...profile.exams].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "")),
    week: {
      tasksDone: weekTasks.filter((t) => t.done).length,
      tasksTotal: weekTasks.length,
      overdue: tasks.filter((t) => t.overdue).length,
      minutes: weekLogs.reduce((a, l) => a + (l.minutes ?? 0), 0),
      questions: weekLogs.reduce((a, l) => a + (l.questions ?? 0), 0),
      logDays: new Set(weekLogs.map((l) => l.date)).size,
    },
    today,
    /** Yalnız öğrenci paneli: onaylı programlarda tamamlanan konu maddeleri (gelişim haritası için). */
    studied: withStudied ? studiedTopics(profile.plans) : [],
  };
}

export const getStudentPortal = createServerFn({ method: "GET" }).handler(async () => {
  const user = await requirePortal("student");
  const summary = await studentSummary(user.studentIds[0], user, true);
  return { userName: user.name, ...summary };
});

export const getParentPortal = createServerFn({ method: "GET" }).handler(async () => {
  const user = await requirePortal("parent");
  const reports = await queryAllReports().catch(() => [] as RawNotionPage[]);
  const children = await Promise.all(
    user.studentIds.map(async (sid) => {
      const s = await studentSummary(sid, user);
      const shared = reports
        .filter((r) => extractSelect(r.properties, "Status") === "Shared" && extractRelationIds(r.properties, "Student").some((id) => sameId(id, sid)))
        .map((r) => ({
          id: r.id,
          title: extractTitle(r.properties, "Report") || "Rapor",
          periodStart: extractDate(r.properties, "Period Start") || "",
          periodEnd: extractDate(r.properties, "Period End") || "",
          url: `/veli/rapor/${r.id}?t=${shareToken(r.id)}`,
        }))
        .sort((a, b) => b.periodEnd.localeCompare(a.periodEnd));
      // Veli görünümü: notlar ve AI önerileri yok; yalnız ilerleme özeti.
      return {
        student: s.student,
        week: s.week,
        goals: s.goals.map((g) => ({ id: g.id, title: g.title, status: g.status, progress: g.progress, date: g.date })),
        upcomingSessions: s.sessions.filter((x) => x.date && x.date.slice(0, 10) >= s.today && x.status === "Scheduled").slice(0, 3),
        recentAssessments: s.assessments.map((a) => ({ id: a.id, title: a.title, date: a.date, detail: a.detail })),
        reports: shared,
      };
    }),
  );
  return { userName: user.name, children };
});

export const setOwnTaskDone = createServerFn({ method: "POST" })
  .validator((d: unknown) => {
    const x = d as { taskId?: unknown; done?: unknown };
    if (typeof x?.taskId !== "string" || typeof x?.done !== "boolean") throw new Error("Geçersiz veri.");
    return { taskId: x.taskId, done: x.done };
  })
  .handler(async ({ data }) => {
    const user = await requirePortal("student");
    const c = createNotionClient();
    if (!c.ok) throw new Error(c.message);
    const page: any = await c.client.pages.retrieve({ page_id: data.taskId }).catch(() => null);
    const tasksDb = getNotionConfig().tasksDatabaseId;
    const ds = tasksDb ? await resolveDataSourceId(tasksDb) : "";
    const parentOk = page?.parent?.data_source_id === ds || (tasksDb && page?.parent?.database_id?.replace(/-/g, "") === tasksDb.replace(/-/g, ""));
    const owner = extractRelationIds(page?.properties ?? {}, "Student");
    if (!page || !parentOk || !owner.some((id) => sameId(id, user.studentIds[0]))) throw new Error("Görev bulunamadı.");
    await c.client.pages.update({ page_id: data.taskId, properties: { Status: { select: { name: data.done ? "Done" : "To Do" } } } as any });
    invalidateNotionCache(tasksDb);
    return { ok: true };
  });

const MOODS = ["Great", "Good", "Okay", "Hard"];

export const addDailyLog = createServerFn({ method: "POST" })
  .validator((d: unknown) => {
    const x = (d ?? {}) as Record<string, unknown>;
    const date = typeof x.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x.date) ? x.date : null;
    if (!date) throw new Error("Tarih gerekli.");
    const n = (v: unknown) => (v === "" || v === null || v === undefined ? null : Number(v));
    const minutes = n(x.minutes);
    const questions = n(x.questions);
    if ((minutes !== null && (Number.isNaN(minutes) || minutes < 0 || minutes > 1440)) || (questions !== null && (Number.isNaN(questions) || questions < 0 || questions > 5000))) {
      throw new Error("Süre veya soru sayısı geçersiz.");
    }
    const mood = typeof x.mood === "string" && MOODS.includes(x.mood) ? x.mood : null;
    const subjects = typeof x.subjects === "string" ? x.subjects.trim().slice(0, 300) : "";
    const note = typeof x.note === "string" ? x.note.trim().slice(0, 1500) : "";
    if (minutes === null && questions === null && !note) throw new Error("En az süre, soru sayısı veya not girin.");
    return { date, minutes, questions, mood, subjects, note };
  })
  .handler(async ({ data }) => {
    const user = await requirePortal("student");
    const c = createNotionClient();
    if (!c.ok) throw new Error(c.message);
    const ds = await resolveDataSourceId(DAILY_LOGS_DB);
    const rt = (t: string) => ({ rich_text: t ? [{ type: "text", text: { content: t } }] : [] });
    await c.client.pages.create({
      parent: { type: "data_source_id", data_source_id: ds },
      properties: {
        Log: { title: [{ type: "text", text: { content: `${user.name} – ${data.date}` } }] },
        Student: { relation: [{ id: user.studentIds[0] }] },
        Date: { date: { start: data.date } },
        "Study Minutes": { number: data.minutes },
        "Questions Solved": { number: data.questions },
        Subjects: rt(data.subjects),
        Mood: { select: data.mood ? { name: data.mood } : null },
        Note: rt(data.note),
        "Entered By": { select: { name: "Student" } },
      },
    } as any);
    invalidateNotionCache(DAILY_LOGS_DB);
    return { ok: true };
  });

