import { FormSheet } from "@/components/student-360/actions";
import { ExamForm } from "./ExamForm";

function todayIstanbul() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date());
}

export function NewExamButton({ studentId }: { studentId: string }) {
  return (
    <FormSheet triggerLabel="Deneme ekle" title="Yeni Deneme">
      {(close) => (
        <div className="p-4">
          <ExamForm studentId={studentId} today={todayIstanbul()} onSaved={close} />
        </div>
      )}
    </FormSheet>
  );
}
