import { useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { DailyLogsPanel } from "@/components/student-360/DailyLogsPanel";
import { PortalAccessPanel } from "@/components/student-360/PortalAccessPanel";
import { createServerFn } from "@tanstack/react-start";
import { AppShell } from "@/components/app-shell/AppShell";
import { StudentHeader } from "@/components/student-360/StudentHeader";
import { StudentBrief } from "@/components/student-360/StudentBrief";
import { StudentMetrics } from "@/components/student-360/StudentMetrics";
import { GoalsPanel } from "@/components/student-360/GoalsPanel";
import { SprintPanel } from "@/components/student-360/SprintPanel";
import { TasksPanel } from "@/components/student-360/TasksPanel";
import { AIRecommendationsPanel } from "@/components/student-360/AIRecommendationsPanel";
import { SessionsTab } from "@/components/student-360/SessionsTab";
import { AnalysisTab } from "@/components/student-360/AnalysisTab";
import { ExamAnalysisPanel } from "@/components/exams/ExamAnalysisPanel";
import { NewExamButton } from "@/components/exams/NewExamButton";
import { PlanTab } from "@/components/plans/PlanTab";
import { analyzeExams } from "@/lib/exams/analysis";
import { GelisimAlani } from "@/components/portal/GelisimAlani";
import { curriculumForGrade } from "@/lib/exams/catalog";
import { studiedTopics } from "@/lib/progress/progress";
import { HistoryTab } from "@/components/student-360/HistoryTab";
import {
  getStudentProfileData,
  type StudentProfileData,
} from "@/lib/students/profile.server";
import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import {
  NewGoalButton,
  NewSprintButton,
  NewTaskButton,
  NewAssessmentButton,
  NewSessionButton,
} from "@/components/student-360/actions";

function Toolbar({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap items-center justify-end gap-2">{children}</div>;
}

const SekmeSchema = [
  "genel",
  "gorusmeler",
  "hedefler",
  "analiz",
  "program",
  "gecmis",
] as const;
type Sekme = (typeof SekmeSchema)[number];

const loadStudentProfile = createServerFn({ method: "GET" })
  .validator((data: unknown) => {
    if (!data || typeof data !== "object" || !("studentId" in data) || typeof data.studentId !== "string") {
      throw new Error("Invalid studentId");
    }
    return data as { studentId: string };
  })
  .handler(async ({ data }) => {
    return await getStudentProfileData(data.studentId);
  });

export const Route = createFileRoute("/students_/$studentId")({
  validateSearch: (search) => {
    const sekme = search.sekme as Sekme | undefined;
    return {
      sekme: sekme && SekmeSchema.includes(sekme) ? sekme : undefined,
    } as { sekme?: Sekme };
  },
  loader: async ({ params }) => {
    return await loadStudentProfile({ data: { studentId: params.studentId } });
  },
  head: () => ({
    meta: [
      { title: "Öğrenci 360 — Koç360" },
      {
        name: "description",
        content: "Koç360 Öğrenci 360 koçluk profili.",
      },
    ],
  }),
  component: StudentProfilePage,
});

function StudentProfilePage() {
  const data = Route.useLoaderData() as StudentProfileData;
  const { student, summary } = data;
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const currentSekme: Sekme = search.sekme ?? "genel";
  const exams = data.exams ?? [];
  const examAnalysis = useMemo(() => analyzeExams(exams), [exams]);
  const examIds = useMemo(() => new Set(exams.map((e) => e.id)), [exams]);

  const tabs: { id: Sekme; label: string; count?: number }[] = [
    { id: "genel", label: "Genel Bakış" },
    { id: "gorusmeler", label: "Görüşmeler", count: data.sessions.length },
    { id: "hedefler", label: "Hedefler" },
    { id: "analiz", label: "Analiz" },
    { id: "program", label: "Program" },
    { id: "gecmis", label: "Geçmiş" },
  ];

  const renderTabContent = () => {
    switch (currentSekme) {
      case "genel":
        return (
          <div className="space-y-6">
            <StudentBrief
              attentionStatus={student.attentionStatus}
              attentionReason={student.attentionReason}
              summary={summary}
              pendingAIRecommendations={data.aiRecommendations}
            />
            <StudentMetrics
              attentionStatus={student.attentionStatus}
              goals={data.goals}
              sprints={data.sprints}
              sessions={data.sessions}
              summary={summary}
            />
            <AIRecommendationsPanel
              items={data.aiRecommendations}
              pendingCount={summary.pendingAIRecommendations}
            />
            <div className="grid gap-6 lg:grid-cols-2">
              <DailyLogsPanel items={data.dailyLogs ?? []} />
              <PortalAccessPanel studentId={student.id} studentName={student.name} />
            </div>
          </div>
        );
      case "gorusmeler":
        return (
          <div className="space-y-4">
            <Toolbar>
              <NewSessionButton studentId={student.id} />
            </Toolbar>
            <SessionsTab sessions={data.sessions} />
          </div>
        );
      case "hedefler":
        return (
          <div className="space-y-6">
            <Toolbar>
              <NewGoalButton studentId={student.id} />
              <NewSprintButton studentId={student.id} goals={data.goals.map((g) => ({ id: g.id, title: g.title }))} />
              <NewTaskButton
                studentId={student.id}
                sprints={data.sprints.map((x) => ({ id: x.id, title: x.title }))}
                goals={data.goals.map((g) => ({ id: g.id, title: g.title }))}
              />
            </Toolbar>
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              <GoalsPanel items={data.goals} />
              <SprintPanel items={data.sprints} />
            </div>
            <TasksPanel items={data.tasks} overdueCount={summary.overdueTasks} />
          </div>
        );
      case "analiz":
        return (
          <div className="space-y-4">
            <Toolbar>
              <NewExamButton studentId={student.id} curriculum={curriculumForGrade(student.grade)} />
              <NewAssessmentButton studentId={student.id} />
            </Toolbar>
            <ExamAnalysisPanel exams={exams} analysis={examAnalysis} canDelete={() => true} canApprove curriculum={curriculumForGrade(student.grade)} />
            <GelisimAlani
              mode="coach"
              curriculum={curriculumForGrade(student.grade)}
              exams={exams}
              studied={studiedTopics(data.plans ?? [])}
              plan={[...(data.plans ?? [])].filter((p) => p.status === "Approved").sort((a, b) => b.weekStart.localeCompare(a.weekStart))[0] ?? null}
              logDates={(data.dailyLogs ?? []).map((l) => l.date)}
              today={new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date())}
              tasksDone={data.tasks.filter((t) => t.status === "Done" || t.status === "Completed").length}
            />
            <AnalysisTab assessments={data.assessments.filter((a) => !examIds.has(a.id))} />
          </div>
        );
      case "program":
        return <PlanTab studentId={student.id} plans={data.plans ?? []} grade={student.grade} examKinds={exams.map((e) => e.kind)} />;
      case "gecmis":
        return <HistoryTab data={data} />;
      default:
        return null;
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <StudentHeader
          name={student.name}
          studentId={student.studentId}
          educationLevel={student.educationLevel}
          status={student.status}
          attentionStatus={student.attentionStatus}
          attentionReason={student.attentionReason}
        />

        <nav className="flex gap-1 overflow-x-auto whitespace-nowrap border-b border-outline-variant" role="tablist" aria-label="Öğrenci 360 sekmeleri">
          {tabs.map((tab) => (
            <Link
              key={tab.id}
              to="/students/$studentId"
              params={{ studentId: student.id }}
              search={{ sekme: tab.id }}
              className={cn(
                "relative flex items-center gap-1.5 px-4 py-3 text-sm font-medium transition-colors",
                "border-b-2 -mb-px",
                currentSekme === tab.id
                  ? "border-primary text-primary"
                  : "border-transparent text-on-surface-variant hover:text-on-surface",
              )}
              role="tab"
              aria-selected={currentSekme === tab.id}
            >
              {tab.label}
              {tab.count !== undefined && tab.count > 0 && (
                <span className="inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1.5 text-[10px] font-mono font-semibold bg-primary/10 text-primary border border-primary/20 rounded-full">
                  {tab.count}
                </span>
              )}
            </Link>
          ))}
        </nav>

        <div className="pt-2">{renderTabContent()}</div>
      </div>
    </AppShell>
  );
}
