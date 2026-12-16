import { createServerFn } from "@tanstack/react-start";
import { createNotionClient } from "@/lib/notion/client.server";
import { resolveDataSourceId, invalidateNotionCache } from "@/lib/notion/queries.server";
import { getNotionConfig } from "@/lib/notion/config.server";
import { assertStudentAccess, assertPageAccess, titleProp, textProp, selectProp, dateProp, numberProp, relationProp } from "./access.server";
import { GOAL_TYPES, GOAL_STATUSES, PRIORITIES, SPRINT_STATUSES, TASK_STATUSES, TASK_TYPES, ASSESSMENT_TYPES, SESSION_TYPES, SESSION_STATUSES, DELIVERY_METHODS, values } from "@/lib/ui/options";

function asObj(data: unknown): Record<string, unknown> {
  if (data && typeof data === "object" && !Array.isArray(data)) return data as Record<string, unknown>;
  throw new Error("Geçersiz veri.");
}

function str(d: Record<string, unknown>, key: string, { required = false, max = 200 } = {}): string | undefined {
  const v = d[key];
  if (v === undefined || v === null || v === "") {
    if (required) throw new Error("Eksik alan: " + key);
    return undefined;
  }
  const s = String(v).trim();
  if (required && !s) throw new Error("Eksik alan: " + key);
  if (s.length > max) throw new Error(`${key} en fazla ${max} karakter olabilir.`);
  return s;
}

function optEnum(d: Record<string, unknown>, key: string, allowed: string[]): string | undefined {
  const v = d[key];
  if (v === undefined || v === null || v === "") return undefined;
  const s = String(v).trim();
  if (!allowed.includes(s)) throw new Error("Geçersiz değer: " + key);
  return s;
}

function optDate(d: Record<string, unknown>, key: string): string | undefined {
  const v = d[key];
  if (v === undefined || v === null || v === "") return undefined;
  const s = String(v).trim();
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/;
  const dateTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?([Zz]|[+-]\d{2}:?\d{2})?$/;
  if (!dateOnly.test(s) && !dateTime.test(s)) throw new Error("Geçersiz tarih: " + key);
  return s;
}

function optNum(d: Record<string, unknown>, key: string): number | undefined {
  const v = d[key];
  if (v === undefined || v === null || v === "") return undefined;
  const n = typeof v === "number" ? v : Number(String(v).trim());
  if (Number.isNaN(n)) throw new Error("Geçersiz sayı: " + key);
  return n;
}

async function createPage(databaseId: string | undefined, properties: Record<string, unknown>): Promise<{ id: string }> {
  if (!databaseId) throw new Error("Veritabanı yapılandırılmamış.");
  const clientRes = createNotionClient();
  if (!clientRes.ok) throw new Error(clientRes.message);
  const dsId = await resolveDataSourceId(databaseId);
  try {
    const page = await clientRes.client.pages.create({ parent: { type: "data_source_id", data_source_id: dsId }, properties } as any);
    invalidateNotionCache(databaseId, getNotionConfig().studentsDatabaseId);
    return { id: page.id };
  } catch (e) {
    console.error("[notion] create failed:", e);
    throw new Error("Kayıt Notion'a yazılamadı.");
  }
}

async function updatePage(pageId: string, properties: Record<string, unknown>, databaseId?: string): Promise<void> {
  const clientRes = createNotionClient();
  if (!clientRes.ok) throw new Error(clientRes.message);
  try {
    await clientRes.client.pages.update({ page_id: pageId, properties } as any);
    invalidateNotionCache(databaseId, getNotionConfig().studentsDatabaseId);
  } catch (e) {
    console.error("[notion] update failed:", e);
    throw new Error("Kayıt güncellenemedi.");
  }
}

export const createGoal = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    const d = asObj(data);
    return {
      studentId: str(d, "studentId", { required: true })!,
      title: str(d, "title", { required: true, max: 200 })!,
      goalType: optEnum(d, "goalType", values(GOAL_TYPES)),
      priority: optEnum(d, "priority", values(PRIORITIES)),
      startDate: optDate(d, "startDate"),
      targetDate: optDate(d, "targetDate"),
      targetValue: optNum(d, "targetValue"),
      unit: str(d, "unit", { max: 100 }),
      notes: str(d, "notes", { max: 2000 }),
    };
  })
  .handler(async ({ data }) => {
    const cfg = getNotionConfig();
    await assertStudentAccess(data.studentId);
    const properties: Record<string, unknown> = {
      Goal: titleProp(data.title),
      Student: relationProp([data.studentId]),
      Status: selectProp("Not Started"),
    };
    if (data.goalType) properties["Goal Type"] = selectProp(data.goalType);
    if (data.priority) properties.Priority = selectProp(data.priority);
    if (data.startDate) properties["Start Date"] = dateProp(data.startDate);
    if (data.targetDate) properties["Target Date"] = dateProp(data.targetDate);
    if (data.targetValue !== undefined) properties["Target Value"] = numberProp(data.targetValue);
    if (data.unit) properties.Unit = textProp(data.unit);
    if (data.notes) properties.Notes = textProp(data.notes);
    return createPage(cfg.goalsDatabaseId, properties);
  });

export const updateGoalStatus = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    const d = asObj(data);
    return {
      goalId: str(d, "goalId", { required: true })!,
      status: (() => { const v = optEnum(d, "status", values(GOAL_STATUSES)); if (!v) throw new Error("Eksik alan: status"); return v; })(),
    };
  })
  .handler(async ({ data }) => {
    const cfg = getNotionConfig();
    await assertPageAccess(data.goalId, cfg.goalsDatabaseId);
    await updatePage(data.goalId, { Status: selectProp(data.status) }, cfg.goalsDatabaseId);
    return { ok: true };
  });

export const createSprint = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    const d = asObj(data);
    return {
      studentId: str(d, "studentId", { required: true })!,
      title: str(d, "title", { required: true, max: 200 })!,
      startDate: optDate(d, "startDate"),
      endDate: optDate(d, "endDate"),
      focus: str(d, "focus", { max: 2000 }),
      goalId: str(d, "goalId"),
      status: optEnum(d, "status", values(SPRINT_STATUSES)) || "Planned",
    };
  })
  .handler(async ({ data }) => {
    const cfg = getNotionConfig();
    await assertStudentAccess(data.studentId);
    if (data.goalId) {
      const { studentId: goalStudentId } = await assertPageAccess(data.goalId, cfg.goalsDatabaseId);
      if (goalStudentId !== data.studentId) throw new Error("Hedef bu öğrenciye ait değil.");
    }
    const properties: Record<string, unknown> = {
      Sprint: titleProp(data.title),
      Student: relationProp([data.studentId]),
      Status: selectProp(data.status),
    };
    if (data.startDate) properties["Start Date"] = dateProp(data.startDate);
    if (data.endDate) properties["End Date"] = dateProp(data.endDate);
    if (data.focus) properties.Focus = textProp(data.focus);
    if (data.goalId) properties.Goals = relationProp([data.goalId]);
    return createPage(cfg.sprintsDatabaseId, properties);
  });

export const updateSprintStatus = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    const d = asObj(data);
    return {
      sprintId: str(d, "sprintId", { required: true })!,
      status: (() => { const v = optEnum(d, "status", values(SPRINT_STATUSES)); if (!v) throw new Error("Eksik alan: status"); return v; })(),
    };
  })
  .handler(async ({ data }) => {
    const cfg = getNotionConfig();
    await assertPageAccess(data.sprintId, cfg.sprintsDatabaseId);
    await updatePage(data.sprintId, { Status: selectProp(data.status) }, cfg.sprintsDatabaseId);
    return { ok: true };
  });

export const createTask = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    const d = asObj(data);
    return {
      studentId: str(d, "studentId", { required: true })!,
      title: str(d, "title", { required: true, max: 200 })!,
      dueDate: optDate(d, "dueDate"),
      priority: optEnum(d, "priority", values(PRIORITIES)),
      taskType: optEnum(d, "taskType", values(TASK_TYPES)),
      sprintId: str(d, "sprintId"),
      goalId: str(d, "goalId"),
    };
  })
  .handler(async ({ data }) => {
    const cfg = getNotionConfig();
    await assertStudentAccess(data.studentId);
    if (data.sprintId) {
      const { studentId: sprintStudentId } = await assertPageAccess(data.sprintId, cfg.sprintsDatabaseId);
      if (sprintStudentId !== data.studentId) throw new Error("Sprint bu öğrenciye ait değil.");
    }
    if (data.goalId) {
      const { studentId: goalStudentId } = await assertPageAccess(data.goalId, cfg.goalsDatabaseId);
      if (goalStudentId !== data.studentId) throw new Error("Hedef bu öğrenciye ait değil.");
    }
    const properties: Record<string, unknown> = {
      Task: titleProp(data.title),
      Student: relationProp([data.studentId]),
      Status: selectProp("To Do"),
    };
    if (data.dueDate) properties["Due Date"] = dateProp(data.dueDate);
    if (data.priority) properties.Priority = selectProp(data.priority);
    if (data.taskType) properties["Task Type"] = selectProp(data.taskType);
    if (data.sprintId) properties.Sprint = relationProp([data.sprintId]);
    if (data.goalId) properties.Goal = relationProp([data.goalId]);
    return createPage(cfg.tasksDatabaseId, properties);
  });

export const updateTaskStatus = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    const d = asObj(data);
    return {
      taskId: str(d, "taskId", { required: true })!,
      status: (() => { const v = optEnum(d, "status", values(TASK_STATUSES)); if (!v) throw new Error("Eksik alan: status"); return v; })(),
    };
  })
  .handler(async ({ data }) => {
    const cfg = getNotionConfig();
    await assertPageAccess(data.taskId, cfg.tasksDatabaseId);
    await updatePage(data.taskId, { Status: selectProp(data.status) }, cfg.tasksDatabaseId);
    return { ok: true };
  });

export const createAssessment = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    const d = asObj(data);
    return {
      studentId: str(d, "studentId", { required: true })!,
      title: str(d, "title", { required: true, max: 200 })!,
      assessmentType: optEnum(d, "assessmentType", values(ASSESSMENT_TYPES)),
      date: optDate(d, "date"),
      score: optNum(d, "score"),
      maxScore: optNum(d, "maxScore"),
      result: str(d, "result", { max: 500 }),
      notes: str(d, "notes", { max: 2000 }),
    };
  })
  .handler(async ({ data }) => {
    const cfg = getNotionConfig();
    await assertStudentAccess(data.studentId);
    if (data.score !== undefined && data.maxScore !== undefined && data.score > data.maxScore) {
      throw new Error("Puan en yüksek puandan büyük olamaz.");
    }
    const properties: Record<string, unknown> = {
      Assessment: titleProp(data.title),
      Student: relationProp([data.studentId]),
    };
    if (data.assessmentType) properties["Assessment Type"] = selectProp(data.assessmentType);
    if (data.date) properties["Assessment Date"] = dateProp(data.date);
    if (data.score !== undefined) properties.Score = numberProp(data.score);
    if (data.maxScore !== undefined) properties["Maximum Score"] = numberProp(data.maxScore);
    if (data.result) properties.Result = textProp(data.result);
    if (data.notes) properties.Notes = textProp(data.notes);
    return createPage(cfg.assessmentsDatabaseId, properties);
  });

export const reviewAIRecommendation = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    const d = asObj(data);
    return {
      recommendationId: str(d, "recommendationId", { required: true })!,
      decision: (() => { const v = optEnum(d, "decision", ["Accepted", "Rejected"]); if (!v) throw new Error("Eksik alan: decision"); return v as "Accepted" | "Rejected"; })(),
      createTask: Boolean(d.createTask),
      taskTitle: str(d, "taskTitle", { max: 200 }),
      dueDate: optDate(d, "dueDate"),
    };
  })
  .handler(async ({ data }) => {
    const cfg = getNotionConfig();
    const { studentId, page } = await assertPageAccess(data.recommendationId, cfg.aiRecommendationsDatabaseId);
    const today = new Date().toISOString().slice(0, 10);
    await updatePage(data.recommendationId, {
      "Review Status": selectProp(data.decision),
      "Reviewed At": dateProp(today),
    }, cfg.aiRecommendationsDatabaseId);
    if (data.decision === "Accepted" && data.createTask && cfg.tasksDatabaseId) {
      let title = data.taskTitle;
      if (!title) {
        const recProp = page.properties?.Recommendation;
        if (recProp && recProp.type === "title" && Array.isArray(recProp.title)) {
          title = recProp.title.map((t: any) => t.plain_text).join("");
        }
      }
      if (!title) title = "AI Önerisinden Görev";
      const taskRes = await createPage(cfg.tasksDatabaseId, {
        Task: titleProp(title),
        Student: relationProp([studentId]),
        Status: selectProp("To Do"),
        "Task Type": selectProp("Follow-up"),
        "Source AI Recommendations": relationProp([data.recommendationId]),
        ...(data.dueDate ? { "Due Date": dateProp(data.dueDate) } : {}),
      });
      return { ok: true, taskId: taskRes.id };
    }
    return { ok: true };
  });

export const createSession = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    const d = asObj(data);
    const date = optDate(d, "date");
    if (!date) throw new Error("Eksik alan: date");
    return {
      studentId: str(d, "studentId", { required: true })!,
      date,
      sessionType: optEnum(d, "sessionType", values(SESSION_TYPES)),
      deliveryMethod: optEnum(d, "deliveryMethod", values(DELIVERY_METHODS)),
      durationMinutes: optNum(d, "durationMinutes"),
      title: str(d, "title", { max: 200 }),
    };
  })
  .handler(async ({ data }) => {
    const cfg = getNotionConfig();
    await assertStudentAccess(data.studentId);
    const datePart = data.date.slice(0, 10);
    const title = data.title || `Görüşme – ${datePart}`;
    const properties: Record<string, unknown> = {
      Session: titleProp(title),
      Student: relationProp([data.studentId]),
      "Session Date": dateProp(data.date),
      Status: selectProp("Scheduled"),
    };
    if (data.sessionType) properties["Session Type"] = selectProp(data.sessionType);
    if (data.deliveryMethod) properties["Delivery Method"] = selectProp(data.deliveryMethod);
    if (data.durationMinutes !== undefined) properties["Duration Minutes"] = numberProp(data.durationMinutes);
    return createPage(cfg.sessionsDatabaseId, properties);
  });

export const updateSessionStatus = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    const d = asObj(data);
    return {
      sessionId: str(d, "sessionId", { required: true })!,
      status: (() => { const v = optEnum(d, "status", values(SESSION_STATUSES)); if (!v) throw new Error("Eksik alan: status"); return v; })(),
      date: optDate(d, "date"),
    };
  })
  .handler(async ({ data }) => {
    const cfg = getNotionConfig();
    await assertPageAccess(data.sessionId, cfg.sessionsDatabaseId);
    const properties: Record<string, unknown> = { Status: selectProp(data.status) };
    if (data.date) properties["Session Date"] = dateProp(data.date);
    await updatePage(data.sessionId, properties, cfg.sessionsDatabaseId);
    return { ok: true };
  });