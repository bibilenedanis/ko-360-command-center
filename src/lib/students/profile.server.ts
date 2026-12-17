import {
  fetchAIRecommendations,
  fetchAssessments,
  fetchGoals,
  fetchSessions,
  fetchSprints,
  fetchStudents,
  fetchTasks,
  type RawNotionPage,
} from "@/lib/notion/queries.server";
import {
  extractCheckbox,
  extractDate,
  extractFormulaString,
  extractNumber,
  extractRelationIds,
  extractRichText,
  extractSelect,
  extractStatus,
  extractTitle,
} from "@/lib/notion/transformers";
import { requireStaff } from "@/lib/actions/access.server";
import type { SessionUser } from "@/lib/auth/session.server";
import { loadDailyLogs, type DailyLog } from "@/lib/portal/daily-logs.server";
import { filterStudentsForUser } from "@/lib/auth/scope";
import { pageToExam } from "@/lib/exams/exams.server";
import { loadPlans } from "@/lib/plans/plans.server";
import type { StudyPlan } from "@/lib/plans/plan";
import type { ExamRecord } from "@/lib/exams/analysis";

export interface StudentProfileRecord {
  id: string;
  title: string;
  status: string | null;
  date: string | null;
  detail: string | null;
  progress?: number | null;
}

export interface StudentProfileData {
  student: {
    id: string;
    name: string;
    studentId: string;
    educationLevel: string | null;
    status: string | null;
    attentionStatus: string | null;
    attentionReason: string | null;
    grade: string | null;
  };
  goals: StudentProfileRecord[];
  sprints: StudentProfileRecord[];
  sessions: StudentProfileRecord[];
  assessments: StudentProfileRecord[];
  tasks: StudentProfileRecord[];
  aiRecommendations: StudentProfileRecord[];
  dailyLogs: DailyLog[];
  /** Ders bazlı girilmiş denemeler (Exam Kind dolu olan Assessments). */
  exams: ExamRecord[];
  /** Haftalık programlar (taslaklar dahil; portala yalnız onaylı olan verilir). */
  plans: StudyPlan[];
  summary: {
    openGoals: number;
    activeSprints: number;
    upcomingSessions: number;
    overdueTasks: number;
    pendingAIRecommendations: number;
  };
}

function belongsToStudent(page: RawNotionPage, studentId: string): boolean {
  return extractRelationIds(page.properties, "Student").includes(studentId);
}

/** Koç/yönetici Öğrenci 360 verisi. Öğrenci/veli bu uca erişemez (AI önerileri vb. içerir). */
export async function getStudentProfileData(studentId: string): Promise<StudentProfileData> {
  const user = await requireStaff();
  return loadStudentProfile(studentId, user);
}

/** Yalnız sunucu içi: kapsamı verilen kullanıcıyla kontrol eder. Portal bunu çağırıp sonucu kısaltır. */
export async function loadStudentProfile(studentId: string, user: SessionUser): Promise<StudentProfileData> {
  const dailyLogsP = loadDailyLogs(studentId).catch(() => [] as DailyLog[]);
  const plansP = loadPlans(studentId).catch(() => [] as StudyPlan[]);

  const [
    studentsResult,
    goalsResult,
    sprintsResult,
    sessionsResult,
    assessmentsResult,
    tasksResult,
    aiResult,
  ] = await Promise.all([
    fetchStudents(),
    fetchGoals(),
    fetchSprints(),
    fetchSessions(),
    fetchAssessments(),
    fetchTasks(),
    fetchAIRecommendations(),
  ]);

  if (!studentsResult.ok) {
    throw new Error(`Öğrenciler yüklenemedi: ${studentsResult.message}`);
  }

  const studentPage = studentsResult.data.find(
    (page) => page.id === studentId,
  );

  if (!studentPage) {
    throw new Error("Öğrenci bulunamadı.");
  }

  const accessCheck = filterStudentsForUser([studentPage], user);
  if (accessCheck.length === 0) {
    throw new Error("Bu öğrenciye erişim yetkiniz yok.");
  }

  const related = (result: typeof goalsResult): RawNotionPage[] =>
    result.ok
      ? result.data.filter((page) => belongsToStudent(page, studentId))
      : [];

  const goals = related(goalsResult);
  const sprints = related(sprintsResult);
  const sessions = related(sessionsResult);
  const assessments = related(assessmentsResult);
  const tasks = related(tasksResult);
  const aiRecommendations = related(aiResult);

  const p = studentPage.properties;

  return {
    student: {
      id: studentPage.id,
      name: extractTitle(p, "Student") || "Bilinmeyen öğrenci",
      studentId: extractRichText(p, "Student ID") || "—",
      educationLevel: extractSelect(p, "Education Level"),
      status: extractSelect(p, "Status") ?? extractStatus(p, "Status"),
      attentionStatus: extractFormulaString(p, "Attention Status"),
      attentionReason: extractFormulaString(p, "Attention Reason"),
      grade: extractSelect(p, "Grade"),
    },

    goals: goals.map((page) => ({
      id: page.id,
      title: extractTitle(page.properties, "Goal") || "Başlıksız hedef",
      status: extractSelect(page.properties, "Status"),
      date: extractDate(page.properties, "Target Date"),
      detail: extractSelect(page.properties, "Goal Type"),
      progress: extractNumber(page.properties, "Target Progress %"),
    })),

    sprints: sprints.map((page) => ({
      id: page.id,
      title: extractTitle(page.properties, "Sprint") || "Başlıksız sprint",
      status: extractSelect(page.properties, "Status"),
      date: extractDate(page.properties, "End Date"),
      detail: extractRichText(page.properties, "Focus") || null,
      progress: extractNumber(page.properties, "Progress %"),
    })),

    sessions: sessions.map((page) => ({
      id: page.id,
      title: extractTitle(page.properties, "Session") || "Başlıksız oturum",
      status: extractSelect(page.properties, "Status"),
      date: extractDate(page.properties, "Session Date"),
      detail: extractSelect(page.properties, "Session Type"),
    })),

    assessments: assessmentsResult.ok
      ? assessmentsResult.data
          .filter((page) => belongsToStudent(page, studentId))
          .map((page) => {
            const score = extractNumber(page.properties, "Score");
            const maximumScore = extractNumber(page.properties, "Maximum Score");

            let progress: number | null = null;
            if (
              typeof score === "number" &&
              typeof maximumScore === "number" &&
              maximumScore > 0
            ) {
              progress = Math.round((score / maximumScore) * 100);
            }

            return {
              id: page.id,
              title:
                extractTitle(page.properties, "Assessment") ||
                "Başlıksız değerlendirme",
              status: extractSelect(page.properties, "Assessment Type"),
              date: extractDate(page.properties, "Assessment Date"),
              detail:
                score !== null && maximumScore !== null
                  ? `${score}/${maximumScore}`
                  : extractRichText(page.properties, "Result") || null,
              progress,
            };
          })
      : [],

    tasks: tasks.map((page) => ({
      id: page.id,
      title: extractTitle(page.properties, "Task") || "Başlıksız görev",
      status:
        extractSelect(page.properties, "Status") ??
        extractStatus(page.properties, "Status"),
      date: extractDate(page.properties, "Due Date"),
      detail: extractSelect(page.properties, "Task Type"),
    })),

    aiRecommendations: aiRecommendations.map((page) => ({
      id: page.id,
      title:
        extractTitle(page.properties, "Recommendation") ||
        "Başlıksız öneri",
      status: extractSelect(page.properties, "Review Status"),
      date: extractDate(page.properties, "Generated At"),
      detail: extractSelect(page.properties, "Risk"),
    })),

    dailyLogs: await dailyLogsP,

    plans: await plansP,

    exams: assessments.map(pageToExam).filter((e): e is ExamRecord => e !== null),

    summary: {
      openGoals: goals.filter((page) =>
        extractCheckbox(page.properties, "Open"),
      ).length,

      activeSprints: sprints.filter((page) =>
        extractCheckbox(page.properties, "Active Flag"),
      ).length,

      upcomingSessions: sessions.filter((page) =>
        extractCheckbox(page.properties, "Upcoming"),
      ).length,

      overdueTasks: tasks.filter((page) =>
        extractCheckbox(page.properties, "Is Overdue"),
      ).length,

      pendingAIRecommendations: aiRecommendations.filter((page) =>
        extractCheckbox(page.properties, "Pending Flag"),
      ).length,
    },
  };
}
