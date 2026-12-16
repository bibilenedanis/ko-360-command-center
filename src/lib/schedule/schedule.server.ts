import { createServerFn } from "@tanstack/react-start";
import { fetchStudents, fetchSessions, fetchTasks, type RawNotionPage } from "@/lib/notion/queries.server";
import { extractTitle, extractSelect, extractDate, extractNumber, extractRelationIds } from "@/lib/notion/transformers";
import { requireStaff } from "@/lib/actions/access.server";
import { filterStudentsForUser } from "@/lib/auth/scope";

export type ScheduleSession = {
  id: string;
  title: string;
  studentId: string;
  studentName: string;
  date: string;
  status: string | null;
  type: string | null;
  delivery: string | null;
  duration: number | null;
};

export type ScheduleTask = {
  id: string;
  title: string;
  studentId: string;
  studentName: string;
  dueDate: string;
  status: string | null;
  priority: string | null;
};

function istDay(iso: string): string {
  if (iso.length === 10) return iso;
  return new Date(iso).toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });
}

export const getSchedule = createServerFn({ method: "GET" })
  .validator((d: unknown) => {
    const input = d as { from?: string; to?: string };
    const from = input.from;
    const to = input.to;
    if (!from || !to) throw new Error("Geçersiz tarih aralığı.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
      throw new Error("Geçersiz tarih aralığı.");
    }
    if (to < from) throw new Error("Geçersiz tarih aralığı.");
    const fromDate = new Date(from + "T00:00:00Z");
    const toDate = new Date(to + "T00:00:00Z");
    const diffDays = Math.floor((toDate.getTime() - fromDate.getTime()) / 86400000) + 1;
    if (diffDays > 62) throw new Error("Geçersiz tarih aralığı.");
    return { from, to };
  })
  .handler(async ({ data }) => {
    const user = await requireStaff();

    const studentsRes = await fetchStudents();
    if (!studentsRes.ok) throw new Error("Öğrenciler yüklenemedi.");
    const studentPages = studentsRes.data;
    const allowedPages = filterStudentsForUser(studentPages, user);
    const allowedIds = new Set(allowedPages.map((p) => p.id));

    const nameMap = new Map<string, string>();
    for (const p of allowedPages) {
      const name = extractTitle(p.properties, "Student");
      if (name) nameMap.set(p.id, name);
    }

    const studentsList = Array.from(nameMap.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name, "tr"));

    const sessionsRes = await fetchSessions();
    if (!sessionsRes.ok) throw new Error("Görüşmeler yüklenemedi.");

    const sessions: ScheduleSession[] = [];
    for (const page of sessionsRes.data) {
      const studentRelations = extractRelationIds(page.properties, "Student");
      const studentId = studentRelations[0];
      if (!studentId || !allowedIds.has(studentId)) continue;

      const dateProp = extractDate(page.properties, "Session Date");
      if (!dateProp) continue;
      const day = istDay(dateProp);
      if (day < data.from || day > data.to) continue;

      sessions.push({
        id: page.id,
        title: extractTitle(page.properties, "Session") || "Başlıksız",
        studentId,
        studentName: nameMap.get(studentId) || "Bilinmeyen",
        date: dateProp,
        status: extractSelect(page.properties, "Status"),
        type: extractSelect(page.properties, "Session Type"),
        delivery: extractSelect(page.properties, "Delivery Method"),
        duration: extractNumber(page.properties, "Duration Minutes"),
      });
    }
    sessions.sort((a, b) => a.date.localeCompare(b.date));

    const tasksRes = await fetchTasks();
    if (!tasksRes.ok) throw new Error("Görevler yüklenemedi.");

    const tasks: ScheduleTask[] = [];
    const overdueTasks: ScheduleTask[] = [];
    for (const page of tasksRes.data) {
      const studentRelations = extractRelationIds(page.properties, "Student");
      const studentId = studentRelations[0];
      if (!studentId || !allowedIds.has(studentId)) continue;

      const dueProp = extractDate(page.properties, "Due Date");
      if (!dueProp) continue;
      const dueDay = istDay(dueProp);
      const status = extractSelect(page.properties, "Status");

      const task: ScheduleTask = {
        id: page.id,
        title: extractTitle(page.properties, "Task") || "Başlıksız",
        studentId,
        studentName: nameMap.get(studentId) || "Bilinmeyen",
        dueDate: dueProp,
        status,
        priority: extractSelect(page.properties, "Priority"),
      };

      if (dueDay >= data.from && dueDay <= data.to) {
        tasks.push(task);
      } else if (dueDay < data.from && status !== "Done" && status !== "Cancelled") {
        overdueTasks.push(task);
      }
    }
    tasks.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    overdueTasks.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    const overdueCapped = overdueTasks.slice(0, 50);

    return {
      sessions,
      tasks,
      overdueTasks: overdueCapped,
      students: studentsList,
    };
  });
