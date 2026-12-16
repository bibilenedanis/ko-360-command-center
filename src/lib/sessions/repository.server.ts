import type { SessionBrief } from "./brief.schema";
import { createNotionClient } from "@/lib/notion/client.server";

/**
 * AI görüşme özetleri kalıcıdır: son özet, görüşmenin Notion sayfasındaki
 * "AI Brief" (rich_text) alanında JSON olarak saklanır. Sunucu yeniden başlasa da kaybolmaz.
 */
export interface SessionBriefRecord {
  id: string;
  sessionId: string;
  studentId: string;
  version: number;
  createdAt: string;
  updatedAt: string;
  brief: SessionBrief;
  promptVersion: string;
  provider: string;
  model: string;
  confidence: number;
  generationDuration: number;
  /** Notion'a yazılabildi mi? false ise özet yalnız bu ekranda görünür, yenileyince kaybolur. */
  saved?: boolean;
}

const PROPERTY = "AI Brief";
const CHUNK = 1900;

function toChunks(text: string) {
  const out: { type: "text"; text: { content: string } }[] = [];
  for (let i = 0; i < text.length && out.length < 100; i += CHUNK) {
    out.push({ type: "text", text: { content: text.slice(i, i + CHUNK) } });
  }
  return out;
}

async function readRecord(sessionId: string): Promise<SessionBriefRecord | null> {
  const c = createNotionClient();
  if (!c.ok) return null;
  try {
    const page: any = await c.client.pages.retrieve({ page_id: sessionId });
    const prop = page?.properties?.[PROPERTY];
    if (!prop || prop.type !== "rich_text" || !prop.rich_text?.length) return null;
    const raw = prop.rich_text.map((r: any) => r.plain_text ?? r.text?.content ?? "").join("");
    const rec = JSON.parse(raw) as SessionBriefRecord;
    return rec && rec.brief ? rec : null;
  } catch (e) {
    console.error("[brief] okunamadı:", (e as Error).message);
    return null;
  }
}

export async function createSessionBrief(params: {
  sessionId: string;
  studentId: string;
  brief: SessionBrief;
  promptVersion: string;
  provider: string;
  model: string;
  confidence: number;
  generationDuration: number;
}): Promise<SessionBriefRecord> {
  const previous = await readRecord(params.sessionId);
  const now = new Date().toISOString();
  const record: SessionBriefRecord = {
    id: `brief_${params.sessionId}_${Date.now()}`,
    sessionId: params.sessionId,
    studentId: params.studentId,
    version: (previous?.version ?? 0) + 1,
    createdAt: now,
    updatedAt: now,
    brief: params.brief,
    promptVersion: params.promptVersion,
    provider: params.provider,
    model: params.model,
    confidence: params.confidence,
    generationDuration: params.generationDuration,
  };
  const c = createNotionClient();
  let saved = false;
  if (c.ok) {
    try {
      await c.client.pages.update({
        page_id: params.sessionId,
        properties: { [PROPERTY]: { rich_text: toChunks(JSON.stringify(record)) } } as any,
      });
      saved = true;
    } catch (e) {
      console.error("[brief] kaydedilemedi:", (e as Error).message);
      const { logError } = await import("@/lib/system/log.server");
      await logError(new Error(`AI özeti Notion'a kaydedilemedi: ${(e as Error).message}`), `/sessions/${params.sessionId}`);
    }
  }
  return { ...record, saved };
}

export async function getLatestSessionBrief(sessionId: string): Promise<SessionBriefRecord | null> {
  return readRecord(sessionId);
}
