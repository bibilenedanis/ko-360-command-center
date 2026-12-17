import { pageToExam } from "@/lib/exams/exams.server";
import { loadPlans } from "@/lib/plans/plans.server";
import { addDays, completion } from "@/lib/plans/plan";
import { analyzeExams, examSummaryText, type ExamRecord } from "@/lib/exams/analysis";
import { createServerFn } from "@tanstack/react-start";
import { createHmac, timingSafeEqual } from "node:crypto";
import { createNotionClient } from "@/lib/notion/client.server";
import { fetchStudents, fetchSessions, fetchTasks, fetchGoals, fetchAssessments, fetchDatabaseSchema, invalidateNotionCache, type RawNotionPage } from "@/lib/notion/queries.server";
import { extractTitle, extractRichText, extractSelect, extractDate, extractNumber, extractRelationIds } from "@/lib/notion/transformers";
import { getNotionConfig } from "@/lib/notion/config.server";
import { getCurrentUser } from "@/lib/auth/session.server";
import { filterStudentsForUser } from "@/lib/auth/scope";
import { assertStudentAccess, requireStaff, titleProp, textProp, selectProp, dateProp, relationProp } from "@/lib/actions/access.server";
import { REPORT_TYPES, REPORT_STATUSES, labelOf, values } from "@/lib/ui/options";

import { REPORT_SECTIONS } from "./sections";
export { REPORT_SECTIONS };

export type ReportSections = Record<string, string>;

let reportsDataSourceId: string | null = null;

async function getReportsDataSourceId(): Promise<string> {
  if (reportsDataSourceId) return reportsDataSourceId;
  const config = getNotionConfig();
  const schemaRes = await fetchDatabaseSchema(config.studentsDatabaseId ?? "");
  if (!schemaRes.ok) throw new Error("Raporlar veritabanı bulunamadı.");
  const reportsProp = schemaRes.data.properties["Reports"];
  if (!reportsProp || reportsProp.type !== "relation" || !reportsProp.relation?.data_source_id) {
    throw new Error("Raporlar veritabanı bulunamadı.");
  }
  reportsDataSourceId = reportsProp.relation.data_source_id;
  return reportsDataSourceId;
}

function notion() {
  const res = createNotionClient();
  if (!res.ok) throw new Error(res.message);
  return res.client;
}

export async function queryAllReports(): Promise<RawNotionPage[]> {
  const dsId = await getReportsDataSourceId();
  const client = notion();
  const all: RawNotionPage[] = [];
  let cursor: string | undefined;
  do {
    const resp = await client.dataSources.query({
      data_source_id: dsId,
      page_size: 100,
      start_cursor: cursor,
    });
    all.push(...(resp.results as any[]).filter((r) => r.object === "page").map((r) => ({ id: r.id, properties: r.properties, url: r.url, createdTime: r.created_time, lastEditedTime: r.last_edited_time })));
    cursor = resp.next_cursor ?? undefined;
  } while (cursor);
  return all;
}

async function readBody(pageId: string): Promise<ReportSections> {
  const client = notion();
  const sections: ReportSections = {};
  REPORT_SECTIONS.forEach((s) => (sections[s] = ""));
  let currentSection: string | null = null;
  let cursor: string | undefined;
  do {
    const resp = await client.blocks.children.list({ block_id: pageId, page_size: 100, start_cursor: cursor });
    for (const block of resp.results as any) {
      if (block.type === "heading_2" && block.heading_2?.rich_text) {
        const text = block.heading_2.rich_text.map((rt: any) => rt.plain_text).join("");
        if (REPORT_SECTIONS.includes(text as any)) {
          currentSection = text;
        } else {
          currentSection = null;
        }
      } else if (block.type === "paragraph" && block.paragraph?.rich_text && currentSection) {
        const text = block.paragraph.rich_text.map((rt: any) => rt.plain_text).join("");
        if (sections[currentSection]) sections[currentSection] += "\n" + text;
        else sections[currentSection] = text;
      }
    }
    cursor = resp.next_cursor ?? undefined;
  } while (cursor);
  return sections;
}

async function writeBody(pageId: string, sections: ReportSections): Promise<void> {
  const client = notion();
  const toDelete: string[] = [];
  let cursor: string | undefined;
  do {
    const resp = await client.blocks.children.list({ block_id: pageId, page_size: 100, start_cursor: cursor });
    for (const block of resp.results as any) toDelete.push(block.id);
    cursor = resp.next_cursor ?? undefined;
  } while (cursor);
  for (const id of toDelete) {
    await client.blocks.delete({ block_id: id });
  }
  const blocks = sectionsToBlocks(sections);
  for (let i = 0; i < blocks.length; i += 100) {
    await client.blocks.children.append({ block_id: pageId, children: blocks.slice(i, i + 100) });
  }
}

function sectionsToBlocks(sections: ReportSections): any[] {
  const blocks: any[] = [];
  for (const section of REPORT_SECTIONS) {
    blocks.push({
      object: "block",
      type: "heading_2",
      heading_2: { rich_text: [{ type: "text", text: { content: section } }] }
    });
    const content = sections[section] || "";
    const lines = content.split("\n");
    for (const line of lines) {
      let remaining = line;
      while (remaining.length > 0) {
        const chunk = remaining.slice(0, 1900);
        remaining = remaining.slice(1900);
        blocks.push({
          object: "block",
          type: "paragraph",
          paragraph: { rich_text: [{ type: "text", text: { content: chunk } }] }
        });
      }
    }
  }
  return blocks;
}

function toItem(page: RawNotionPage, studentNames: Map<string, string>) {
  const props = page.properties as any;
  const studentIds = extractRelationIds(props, "Student");
  const studentId = studentIds[0] || "";
  return {
    id: page.id,
    title: extractTitle(props, "Report") || "Rapor",
    studentId,
    studentName: studentNames.get(studentId) || "Bilinmeyen Öğrenci",
    reportType: extractSelect(props, "Report Type") || "",
    status: extractSelect(props, "Status") || "Draft",
    periodStart: extractDate(props, "Period Start") || "",
    periodEnd: extractDate(props, "Period End") || "",
    updated: page.lastEditedTime || "",
  };
}

function tokenWith(secret: string, reportId: string): string {
  const hmac = createHmac("sha256", secret);
  hmac.update("report:" + reportId.replace(/-/g, ""));
  return hmac.digest("hex").slice(0, 32);
}

/** Veli linki anahtarı: ayrı REPORT_SHARE_SECRET ile (Clerk anahtarı değişince linkler bozulmasın). Tahmin edilebilir yedek değer yok. */
export function shareToken(reportId: string): string {
  const secret = process.env.REPORT_SHARE_SECRET || process.env.CLERK_SECRET_KEY;
  if (!secret) throw new Error("REPORT_SHARE_SECRET tanımlı değil.");
  return tokenWith(secret, reportId);
}

const eq = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

function verifyToken(reportId: string, token: string): boolean {
  if (!/^[0-9a-f]{32}$/.test(token)) return false;
  if (eq(shareToken(reportId), token)) return true;
  // Geçiş dönemi: daha önce Clerk anahtarıyla üretilip e-postayla gönderilmiş linkler çalışmaya devam eder.
  const legacy = process.env.CLERK_SECRET_KEY;
  return !!legacy && !!process.env.REPORT_SHARE_SECRET && eq(tokenWith(legacy, reportId), token);
}

// Kaba kuvvet koruması: aynı IP 10 dk içinde 20 geçersiz denemeden sonra engellenir (sunucu örneği başına).
const badTries = new Map<string, { n: number; t: number }>();
function tooManyTries(ip: string): boolean {
  const r = badTries.get(ip);
  return !!r && Date.now() - r.t < 600_000 && r.n >= 20;
}
function noteBadTry(ip: string) {
  const r = badTries.get(ip);
  if (!r || Date.now() - r.t > 600_000) badTries.set(ip, { n: 1, t: Date.now() });
  else r.n++;
  if (badTries.size > 5000) badTries.clear();
}

async function assertReportAccess(reportId: string) {
  const client = notion();
  const dsId = await getReportsDataSourceId();
  const page: any = await client.pages.retrieve({ page_id: reportId });
  const parent = page.parent;
  if (!parent || parent.type !== "data_source_id" || parent.data_source_id !== dsId) {
    throw new Error("Rapor bulunamadı.");
  }
  const props = (page as any).properties;
  const studentIds = extractRelationIds(props, "Student");
  if (!studentIds.length) throw new Error("Rapora bağlı öğrenci yok.");
  const studentId = studentIds[0];
  await assertStudentAccess(studentId);
  return { page, studentId };
}

function inPeriod(dateIso: string | null, start: string, end: string): boolean {
  if (!dateIso) return false;
  const d = dateIso.slice(0, 10);
  return d >= start && d <= end;
}

async function buildStats(studentId: string, start: string, end: string) {
  const [sessionsRes, tasksRes, goalsRes, assessmentsRes] = await Promise.all([
    fetchSessions(),
    fetchTasks(),
    fetchGoals(),
    fetchAssessments(),
  ]);
  let sessionsDone = 0, sessionsTotal = 0;
  let tasksDone = 0, tasksTotal = 0;
  let goalsLines: string[] = [];
  let assessmentsLines: string[] = [];
  const periodExams: ExamRecord[] = [];

  if (sessionsRes.ok) {
    for (const p of sessionsRes.data) {
      const props = p.properties as any;
      if (!extractRelationIds(props, "Student").includes(studentId)) continue;
      const date = extractDate(props, "Session Date");
      if (!inPeriod(date, start, end)) continue;
      sessionsTotal++;
      if (extractSelect(props, "Status") === "Completed") sessionsDone++;
    }
  }
  if (tasksRes.ok) {
    for (const p of tasksRes.data) {
      const props = p.properties as any;
      if (!extractRelationIds(props, "Student").includes(studentId)) continue;
      const date = extractDate(props, "Due Date");
      if (!inPeriod(date, start, end)) continue;
      tasksTotal++;
      if (extractSelect(props, "Status") === "Done") tasksDone++;
    }
  }
  if (goalsRes.ok) {
    for (const p of goalsRes.data) {
      const props = p.properties as any;
      if (!extractRelationIds(props, "Student").includes(studentId)) continue;
      const status = extractSelect(props, "Status");
      if (["Not Started", "In Progress", "At Risk"].includes(status || "")) {
        const title = extractTitle(props, "Goal") || "Hedef";
        const label = status === "Not Started" ? "Başlamadı" : status === "In Progress" ? "Devam ediyor" : "Risk altında";
        goalsLines.push(`${title} (${label})`);
      }
    }
  }
  if (assessmentsRes.ok) {
    for (const p of assessmentsRes.data) {
      const props = p.properties as any;
      if (!extractRelationIds(props, "Student").includes(studentId)) continue;
      const date = extractDate(props, "Assessment Date");
      if (!inPeriod(date, start, end)) continue;
      const exam = pageToExam(p);
      if (exam) { periodExams.push(exam); continue; }
      const title = extractTitle(props, "Assessment") || "Değerlendirme";
      const score = extractNumber(props, "Score");
      const max = extractNumber(props, "Maximum Score");
      let line = title;
      if (score != null && max != null) line += `: ${score}/${max}`;
      else if (score != null) line += `: ${score}`;
      assessmentsLines.push(line);
    }
  }

  const lines: string[] = [];
  lines.push(sessionsTotal ? `Görüşmeler: ${sessionsDone}/${sessionsTotal} tamamlandı` : "Görüşmeler: bu dönemde kayıt yok");
  lines.push(tasksTotal ? `Görevler: ${tasksDone}/${tasksTotal} tamamlandı (%${Math.round((tasksDone / tasksTotal) * 100)})` : "Görevler: bu dönemde kayıt yok");
  lines.push(goalsLines.length ? `Açık hedefler: ${goalsLines.join(", ")}` : "Açık hedefler: bu dönemde kayıt yok");
  lines.push(assessmentsLines.length ? `Değerlendirmeler: ${assessmentsLines.join("; ")}` : "Değerlendirmeler: bu dönemde kayıt yok");
  const examText = examSummaryText(analyzeExams(periodExams));
  lines.push(examText ? `Denemeler (bu dönem):\n${examText}` : "Denemeler: bu dönemde ders bazlı deneme kaydı yok");
  const periodPlans = (await loadPlans(studentId).catch(() => [])).filter((p) => p.status === "Approved" && addDays(p.weekStart, 6) >= start && p.weekStart <= end);
  if (periodPlans.length) {
    const c = completion(periodPlans.flatMap((p) => p.items));
    lines.push(`Haftalık program: ${periodPlans.length} hafta, ${c.done}/${c.total} madde tamamlandı (%${c.pct})`);
  } else {
    lines.push("Haftalık program: bu dönemde onaylı program yok");
  }

  return {
    text: lines.join("\n"),
    sessionsDone,
    sessionsTotal,
    tasksDone,
    tasksTotal,
  };
}

export const listReports = createServerFn({ method: "GET" })
  .validator(() => ({}))
  .handler(async () => {
    const user = await requireStaff();
    const studentsRes = await fetchStudents();
    if (!studentsRes.ok) throw new Error(studentsRes.message);
    const allowed = filterStudentsForUser(studentsRes.data, user);
    const allowedIds = new Set(allowed.map((s) => s.id));
    const studentNames = new Map(allowed.map((s) => [s.id, extractTitle(s.properties as any, "Student") || "İsimsiz"]));
    const allReports = await queryAllReports();
    const items = allReports
      .filter((r) => {
        const props = r.properties as any;
        const ids = extractRelationIds(props, "Student");
        return ids.some((id) => allowedIds.has(id));
      })
      .map((r) => toItem(r, studentNames))
      .sort((a, b) => (a.updated < b.updated ? 1 : -1));
    const students = allowed
      .map((s) => ({ id: s.id, name: studentNames.get(s.id) || "" }))
      .sort((a, b) => a.name.localeCompare(b.name, "tr"));
    return { items, students };
  });

export const createReport = createServerFn({ method: "POST" })
  .validator((data: any) => {
    if (!data || typeof data.studentId !== "string" || typeof data.reportType !== "string" ||
        typeof data.periodStart !== "string" || typeof data.periodEnd !== "string") {
      throw new Error("Geçersiz veri.");
    }
    if (!values(REPORT_TYPES).includes(data.reportType)) throw new Error("Geçersiz veri.");
    if (data.periodEnd < data.periodStart) throw new Error("Bitiş tarihi başlangıçtan önce olamaz.");
    return data as { studentId: string; reportType: string; periodStart: string; periodEnd: string };
  })
  .handler(async ({ data }) => {
    const { studentId, reportType, periodStart, periodEnd } = data;
    await assertStudentAccess(studentId);
    const studentsRes = await fetchStudents();
    if (!studentsRes.ok) throw new Error(studentsRes.message);
    const studentPage = studentsRes.data.find((s) => s.id === studentId);
    const studentName = studentPage ? extractTitle(studentPage.properties as any, "Student") || "Öğrenci" : "Öğrenci";
    const stats = await buildStats(studentId, periodStart, periodEnd);
    const sections: ReportSections = {
      "Dönem Verileri": stats.text,
      "Genel Değerlendirme": "",
      "Güçlü Yönler": "",
      "Gelişim Alanları": "",
      "Önümüzdeki Dönem Planı": "",
      "Veliye Not": "",
    };
    const title = `${studentName} – ${labelOf(REPORT_TYPES, reportType)} Rapor (${periodStart} / ${periodEnd})`;
    const today = new Date().toISOString().slice(0, 10);
    const dsId = await getReportsDataSourceId();
    const client = notion();
    const page = await client.pages.create({
      parent: { data_source_id: dsId },
      properties: {
        Report: titleProp(title),
        Student: relationProp([studentId]),
        "Report Type": selectProp(reportType),
        Status: selectProp("Draft"),
        "Period Start": dateProp(periodStart),
        "Period End": dateProp(periodEnd),
        "Generated At": dateProp(today),
        Summary: textProp(""),
      },
      children: sectionsToBlocks(sections),
    });
    return { id: page.id };
  });

export const getReport = createServerFn({ method: "GET" })
  .validator((data: any) => {
    if (!data || typeof data.reportId !== "string") throw new Error("Geçersiz veri.");
    return data as { reportId: string };
  })
  .handler(async ({ data }) => {
    const { reportId } = data;
    const { page, studentId } = await assertReportAccess(reportId);
    const props = page.properties as any;
    const studentsRes = await fetchStudents();
    let studentName = "Bilinmeyen";
    if (studentsRes.ok) {
      const sp = studentsRes.data.find((s) => s.id === studentId);
      if (sp) studentName = extractTitle(sp.properties as any, "Student") || "Bilinmeyen";
    }
    const sections = await readBody(reportId);
    const status = extractSelect(props, "Status") || "Draft";
    const shareUrlPath = status === "Shared" ? `/veli/rapor/${reportId}?t=${shareToken(reportId)}` : null;
    return {
      id: page.id,
      title: extractTitle(props, "Report") || "Rapor",
      studentId,
      studentName,
      reportType: extractSelect(props, "Report Type") || "",
      status,
      periodStart: extractDate(props, "Period Start") || "",
      periodEnd: extractDate(props, "Period End") || "",
      updated: page.last_edited_time || "",
      sections,
      shareUrlPath,
    };
  });

export const saveReport = createServerFn({ method: "POST" })
  .validator((data: any) => {
    if (!data || typeof data.reportId !== "string" || typeof data.sections !== "object") throw new Error("Geçersiz veri.");
    for (const key of Object.keys(data.sections)) {
      if (!REPORT_SECTIONS.includes(key as any)) throw new Error("Geçersiz veri.");
      if (typeof data.sections[key] !== "string" || data.sections[key].length > 8000) throw new Error("Geçersiz veri.");
    }
    return data as { reportId: string; sections: Record<string, string> };
  })
  .handler(async ({ data }) => {
    const { reportId, sections } = data;
    const { page } = await assertReportAccess(reportId);
    const props = page.properties as any;
    const currentStatus = extractSelect(props, "Status") || "Draft";
    if (currentStatus === "Archived") throw new Error("Arşivlenmiş rapor düzenlenemez.");
    await writeBody(reportId, sections);
    const client = notion();
    await client.pages.update({
      page_id: reportId,
      properties: { Summary: textProp(sections["Genel Değerlendirme"] || "") },
    });
    return { ok: true };
  });

export const refreshReportStats = createServerFn({ method: "POST" })
  .validator((data: any) => {
    if (!data || typeof data.reportId !== "string") throw new Error("Geçersiz veri.");
    return data as { reportId: string };
  })
  .handler(async ({ data }) => {
    const { reportId } = data;
    const { page, studentId } = await assertReportAccess(reportId);
    const props = page.properties as any;
    const periodStart = extractDate(props, "Period Start") || "";
    const periodEnd = extractDate(props, "Period End") || "";
    const stats = await buildStats(studentId, periodStart, periodEnd);
    const current = await readBody(reportId);
    current["Dönem Verileri"] = stats.text;
    await writeBody(reportId, current);
    return { ok: true, text: stats.text };
  });

export const setReportStatus = createServerFn({ method: "POST" })
  .validator((data: any) => {
    if (!data || typeof data.reportId !== "string" || typeof data.status !== "string") throw new Error("Geçersiz veri.");
    if (!values(REPORT_STATUSES).includes(data.status)) throw new Error("Geçersiz veri.");
    return data as { reportId: string; status: string };
  })
  .handler(async ({ data }) => {
    const { reportId, status } = data;
    const { page } = await assertReportAccess(reportId);
    const props = page.properties as any;
    const currentStatus = extractSelect(props, "Status") || "Draft";
    if (status === "Shared" && currentStatus !== "Ready" && currentStatus !== "Shared") {
      throw new Error("Önce raporu onaylayın.");
    }
    const client = notion();
    await client.pages.update({
      page_id: reportId,
      properties: { Status: selectProp(status) },
    });
    const shareUrlPath = status === "Shared" ? `/veli/rapor/${reportId}?t=${shareToken(reportId)}` : null;
    let mailed = 0;
    if (shareUrlPath && currentStatus !== "Shared") {
      try {
        const { notifyParentsReportShared } = await import("@/lib/mail/notify.server");
        mailed = await notifyParentsReportShared(page, shareUrlPath);
      } catch (err) {
        console.error("veli e-postası gönderilemedi", err);
      }
    }
    return { ok: true, shareUrlPath, mailed };
  });

export const getPublicReport = createServerFn({ method: "GET" })
  .validator((data: any) => {
    if (!data || typeof data.reportId !== "string" || typeof data.token !== "string") throw new Error("Geçersiz veri.");
    return data as { reportId: string; token: string };
  })
  .handler(async ({ data }) => {
    const { reportId, token } = data;
    const { getRequestIP } = await import("@tanstack/react-start/server");
    const ip = (getRequestIP({ xForwardedFor: true }) as string | undefined) ?? "?";
    const { logAudit } = await import("@/lib/system/log.server");
    if (tooManyTries(ip)) return { ok: false, reason: "invalid" };
    if (!verifyToken(reportId, token)) {
      noteBadTry(ip);
      const r = badTries.get(ip)!;
      if (r.n === 1 || r.n === 20) await logAudit("Geçersiz rapor linki", reportId, `IP ${ip} · ${r.n}. deneme${r.n === 20 ? " · engellendi" : ""}`);
      return { ok: false, reason: "invalid" };
    }
    const client = notion();
    const dsId = await getReportsDataSourceId();
    let page: any;
    try {
      page = await client.pages.retrieve({ page_id: reportId });
    } catch {
      return { ok: false, reason: "not_found" };
    }
    const parent = page.parent;
    if (!parent || parent.type !== "data_source_id" || parent.data_source_id !== dsId) {
      return { ok: false, reason: "not_found" };
    }
    const props = page.properties as any;
    const status = extractSelect(props, "Status");
    if (status !== "Shared") return { ok: false, reason: "not_shared" };
    await logAudit("Rapor görüntülendi", reportId, `IP ${ip}`);
    const studentIds = extractRelationIds(props, "Student");
    let studentFirstName = "Öğrenci";
    if (studentIds.length) {
      const studentsRes = await fetchStudents();
      if (studentsRes.ok) {
        const sp = studentsRes.data.find((s) => s.id === studentIds[0]);
        if (sp) {
          const full = extractTitle(sp.properties as any, "Student") || "Öğrenci";
          studentFirstName = full.split(" ")[0];
        }
      }
    }
    const sections = await readBody(reportId);
    return {
      ok: true,
      title: extractTitle(props, "Report") || "Rapor",
      studentFirstName,
      reportType: extractSelect(props, "Report Type") || "",
      reportTypeLabel: labelOf(REPORT_TYPES, extractSelect(props, "Report Type") || ""),
      periodStart: extractDate(props, "Period Start") || "",
      periodEnd: extractDate(props, "Period End") || "",
      sections,
    };
  });