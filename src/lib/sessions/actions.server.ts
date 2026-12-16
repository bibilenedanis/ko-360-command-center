import { createServerFn } from "@tanstack/react-start";
import { getCurrentUser } from "@/lib/auth/session.server";
import {
  fetchSessions,
  fetchStudents,
  fetchDatabaseSchema,
  resolveDataSourceId,
  invalidateNotionCache,
} from "@/lib/notion/queries.server";
import { extractRelationIds } from "@/lib/notion/transformers";
import { getCoachEmail } from "@/lib/auth/scope";
import { getNotionConfig } from "@/lib/notion/config.server";
import { createNotionClient } from "@/lib/notion/client.server";

export const createTaskFromSession = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    if (typeof data !== "object" || data === null) {
      throw new Error("Geçersiz veri.");
    }
    const { sessionId, title, dueDate } = data as Record<string, unknown>;
    if (typeof sessionId !== "string" || sessionId.trim() === "") {
      throw new Error("Görüşme kimliği gereklidir.");
    }
    if (typeof title !== "string") {
      throw new Error("Görev başlığı gereklidir.");
    }
    const trimmedTitle = title.trim();
    if (trimmedTitle.length < 2 || trimmedTitle.length > 200) {
      throw new Error("Görev başlığı 2–200 karakter olmalı.");
    }
    let validatedDueDate: string | undefined;
    if (dueDate !== undefined && dueDate !== null && dueDate !== "") {
      if (typeof dueDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
        throw new Error("Geçersiz tarih formatı. YYYY-AA-GG bekleniyor.");
      }
      validatedDueDate = dueDate;
    }
    return { sessionId: sessionId.trim(), title: trimmedTitle, dueDate: validatedDueDate };
  })
  .handler(async ({ data }) => {
    const user = await getCurrentUser();
    if (!user.signedIn || (user.role !== "admin" && user.role !== "coach")) {
      throw new Error("Bu işlem için yetkiniz yok.");
    }

    const sessionsRes = await fetchSessions();
    if (!sessionsRes.ok) {
      throw new Error(sessionsRes.message ?? "Görüşmeler yüklenemedi.");
    }
    const sessionPage = sessionsRes.data.find((p) => p.id === data.sessionId);
    if (!sessionPage) {
      throw new Error("Görüşme bulunamadı.");
    }

    const studentIds = extractRelationIds(sessionPage.properties, "Student");
    const studentId = studentIds[0];
    if (!studentId) {
      throw new Error("Görüşmeye bağlı öğrenci yok.");
    }

    if (user.role === "coach") {
      const studentsRes = await fetchStudents();
      if (!studentsRes.ok) {
        throw new Error(studentsRes.message ?? "Öğrenciler yüklenemedi.");
      }
      const studentPage = studentsRes.data.find((p) => p.id === studentId);
      if (!studentPage) {
        throw new Error("Öğrenci bulunamadı.");
      }
      const coachEmail = getCoachEmail(studentPage);
      if (coachEmail !== user.email.toLowerCase()) {
        throw new Error("Bu işlem için yetkiniz yok.");
      }
    }

    const config = getNotionConfig();
    const tasksDbId = config.tasksDatabaseId;
    if (!tasksDbId) {
      throw new Error("Görevler veritabanı yapılandırılmamış.");
    }

    const schemaRes = await fetchDatabaseSchema(tasksDbId);
    if (!schemaRes.ok) {
      throw new Error(schemaRes.message ?? "Görev veritabanı şeması alınamadı.");
    }
    const schema = schemaRes.data as { properties: Record<string, any> };
    const properties: Record<string, any> = schema.properties ?? {};

    const notionProperties: Record<string, any> = {};

    // Task (title)
    notionProperties["Task"] = {
      title: [{ text: { content: data.title } }],
    };

    // Student (relation)
    if (properties["Student"]?.type === "relation") {
      notionProperties["Student"] = { relation: [{ id: studentId }] };
    }

    // Due Date (date)
    if (data.dueDate && properties["Due Date"]?.type === "date") {
      notionProperties["Due Date"] = { date: { start: data.dueDate } };
    }

    // Status (status or select)
    const statusProp = properties["Status"];
    if (statusProp && (statusProp.type === "status" || statusProp.type === "select")) {
      const options = statusProp.status?.options ?? statusProp.select?.options ?? [];
      if (options.length > 0) {
        const preferred = ["not started", "to do", "todo", "open", "yapılacak", "başlanmadı"];
        let chosen = options.find((o: any) => preferred.includes(o.name.toLowerCase()));
        if (!chosen) chosen = options[0];
        if (statusProp.type === "status") {
          notionProperties["Status"] = { status: { name: chosen.name } };
        } else {
          notionProperties["Status"] = { select: { name: chosen.name } };
        }
      }
    }

    // Session link relation (first relation not Student with name including session or görüşme)
    const sessionRelationKey = Object.keys(properties).find((key) => {
      const prop = properties[key];
      if (prop.type !== "relation") return false;
      if (key === "Student") return false;
      const lower = key.toLowerCase();
      return lower.includes("session") || lower.includes("görüşme");
    });
    if (sessionRelationKey) {
      notionProperties[sessionRelationKey] = { relation: [{ id: data.sessionId }] };
    }

    // Task Type (select)
    const taskTypeProp = properties["Task Type"];
    if (taskTypeProp?.type === "select") {
      const options = taskTypeProp.select?.options ?? [];
      const sessionOption = options.find((o: any) =>
        o.name.toLowerCase().includes("session") ||
        o.name.toLowerCase().includes("görüşme") ||
        o.name.toLowerCase().includes("action")
      ) ?? options.find((o: any) => o.name === "Follow-up");
      if (sessionOption) {
        notionProperties["Task Type"] = { select: { name: sessionOption.name } };
      }
    }

    const clientRes = createNotionClient();
    if (!clientRes.ok) {
      throw new Error(clientRes.message ?? "Notion istemcisi oluşturulamadı.");
    }

    try {
      const dataSourceId = await resolveDataSourceId(tasksDbId);
      const page = await clientRes.client.pages.create({
        parent: { type: "data_source_id", data_source_id: dataSourceId },
        properties: notionProperties,
      } as any);

      invalidateNotionCache(getNotionConfig().tasksDatabaseId, getNotionConfig().studentsDatabaseId);
      return { id: page.id, title: data.title };
    } catch (error) {
      console.error("[notion] createTaskFromSession failed:", error);
      throw new Error("Görev Notion'a yazılamadı.");
    }
  });