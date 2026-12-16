import { fetchDatabasePages } from "@/lib/notion/queries.server";
import { extractDate, extractRelationIds, extractSelect } from "@/lib/notion/transformers";

const sameId = (a: string, b: string) => a.replace(/-/g, "") === b.replace(/-/g, "");

/** Öğrencinin günlük çalışma girişleri (Notion "Daily Logs"). */
export const DAILY_LOGS_DB = process.env.NOTION_DAILY_LOGS_DATABASE_ID || "438a38ea-bf37-817e-99d7-dcc7f1937d71";

function num(props: any, key: string): number | null {
  const p = props?.[key];
  return p?.type === "number" && typeof p.number === "number" ? p.number : null;
}
function text(props: any, key: string): string {
  const p = props?.[key];
  if (!p) return "";
  const arr = p.type === "rich_text" ? p.rich_text : p.type === "title" ? p.title : [];
  return (arr ?? []).map((r: any) => r.plain_text ?? "").join("");
}

export interface DailyLog {
  id: string;
  date: string;
  minutes: number | null;
  questions: number | null;
  subjects: string;
  mood: string | null;
  note: string;
  enteredBy: string | null;
}

export async function loadDailyLogs(studentId: string, limit = 14): Promise<DailyLog[]> {
  const res = await fetchDatabasePages(DAILY_LOGS_DB, "DailyLogs");
  if (!res.ok) return [];
  return res.data
    .filter((p) => extractRelationIds(p.properties, "Student").some((id) => sameId(id, studentId)))
    .map((p) => ({
      id: p.id,
      date: extractDate(p.properties, "Date") || "",
      minutes: num(p.properties, "Study Minutes"),
      questions: num(p.properties, "Questions Solved"),
      subjects: text(p.properties, "Subjects"),
      mood: extractSelect(p.properties, "Mood"),
      note: text(p.properties, "Note"),
      enteredBy: extractSelect(p.properties, "Entered By"),
    }))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, limit);
}

