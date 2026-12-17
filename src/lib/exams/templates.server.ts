import { createServerFn } from "@tanstack/react-start";
import { getCurrentUser } from "@/lib/auth/session.server";
import { createNotionClient } from "@/lib/notion/client.server";
import { fetchDatabasePages, invalidateNotionCache, resolveDataSourceId } from "@/lib/notion/queries.server";
import { extractRichText, extractSelect, extractTitle } from "@/lib/notion/transformers";
import { EXAM_CATALOG, catalog, isExamKind, type ExamKind } from "./catalog";

/**
 * Deneme şablonu: bir yayının denemesinde her sorunun konusu. Bir kez girilir, tüm koçlar ve öğrenciler kullanır.
 * Öğrenci yalnız yanlış/boş soru numaralarını yazar; konu şablondan gelir.
 */
export const EXAM_TEMPLATES_DB = process.env.NOTION_EXAM_TEMPLATES_DATABASE_ID || "439a38ea-bf37-81a3-a728-df10c0c88083";

export type TemplateMap = Record<string, (string | null)[]>;
export interface ExamTemplate {
  id: string;
  name: string;
  kind: ExamKind;
  publisher: string;
  map: TemplateMap;
  createdBy: string | null;
  filled: number;
  total: number;
}

const sameId = (a: string, b: string) => a.replace(/-/g, "") === b.replace(/-/g, "");

/** Haritayı kataloğa göre temizler: bilinmeyen ders/konu atılır, uzunluk soru sayısına eşitlenir. */
export function cleanMap(kind: ExamKind, input: unknown): TemplateMap {
  const src = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const out: TemplateMap = {};
  for (const def of catalog(kind, "all")) {
    const arr = Array.isArray(src[def.name]) ? (src[def.name] as unknown[]) : [];
    out[def.name] = Array.from({ length: def.questions }, (_, i) => {
      const v = arr[i];
      return typeof v === "string" && def.topics.includes(v) ? v : null;
    });
  }
  return out;
}

function parseMap(kind: ExamKind, text: string | null): TemplateMap {
  try {
    const j = JSON.parse(text || "");
    return cleanMap(kind, j?.m);
  } catch {
    return cleanMap(kind, {});
  }
}

function chunks(s: string, n = 1900) {
  const out: { type: "text"; text: { content: string } }[] = [];
  for (let i = 0; i < s.length; i += n) out.push({ type: "text", text: { content: s.slice(i, i + n) } });
  return out;
}

async function loadTemplates(): Promise<ExamTemplate[]> {
  const res = await fetchDatabasePages(EXAM_TEMPLATES_DB, "ExamTemplates");
  if (!res.ok) return [];
  const out: ExamTemplate[] = [];
  for (const p of res.data) {
    const props = p.properties as Record<string, any>;
    const kind = extractSelect(props, "Exam Kind");
    if (!isExamKind(kind)) continue;
    if (props.Active?.checkbox === false) continue;
    const map = parseMap(kind, extractRichText(props, "Map"));
    const total = EXAM_CATALOG[kind].reduce((a, s) => a + s.questions, 0);
    const filled = Object.values(map).reduce((a, arr) => a + arr.filter(Boolean).length, 0);
    out.push({
      id: p.id,
      name: extractTitle(props, "Name") || "Şablon",
      kind,
      publisher: extractRichText(props, "Publisher") || "",
      map,
      createdBy: props["Created By"]?.email ?? null,
      filled,
      total,
    });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, "tr"));
}

/** Tüm oturum açmış roller okuyabilir (veli hariç). */
export const listExamTemplates = createServerFn({ method: "GET" })
  .validator((d: unknown) => {
    const x = (d ?? {}) as Record<string, unknown>;
    return { kind: isExamKind(x.kind) ? (x.kind as ExamKind) : null };
  })
  .handler(async ({ data }) => {
    const user = await getCurrentUser();
    if (!user.signedIn || !["admin", "coach", "student"].includes(user.role ?? "")) throw new Error("Bu işlem için yetkiniz yok.");
    const all = await loadTemplates();
    return data.kind ? all.filter((t) => t.kind === data.kind) : all;
  });

async function requireStaffUser() {
  const user = await getCurrentUser();
  if (!user.signedIn || (user.role !== "admin" && user.role !== "coach")) throw new Error("Şablonları koç veya yönetici düzenler.");
  return user;
}

async function assertTemplatePage(id: string) {
  const c = createNotionClient();
  if (!c.ok) throw new Error(c.message);
  let page: any;
  try {
    page = await c.client.pages.retrieve({ page_id: id });
  } catch {
    throw new Error("Şablon bulunamadı.");
  }
  const ds = await resolveDataSourceId(EXAM_TEMPLATES_DB);
  const parent = page?.parent?.data_source_id ?? page?.parent?.database_id ?? "";
  if (!(sameId(parent, ds) || sameId(parent, EXAM_TEMPLATES_DB)) || page.in_trash || page.archived) throw new Error("Şablon bulunamadı.");
  return { c, page };
}

export const saveExamTemplate = createServerFn({ method: "POST" })
  .validator((d: unknown) => {
    const x = (d ?? {}) as Record<string, unknown>;
    if (!isExamKind(x.kind)) throw new Error("Sınav türünü seçin.");
    const name = typeof x.name === "string" ? x.name.trim().slice(0, 120) : "";
    if (!name) throw new Error("Şablon adı gerekli.");
    const publisher = typeof x.publisher === "string" ? x.publisher.trim().slice(0, 80) : "";
    return { id: typeof x.id === "string" && x.id ? x.id : null, kind: x.kind as ExamKind, name, publisher, map: cleanMap(x.kind as ExamKind, x.map) };
  })
  .handler(async ({ data }) => {
    const user = await requireStaffUser();
    const filled = Object.values(data.map).reduce((a, arr) => a + arr.filter(Boolean).length, 0);
    if (!filled) throw new Error("En az bir sorunun konusunu girin.");
    const properties: Record<string, unknown> = {
      Name: { title: [{ type: "text", text: { content: data.name } }] },
      "Exam Kind": { select: { name: data.kind } },
      Publisher: { rich_text: data.publisher ? [{ type: "text", text: { content: data.publisher } }] : [] },
      Map: { rich_text: chunks(JSON.stringify({ v: 1, m: data.map })) },
      Active: { checkbox: true },
    };
    if (data.id) {
      const { c, page } = await assertTemplatePage(data.id);
      const owner = page?.properties?.["Created By"]?.email ?? null;
      if (user.role !== "admin" && owner && owner !== user.email) throw new Error("Bu şablonu yalnız hazırlayan koç veya yönetici değiştirebilir.");
      await c.client.pages.update({ page_id: data.id, properties } as any);
      invalidateNotionCache(EXAM_TEMPLATES_DB);
      return { id: data.id, filled };
    }
    const c = createNotionClient();
    if (!c.ok) throw new Error(c.message);
    const ds = await resolveDataSourceId(EXAM_TEMPLATES_DB);
    const page = await c.client.pages.create({
      parent: { type: "data_source_id", data_source_id: ds },
      properties: { ...properties, ...(user.email ? { "Created By": { email: user.email } } : {}) },
    } as any);
    invalidateNotionCache(EXAM_TEMPLATES_DB);
    return { id: page.id, filled };
  });

export const deleteExamTemplate = createServerFn({ method: "POST" })
  .validator((d: unknown) => {
    const x = (d ?? {}) as Record<string, unknown>;
    if (typeof x.id !== "string" || !x.id) throw new Error("Şablon seçilmedi.");
    return { id: x.id };
  })
  .handler(async ({ data }) => {
    const user = await requireStaffUser();
    const { c, page } = await assertTemplatePage(data.id);
    const owner = page?.properties?.["Created By"]?.email ?? null;
    if (user.role !== "admin" && owner && owner !== user.email) throw new Error("Bu şablonu yalnız hazırlayan koç veya yönetici silebilir.");
    await c.client.pages.update({ page_id: data.id, in_trash: true } as any);
    invalidateNotionCache(EXAM_TEMPLATES_DB);
    return { ok: true };
  });
