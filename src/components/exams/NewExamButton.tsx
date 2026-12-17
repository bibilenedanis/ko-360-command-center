import { FormSheet } from "@/components/student-360/actions";
import type { Curriculum } from "@/lib/exams/catalog";
import { ExamForm } from "./ExamForm";

function todayIstanbul() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date());
}

export function NewExamButton({ studentId, curriculum }: { studentId: string; curriculum?: Curriculum }) {
  return (
    <FormSheet triggerLabel="Deneme ekle" title="Yeni Deneme">
      {(close) => (
        <div className="p-4">
          <ExamForm studentId={studentId} curriculum={curriculum} today={todayIstanbul()} onSaved={close} />
        </div>
      )}
    </FormSheet>
  );
}
