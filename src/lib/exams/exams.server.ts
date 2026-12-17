import { createServerFn } from "@tanstack/react-start";
import { getCurrentUser } from "@/lib/auth/session.server";
import { assertStudentAccess, assertPageAccess } from "@/lib/actions/access.server";
import { createNotionClient } from "@/lib/notion/client.server";
import { getNotionConfig } from "@/lib/notion/config.server";
import { fetchAssessments, invalidateNotionCache, resolveDataSourceId, type RawNotionPage } from "@/lib/notion/queries.server";
import { extractDate, extractRelationIds, extractRichText, extractSelect, extractTitle } from "@/lib/notion/transformers";
import { isExamKind, type ExamKind } from "./catalog";
import { buildRecord, serializeRows, totals, validateRows, type ExamRecord, type ExamRow } from "./analysis";

const sameId = (a: string, b: string) => a.replace(/-/g, "") === b.replace(/-/g, "");

export function pageToExam(p: RawNotionPage): ExamRecord | null {
  const props = p.properties as Record<string, unknown>;
  return buildRecord({
    id: p.id,
    title: extractTitle(props, "Assessment") || "Deneme",
    date: extractDate(props, "Assessment Date"),
    kind: extractSelect(props, "Exam Kind"),
    results: extractRichText(props, "Results"),
    enteredBy: extractSelect(props, "Entered By"),
    createdAt: p.createdTime ?? null,
  });
}

/** Sunucu içi: öğrencinin yapılandırılmış denemeleri (erişim kontrolünü çağıran yapar). */
export async function loadExams(studentId: string): Promise<ExamRecord[]> {
  const res = await fetchAssessments();
  if (!res.ok) return [];
  return res.data
    .filter((p) => extractRelationIds(p.properties, "Student").some((id) => sameId(id, studentId)))
    .map(pageToExam)
    .filter((e): e is ExamRecord => e !== null);
}

function chunks(s: string, n = 1900) {
  const out: { type: "text"; text: { content: string } }[] = [];
  for (let i = 0; i < s.length; i += n) out.push({ type: "text", text: { content: s.slice(i, i + n) } });
  return out;
}

const KIND_LABEL: Record<ExamKind, string> = { LGS: "LGS denemesi", TYT: "TYT denemesi", AYT: "AYT denemesi" };

function todayIstanbul() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date());
}

/** Öğrencinin gönderdiği konu her zaman öneridir; analize ancak koç onayıyla girer. */
function toPendingForStudent(r: ExamRow): ExamRow {
  if (!r.t?.length) return r;
  const p = [...(r.p ?? [])];
  for (const t of r.t) if (!p.some((x) => x.t === t)) p.push({ t, k: "ogrenci" });
  const { t: _t, ...rest } = r;
  return { ...rest, p };
}

export const saveExam = createServerFn({ method: "POST" })
  .validator((d: unknown) => {
    const x = (d ?? {}) as Record<string, unknown>;
    if (!isExamKind(x.kind)) throw new Error("Sınav türünü seçin.");
    const date = typeof x.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x.date) ? x.date : null;
    if (!date) throw new Error("Tarih gerekli.");
    if (date > todayIstanbul()) throw new Error("Gelecek tarihli deneme girilemez.");
    const name = typeof x.name === "string" ? x.name.trim().slice(0, 120) : "";
    const rows = validateRows(x.kind, x.rows);
    const studentId = typeof x.studentId === "string" ? x.studentId : null;
    return { kind: x.kind as ExamKind, date, name, rows, studentId };
  })
  .handler(async ({ data }) => {
    const user = await getCurrentUser();
    if (!user.signedIn) throw new Error("Oturum gerekli.");
    let studentId: string;
    let enteredBy: "Coach" | "Student";
    if (user.role === "student") {
      if (!user.studentIds.length) throw new Error("Hesabınız bir öğrenciye bağlı değil.");
      studentId = user.studentIds[0];
      enteredBy = "Student";
    } else if (user.role === "admin" || user.role === "coach") {
      if (!data.studentId) throw new Error("Öğrenci seçilmedi.");
      await assertStudentAccess(data.studentId);
      studentId = data.studentId;
      enteredBy = "Coach";
    } else {
      throw new Error("Bu işlem için yetkiniz yok.");
    }
    if (enteredBy === "Student") data.rows = data.rows.map(toPendingForStudent);
    const cfg = getNotionConfig();
    if (!cfg.assessmentsDatabaseId) throw new Error("Veritabanı yapılandırılmamış.");
    const c = createNotionClient();
    if (!c.ok) throw new Error(c.message);
    const ds = await resolveDataSourceId(cfg.assessmentsDatabaseId);
    const { net, totalQuestions } = totals(data.kind, data.rows);
    const title = data.name || `${KIND_LABEL[data.kind]} ${data.date}`;
    try {
      await c.client.pages.create({
        parent: { type: "data_source_id", data_source_id: ds },
        properties: {
          Assessment: { title: [{ type: "text", text: { content: title } }] },
          Student: { relation: [{ id: studentId }] },
          "Assessment Type": { select: { name: "Mock Exam" } },
          "Assessment Date": { date: { start: data.date } },
          "Exam Kind": { select: { name: data.kind } },
          Score: { number: net },
          "Maximum Score": { number: totalQuestions },
          Results: { rich_text: chunks(serializeRows(data.rows)) },
          "Entered By": { select: { name: enteredBy } },
        },
      } as any);
    } catch (e) {
      console.error("[exams] create failed:", e);
      throw new Error("Deneme kaydedilemedi.");
    }
    invalidateNotionCache(cfg.assessmentsDatabaseId, cfg.studentsDatabaseId);
    return { ok: true, net, totalQuestions };
  });

/** Silme: koç kendi öğrencisinin denemesini, öğrenci yalnız kendi girdiği denemeyi silebilir (Notion çöpüne gider). */
export const deleteExam = createServerFn({ method: "POST" })
  .validator((d: unknown) => {
    const x = (d ?? {}) as Record<string, unknown>;
    if (typeof x.examId !== "string" || !x.examId) throw new Error("Deneme seçilmedi.");
    return { examId: x.examId };
  })
  .handler(async ({ data }) => {
    const user = await getCurrentUser();
    if (!user.signedIn) throw new Error("Oturum gerekli.");
    const cfg = getNotionConfig();
    const c = createNotionClient();
    if (!c.ok) throw new Error(c.message);
    if (user.role === "student") {
      const page: any = await c.client.pages.retrieve({ page_id: data.examId });
      const props = page?.properties ?? {};
      const own = extractRelationIds(props, "Student").some((id) => user.studentIds.some((s) => sameId(s, id)));
      const parentDs = page?.parent?.data_source_id ?? page?.parent?.database_id ?? "";
      const ds = await resolveDataSourceId(cfg.assessmentsDatabaseId!);
      const inDb = sameId(parentDs, ds) || sameId(parentDs, cfg.assessmentsDatabaseId!);
      if (!own || !inDb || extractSelect(props, "Entered By") !== "Student" || !extractSelect(props, "Exam Kind")) {
        throw new Error("Bu denemeyi silme yetkiniz yok.");
      }
    } else if (user.role === "admin" || user.role === "coach") {
      const { page } = await assertPageAccess(data.examId, cfg.assessmentsDatabaseId);
      if (!extractSelect(page?.properties ?? {}, "Exam Kind")) throw new Error("Yalnız deneme kayıtları buradan silinebilir.");
    } else {
      throw new Error("Bu işlem için yetkiniz yok.");
    }
    await c.client.pages.update({ page_id: data.examId, in_trash: true } as any);
    invalidateNotionCache(cfg.assessmentsDatabaseId, cfg.studentsDatabaseId);
    return { ok: true };
  });

/**
 * Koç: öğrencinin girdiği denemedeki konu önerilerini onaylar.
 * rows: ders başına koçun kabul ettiği konular (kataloğa göre doğrulanır). Öneriler ve eşleşmeyenler temizlenir.
 */
export const approveExamTopics = createServerFn({ method: "POST" })
  .validator((d: unknown) => {
    const x = (d ?? {}) as Record<string, unknown>;
    if (typeof x.examId !== "string" || !x.examId) throw new Error("Deneme seçilmedi.");
    if (!Array.isArray(x.rows)) throw new Error("Konu listesi eksik.");
    const rows = (x.rows as unknown[]).map((r) => {
      const o = (r ?? {}) as Record<string, unknown>;
      return { s: typeof o.s === "string" ? o.s : "", t: Array.isArray(o.t) ? (o.t as unknown[]).filter((v): v is string => typeof v === "string") : [] };
    });
    return { examId: x.examId, rows };
  })
  .handler(async ({ data }) => {
    const user = await getCurrentUser();
    if (!user.signedIn || (user.role !== "admin" && user.role !== "coach")) throw new Error("Konu onayı yalnız koç tarafından yapılır.");
    const cfg = getNotionConfig();
    const { page } = await assertPageAccess(data.examId, cfg.assessmentsDatabaseId);
    const rec = pageToExam(page as RawNotionPage);
    if (!rec) throw new Error("Yalnız deneme kayıtlarında konu onayı yapılır.");
    const accepted = new Map(data.rows.map((r) => [r.s, r.t]));
    const next: ExamRow[] = rec.rows.map((r) => {
      const t = accepted.has(r.s) ? accepted.get(r.s)! : r.t ?? [];
      const { p: _p, u: _u, t: _t, ...rest } = r;
      return t.length ? { ...rest, t } : rest;
    });
    const rows = validateRows(rec.kind, next);
    const c = createNotionClient();
    if (!c.ok) throw new Error(c.message);
    await c.client.pages.update({ page_id: data.examId, properties: { Results: { rich_text: chunks(serializeRows(rows)) } } } as any);
    invalidateNotionCache(cfg.assessmentsDatabaseId, cfg.studentsDatabaseId);
    return { ok: true };
  });
