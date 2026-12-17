import { createServerFn } from "@tanstack/react-start";
import { clerkClient } from "@clerk/tanstack-react-start/server";
import { getCurrentUser } from "@/lib/auth/session.server";
import { createNotionClient, isNotionClientError, APIResponseError } from "@/lib/notion/client.server";
import { fetchDatabaseSchema, invalidateNotionCache, resolveDataSourceId } from "@/lib/notion/queries.server";
import { getNotionConfig } from "@/lib/notion/config.server";

export interface StudentFormOptions {
  educationLevels: string[];
  examTracks: string[];
  grades: string[];
  statuses: string[];
  gradeIsNumber: boolean;
  coaches: { email: string; name: string }[];
  role: "admin" | "coach";
}

function getSelectOptions(prop: { select?: { options: { name: string }[] }; status?: { options: { name: string }[] }; multi_select?: { options: { name: string }[] } }): string[] {
  if (prop.select?.options) return prop.select.options.map((o) => o.name);
  if (prop.status?.options) return prop.status.options.map((o) => o.name);
  if (prop.multi_select?.options) return prop.multi_select.options.map((o) => o.name);
  return [];
}

function buildPropertyValue(
  type: string,
  value: unknown,
): Record<string, unknown> | undefined {
  if (value === undefined || value === null || value === "") return undefined;

  switch (type) {
    case "title":
      return { title: [{ text: { content: String(value) } }] };
    case "rich_text":
      return { rich_text: [{ text: { content: String(value) } }] };
    case "select":
      return { select: { name: String(value) } };
    case "status":
      return { status: { name: String(value) } };
    case "multi_select":
      return { multi_select: [{ name: String(value) }] };
    case "number": {
      const num = Number(value);
      if (Number.isNaN(num)) return undefined;
      return { number: num };
    }
    case "date":
      return { date: { start: String(value) } };
    case "email":
      return { email: String(value) };
    case "phone_number":
      return { phone_number: String(value) };
    case "url":
      return { url: String(value) };
    default:
      return undefined;
  }
}

async function getStudentsSchemaInternal() {
  const config = getNotionConfig();
  const schemaResult = await fetchDatabaseSchema(config.studentsDatabaseId!);
  if (!schemaResult.ok) throw new Error(schemaResult.message);
  return schemaResult.data;
}

export const getStudentFormOptions = createServerFn({ method: "GET" }).handler(async (): Promise<StudentFormOptions> => {
  const user = await getCurrentUser();

  if (!user.signedIn || (user.role !== "admin" && user.role !== "coach")) {
    throw new Error("Bu işlem için yetkiniz yok.");
  }

  const schema = await getStudentsSchemaInternal();
  const props = schema.properties;

  const educationLevels = getSelectOptions((props as Record<string, any>)["Education Level"] ?? {});
  const examTracks = getSelectOptions((props as Record<string, any>)["Exam Track"] ?? {});
  const grades = getSelectOptions((props as Record<string, any>)["Grade"] ?? {});
  const statuses = getSelectOptions((props as Record<string, any>)["Status"] ?? {});

  const gradeProp = props["Grade"];
  const gradeIsNumber = gradeProp?.type === "number";

  let coaches: { email: string; name: string }[] = [];
  if (user.role === "admin") {
    const usersResult = await clerkClient().users.getUserList({ limit: 200 });
    coaches = usersResult.data
      .filter((u) => u.publicMetadata.role === "coach")
      .map((u) => ({
        email: u.primaryEmailAddress?.emailAddress ?? "",
        name: `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim() || (u.primaryEmailAddress?.emailAddress ?? "İsimsiz"),
      }))
      .filter((c) => c.email.length > 0);
  }

  return {
    educationLevels,
    examTracks,
    grades,
    statuses,
    gradeIsNumber,
    coaches,
    role: user.role,
  };
});

type CreateStudentInput = {
  name: string;
  studentId?: string;
  email?: string;
  educationLevel?: string;
  examTrack?: string;
  grade?: string;
  startDate?: string;
  status?: string;
  coachEmail?: string | null;
  parent?: { name: string; email?: string; phone?: string } | null;
};

export const createStudent = createServerFn({ method: "POST" })
  .validator((data: unknown): CreateStudentInput => {
    if (!data || typeof data !== "object") throw new Error("Geçersiz veri.");

    const d = data as Record<string, unknown>;

    const name = typeof d.name === "string" ? d.name.trim() : "";
    if (name.length < 2) throw new Error("Ad soyad en az 2 karakter olmalıdır.");

    const studentId = typeof d.studentId === "string" ? d.studentId.trim() : undefined;
    const email = typeof d.email === "string" && d.email.trim() ? d.email.trim().toLowerCase() : undefined;
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Öğrenci e-postası geçersiz.");
    const educationLevel = typeof d.educationLevel === "string" ? d.educationLevel.trim() : undefined;
    const examTrack = typeof d.examTrack === "string" ? d.examTrack.trim() : undefined;
    const grade = typeof d.grade === "string" ? d.grade.trim() : undefined;
    const startDate = typeof d.startDate === "string" ? d.startDate.trim() : undefined;
    const status = typeof d.status === "string" ? d.status.trim() : undefined;

    let coachEmail: string | null | undefined = undefined;
    if (d.coachEmail === null) coachEmail = null;
    else if (typeof d.coachEmail === "string") coachEmail = d.coachEmail.trim() || null;

    let parent: CreateStudentInput["parent"] = null;
    if (d.parent && typeof d.parent === "object") {
      const p = d.parent as Record<string, unknown>;
      const pName = typeof p.name === "string" ? p.name.trim() : "";
      if (pName.length > 0) {
        parent = {
          name: pName,
          email: typeof p.email === "string" ? p.email.trim() : undefined,
          phone: typeof p.phone === "string" ? p.phone.trim() : undefined,
        };
      }
    }

    return {
      name,
      studentId,
      email,
      educationLevel,
      examTrack,
      grade,
      startDate,
      status,
      coachEmail,
      parent,
    };
  })
  .handler(async ({ data }): Promise<{ id: string; warning: string | null }> => {
    const user = await getCurrentUser();

    if (!user.signedIn || (user.role !== "admin" && user.role !== "coach")) {
      throw new Error("Bu işlem için yetkiniz yok.");
    }

    const config = getNotionConfig();
    const studentsDbId = config.studentsDatabaseId;
    if (!studentsDbId) throw new Error("Öğrenciler veritabanı yapılandırılmamış.");

    const schema = await getStudentsSchemaInternal();
    const props = schema.properties;

    const clientResult = createNotionClient();
    if (!clientResult.ok) throw new Error(clientResult.message);
    const client = clientResult.client;

    const studentsDataSourceId = await resolveDataSourceId(studentsDbId);

    let finalCoachEmail: string | null = null;
    if (user.role === "coach") {
      finalCoachEmail = user.email.toLowerCase();
    } else {
      if (data.coachEmail !== undefined) {
        if (data.coachEmail === null) {
          finalCoachEmail = null;
        } else {
          const coachEmails = new Set(
            (await clerkClient().users.getUserList({ limit: 200 }))
              .data.filter((u) => u.publicMetadata.role === "coach")
              .map((u) => (u.primaryEmailAddress?.emailAddress ?? "").toLowerCase())
              .filter((e) => e.length > 0)
          );
          if (!coachEmails.has(data.coachEmail.toLowerCase())) {
            throw new Error("Seçilen koç sistemde kayıtlı değil.");
          }
          finalCoachEmail = data.coachEmail.toLowerCase();
        }
      }
    }

    const properties: Record<string, unknown> = {};

    const addProp = (notionPropName: string, value: unknown) => {
      const propDef = props[notionPropName];
      if (!propDef || !("type" in propDef)) return;
      const built = buildPropertyValue(propDef.type, value);
      if (built) properties[notionPropName] = built;
    };

    addProp("Student", data.name);
    if (data.studentId) addProp("Student ID", data.studentId);
    if (data.email) addProp("Email", data.email);
    if (data.educationLevel) addProp("Education Level", data.educationLevel);
    if (data.examTrack) addProp("Exam Track", data.examTrack);
    if (data.grade) addProp("Grade", data.grade);
    if (data.startDate) addProp("Start Date", data.startDate);
    if (data.status) addProp("Status", data.status);
    if (finalCoachEmail) addProp("Koç E-posta", finalCoachEmail);

    let studentPageId: string;

    try {
      const studentPage = await client.pages.create({
        parent: { type: "data_source_id", data_source_id: studentsDataSourceId },
        properties: properties as any,
      });
      studentPageId = studentPage.id;
    } catch (error) {
      if (isNotionClientError(error) && error instanceof APIResponseError) {
        throw new Error(`Öğrenci Notion'a kaydedilemedi: ${error.code}`);
      }
      throw new Error("Öğrenci Notion'a kaydedilemedi: bilinmeyen hata");
    }

    let warning: string | null = null;
    if (data.parent) {
      const parentsRelationProp = props["Parents"];
      let parentsDataSourceId: string | undefined;

      if (parentsRelationProp && "relation" in parentsRelationProp) {
        const rel = parentsRelationProp.relation as { data_source_id?: string; database_id?: string } | undefined;
        if (rel?.data_source_id) parentsDataSourceId = rel.data_source_id;
        else if (rel?.database_id) parentsDataSourceId = await resolveDataSourceId(rel.database_id);
      }

      if (parentsDataSourceId) {
        const parentsSchemaResult = await client.dataSources.retrieve({ data_source_id: parentsDataSourceId });
        const parentsProps = parentsSchemaResult.properties;

        const parentProperties: Record<string, unknown> = {};

        const addParentProp = (propName: string, value: unknown) => {
          const propDef = parentsProps[propName];
          if (!propDef || !("type" in propDef)) return;
          const built = buildPropertyValue(propDef.type, value);
          if (built) parentProperties[propName] = built;
        };

        const titlePropName = Object.entries(parentsProps).find(([, v]) => "type" in v && v.type === "title")?.[0];
        if (titlePropName) addParentProp(titlePropName, data.parent.name);

        const emailPropName = Object.entries(parentsProps).find(([, v]) => "type" in v && v.type === "email")?.[0];
        if (emailPropName && data.parent.email) addParentProp(emailPropName, data.parent.email);

        const phonePropName = Object.entries(parentsProps).find(([, v]) => "type" in v && v.type === "phone_number")?.[0];
        if (phonePropName && data.parent.phone) addParentProp(phonePropName, data.parent.phone);

        let parentPageId: string;
        try {
          const parentPage = await client.pages.create({
            parent: { type: "data_source_id", data_source_id: parentsDataSourceId },
            properties: parentProperties as any,
          });
          parentPageId = parentPage.id;
        } catch (error) {
          if (isNotionClientError(error) && error instanceof APIResponseError) {
            throw new Error(`Veli Notion'a kaydedilemedi: ${error.code}`);
          }
          throw new Error("Veli Notion'a kaydedilemedi: bilinmeyen hata");
        }

        try {
          await client.pages.update({
            page_id: studentPageId,
            properties: {
              Parents: { relation: [{ id: parentPageId }] },
            },
          });
        } catch (error) {
          console.error("[notion] veli bağlantısı kurulamadı:", error);
          warning = "Öğrenci ve veli kaydedildi ama birbirine bağlanamadı. Öğrenci kaydında veliyi kontrol edin.";
        }
      }
    }

    invalidateNotionCache();
    return { id: studentPageId, warning };
  });

export type { CreateStudentInput };
