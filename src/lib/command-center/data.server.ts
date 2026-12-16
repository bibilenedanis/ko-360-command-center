import type { AttentionItem, DailyBrief, PriorityItem, QuickAction } from "@/types/koc360";
import { quickActions as staticQuickActions } from "@/data/mock";
import { requireStaff } from "@/lib/actions/access.server";
import { fetchStudents, fetchTasks, fetchAIRecommendations, type RawNotionPage } from "@/lib/notion/queries.server";
import { buildDailyBrief, extractCheckbox, extractFormulaString, extractSelect, extractStatus, transformStudentToAttention, transformTaskToPriority } from "@/lib/notion/transformers";
import { isNotionConfigured } from "@/lib/notion/client.server";
import { getCurrentUser } from "@/lib/auth/session.server";
import { filterStudentsForUser, filterRelatedToStudents } from "@/lib/auth/scope";

export interface CommandCenterData {
  dailyBrief: DailyBrief;
  todaysPriorities: PriorityItem[];
  attentionItems: AttentionItem[];
  flaggedStudentsCount: number;
  quickActions: QuickAction[];
  source: "notion" | "fallback";
}

function isTodayPriority(page: RawNotionPage): boolean {
  return extractCheckbox(page.properties, "Due Today") || extractCheckbox(page.properties, "Is Overdue");
}
function needsAttention(page: RawNotionPage): boolean {
  const status = extractFormulaString(page.properties, "Attention Status");
  const studentStatus =
    extractSelect(page.properties, "Status") ??
    extractStatus(page.properties, "Status");

  return studentStatus === "Active" && (status === "Critical" || status === "Attention");
}

function attentionRank(page: RawNotionPage): number {
  const status = extractFormulaString(page.properties, "Attention Status");

  if (status === "Critical") return 0;
  if (status === "Attention") return 1;
  return 2;
}

export async function getCommandCenterData(): Promise<CommandCenterData> {
  const user = await requireStaff();
  const isAdmin = user.signedIn && user.role === "admin";

  if (!isNotionConfigured()) return fallbackData("NOTION_TOKEN missing");

  const [studentsResult, tasksResult, aiResult] = await Promise.all([
    fetchStudents(),
    fetchTasks(),
    fetchAIRecommendations(),
  ]);

  if (!studentsResult.ok || !tasksResult.ok || !aiResult.ok) {
    const failures = [studentsResult, tasksResult, aiResult]
      .filter((r) => !r.ok)
      .map((r) => (!r.ok ? r.message : ""));
    return fallbackData(failures.join(" | "));
  }

  let studentPages = studentsResult.data;

  if (!isAdmin) {
    studentPages = filterStudentsForUser(studentsResult.data, user);
  }

  const studentIds = new Set(studentPages.map((p) => p.id));

  const attentionPages = studentPages
    .filter(needsAttention)
    .sort((a, b) => attentionRank(a) - attentionRank(b));

  const priorityPages = isAdmin
    ? tasksResult.data.filter(isTodayPriority)
    : filterRelatedToStudents(tasksResult.data, studentIds).filter(isTodayPriority);

  const aiPages = isAdmin
    ? aiResult.data
    : filterRelatedToStudents(aiResult.data, studentIds);

  return {
    dailyBrief: buildDailyBrief(aiPages, studentPages, isAdmin ? tasksResult.data : filterRelatedToStudents(tasksResult.data, studentIds)),
    todaysPriorities: priorityPages.map(transformTaskToPriority),
    attentionItems: attentionPages.slice(0, 6).map(transformStudentToAttention),
    flaggedStudentsCount: attentionPages.length,
    quickActions: staticQuickActions,
    source: "notion",
  };
}

function fallbackData(reason: string): CommandCenterData {
  // Sahte veri gösterilmez: bağlantı yoksa boş ekran + açık uyarı.
  console.error(`Notion unavailable (${reason})`);
  return {
    dailyBrief: {
      greeting: "Veriler şu an yüklenemedi.",
      body: "Notion bağlantısında bir sorun var; gösterilen sayılar yok. Birkaç dakika sonra sayfayı yenileyin, sorun sürerse yöneticinize haber verin.",
    },
    todaysPriorities: [],
    attentionItems: [],
    flaggedStudentsCount: 0,
    quickActions: staticQuickActions,
    source: "fallback",
  };
}
