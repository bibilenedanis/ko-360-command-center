import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "@tanstack/react-router";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { type Option, GOAL_TYPES, GOAL_STATUSES, PRIORITIES, SPRINT_STATUSES, TASK_STATUSES, TASK_TYPES, ASSESSMENT_TYPES, SESSION_TYPES, SESSION_STATUSES, DELIVERY_METHODS } from "@/lib/ui/options";
import { createGoal, updateGoalStatus, createSprint, updateSprintStatus, createTask, updateTaskStatus, createAssessment, reviewAIRecommendation, createSession, updateSessionStatus } from "@/lib/actions/entities.server";

function useAction() {
  const [pending, setPending] = useState(false);
  const lock = useRef(false); // çift tıklamada ikinci gönderimi engeller (state güncellenmeden önce de)
  const router = useRouter();

  const run = async (fn: () => Promise<unknown>, successMsg: string): Promise<boolean> => {
    if (lock.current) return false;
    lock.current = true;
    setPending(true);
    try {
      await fn();
      toast.success(successMsg);
      void router.invalidate();
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "İşlem başarısız.");
      return false;
    } finally {
      lock.current = false;
      setPending(false);
    }
  };

  return { run, pending };
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <label className="block text-[11px] font-mono font-semibold uppercase tracking-wider text-on-surface-variant mb-1">
        {label}
      </label>
      {children}
    </div>
  );
}

function TextInput({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn("w-full border border-outline-variant bg-surface-lowest px-3 py-2 text-sm text-on-surface", className)}
      {...props}
    />
  );
}

function SelectInput({
  options,
  placeholder,
  className,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & {
  options: Option[];
  placeholder?: string;
}) {
  return (
    <select
      className={cn("w-full border border-outline-variant bg-surface-lowest px-3 py-2 text-sm text-on-surface", className)}
      {...props}
    >
      {placeholder && <option value="">{placeholder}</option>}
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}

export function FormSheet({
  triggerLabel,
  title,
  children,
}: {
  triggerLabel: string;
  title: string;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center gap-1 border border-outline-variant px-3 py-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-on-surface hover:bg-surface-high"
        >
          <span>+</span> {triggerLabel}
        </button>
      </SheetTrigger>
      <SheetContent side="right" className="w-full sm:max-w-md overflow-y-auto bg-surface-lowest">
        <SheetHeader>
          <SheetTitle className="text-[11px] font-mono font-semibold uppercase tracking-wider">{title}</SheetTitle>
        </SheetHeader>
        {children(() => setOpen(false))}
      </SheetContent>
    </Sheet>
  );
}

export function NewGoalButton({ studentId }: { studentId: string }) {
  const { run, pending } = useAction();

  return (
    <FormSheet triggerLabel="Yeni hedef" title="Yeni Hedef">
      {(close) => (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            const ok = await run(async () => {
              await createGoal({
                data: {
                  studentId,
                  title: fd.get("title") as string,
                  goalType: fd.get("goalType") || undefined,
                  priority: fd.get("priority") || undefined,
                  startDate: fd.get("startDate") || undefined,
                  targetDate: fd.get("targetDate") || undefined,
                  targetValue: fd.get("targetValue") ? Number(fd.get("targetValue")) : undefined,
                  unit: fd.get("unit") || undefined,
                  notes: fd.get("notes") || undefined,
                },
              });
            }, "Hedef eklendi.");
            if (ok) close();
          }}
          className="p-4 space-y-4"
        >
          <Field label="Hedef adı *">
            <TextInput name="title" required />
          </Field>
          <Field label="Tür">
            <SelectInput
              name="goalType"
              options={GOAL_TYPES}
              defaultValue=""
              placeholder="Seçiniz"
            />
          </Field>
          <Field label="Öncelik">
            <SelectInput
              name="priority"
              options={PRIORITIES}
              defaultValue=""
              placeholder="Seçiniz"
            />
          </Field>
          <Field label="Başlangıç">
            <TextInput name="startDate" type="date" />
          </Field>
          <Field label="Hedef tarih">
            <TextInput name="targetDate" type="date" />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Hedef değer">
              <TextInput name="targetValue" type="number" step="any" />
            </Field>
            <Field label="Birim">
              <TextInput name="unit" placeholder="ör. net" />
            </Field>
          </div>
          <Field label="Not">
            <textarea
              name="notes"
              className="w-full border border-outline-variant bg-surface-lowest px-3 py-2 text-sm text-on-surface min-h-[80px] resize-y"
            />
          </Field>
          <button
            type="submit"
            disabled={pending}
            className="w-full bg-primary text-on-primary px-4 py-2 text-[11px] font-mono font-semibold uppercase tracking-wider disabled:opacity-50"
          >
            Kaydet
          </button>
        </form>
      )}
    </FormSheet>
  );
}

export function NewSprintButton({
  studentId,
  goals,
}: {
  studentId: string;
  goals: { id: string; title: string }[];
}) {
  const { run, pending } = useAction();
  const goalOptions: Option[] = goals.map((g) => ({ value: g.id, label: g.title }));

  return (
    <FormSheet triggerLabel="Yeni sprint" title="Yeni Sprint">
      {(close) => (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            const ok = await run(async () => {
              await createSprint({
                data: {
                  studentId,
                  title: fd.get("title") as string,
                  startDate: fd.get("startDate") || undefined,
                  endDate: fd.get("endDate") || undefined,
                  focus: fd.get("focus") || undefined,
                  goalId: fd.get("goalId") || undefined,
                  status: (fd.get("status") as string) || "Planned",
                },
              });
            }, "Sprint eklendi.");
            if (ok) close();
          }}
          className="p-4 space-y-4"
        >
          <Field label="Sprint adı *">
            <TextInput name="title" required />
          </Field>
          <Field label="Başlangıç">
            <TextInput name="startDate" type="date" />
          </Field>
          <Field label="Bitiş">
            <TextInput name="endDate" type="date" />
          </Field>
          <Field label="Odak">
            <textarea
              name="focus"
              className="w-full border border-outline-variant bg-surface-lowest px-3 py-2 text-sm text-on-surface min-h-[80px] resize-y"
            />
          </Field>
          <Field label="Bağlı hedef">
            <SelectInput
              name="goalId"
              options={goalOptions}
              defaultValue=""
              placeholder="Seçiniz"
            />
          </Field>
          <Field label="Durum">
            <SelectInput
              name="status"
              options={SPRINT_STATUSES}
              defaultValue="Planned"
            />
          </Field>
          <button
            type="submit"
            disabled={pending}
            className="w-full bg-primary text-on-primary px-4 py-2 text-[11px] font-mono font-semibold uppercase tracking-wider disabled:opacity-50"
          >
            Kaydet
          </button>
        </form>
      )}
    </FormSheet>
  );
}

export function NewTaskButton({
  studentId,
  sprints,
  goals,
}: {
  studentId: string;
  sprints: { id: string; title: string }[];
  goals: { id: string; title: string }[];
}) {
  const { run, pending } = useAction();
  const sprintOptions: Option[] = sprints.map((s) => ({ value: s.id, label: s.title }));
  const goalOptions: Option[] = goals.map((g) => ({ value: g.id, label: g.title }));

  return (
    <FormSheet triggerLabel="Yeni görev" title="Yeni Görev">
      {(close) => (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            const ok = await run(async () => {
              await createTask({
                data: {
                  studentId,
                  title: fd.get("title") as string,
                  dueDate: fd.get("dueDate") || undefined,
                  priority: fd.get("priority") || undefined,
                  taskType: fd.get("taskType") || undefined,
                  sprintId: fd.get("sprintId") || undefined,
                  goalId: fd.get("goalId") || undefined,
                },
              });
            }, "Görev eklendi.");
            if (ok) close();
          }}
          className="p-4 space-y-4"
        >
          <Field label="Görev *">
            <TextInput name="title" required />
          </Field>
          <Field label="Son tarih">
            <TextInput name="dueDate" type="date" />
          </Field>
          <Field label="Öncelik">
            <SelectInput
              name="priority"
              options={PRIORITIES}
              defaultValue=""
              placeholder="Seçiniz"
            />
          </Field>
          <Field label="Tür">
            <SelectInput
              name="taskType"
              options={TASK_TYPES}
              defaultValue=""
              placeholder="Seçiniz"
            />
          </Field>
          <Field label="Sprint">
            <SelectInput
              name="sprintId"
              options={sprintOptions}
              defaultValue=""
              placeholder="Seçiniz"
            />
          </Field>
          <Field label="Hedef">
            <SelectInput
              name="goalId"
              options={goalOptions}
              defaultValue=""
              placeholder="Seçiniz"
            />
          </Field>
          <button
            type="submit"
            disabled={pending}
            className="w-full bg-primary text-on-primary px-4 py-2 text-[11px] font-mono font-semibold uppercase tracking-wider disabled:opacity-50"
          >
            Kaydet
          </button>
        </form>
      )}
    </FormSheet>
  );
}

export function NewAssessmentButton({ studentId }: { studentId: string }) {
  const { run, pending } = useAction();
  const today = new Date().toISOString().split("T")[0];

  return (
    <FormSheet triggerLabel="Değerlendirme ekle" title="Yeni Değerlendirme">
      {(close) => (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            const ok = await run(async () => {
              await createAssessment({
                data: {
                  studentId,
                  title: fd.get("title") as string,
                  assessmentType: fd.get("assessmentType") || undefined,
                  date: fd.get("date") || undefined,
                  score: fd.get("score") ? Number(fd.get("score")) : undefined,
                  maxScore: fd.get("maxScore") ? Number(fd.get("maxScore")) : undefined,
                  result: fd.get("result") || undefined,
                  notes: fd.get("notes") || undefined,
                },
              });
            }, "Değerlendirme eklendi.");
            if (ok) close();
          }}
          className="p-4 space-y-4"
        >
          <Field label="Değerlendirme adı *">
            <TextInput name="title" placeholder="Ör. LGS Deneme 3" required />
          </Field>
          <Field label="Tür">
            <SelectInput
              name="assessmentType"
              options={ASSESSMENT_TYPES}
              defaultValue=""
              placeholder="Seçiniz"
            />
          </Field>
          <Field label="Tarih">
            <TextInput name="date" type="date" defaultValue={today} />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Puan">
              <TextInput name="score" type="number" step="any" />
            </Field>
            <Field label="En yüksek puan">
              <TextInput name="maxScore" type="number" step="any" />
            </Field>
          </div>
          <Field label="Sonuç">
            <TextInput name="result" />
          </Field>
          <Field label="Not">
            <textarea
              name="notes"
              className="w-full border border-outline-variant bg-surface-lowest px-3 py-2 text-sm text-on-surface min-h-[80px] resize-y"
            />
          </Field>
          <button
            type="submit"
            disabled={pending}
            className="w-full bg-primary text-on-primary px-4 py-2 text-[11px] font-mono font-semibold uppercase tracking-wider disabled:opacity-50"
          >
            Kaydet
          </button>
        </form>
      )}
    </FormSheet>
  );
}

export function NewSessionButton({
  studentId,
  students,
  label = "Görüşme planla",
}: {
  studentId?: string;
  students?: { id: string; name: string }[];
  label?: string;
}) {
  const { run, pending } = useAction();
  const today = new Date().toISOString().split("T")[0];
  const studentOptions: Option[] = (students || []).map((s) => ({ value: s.id, label: s.name }));
  const showStudentSelect = !studentId;

  return (
    <FormSheet triggerLabel={label} title="Yeni Görüşme">
      {(close) => (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            const date = fd.get("date") as string;
            const time = fd.get("time") as string;
            const ok = await run(async () => {
              await createSession({
                data: {
                  studentId: (fd.get("studentId") as string) || studentId!,
                  date: `${date}T${time}:00+03:00`,
                  sessionType: fd.get("sessionType") || "Regular Coaching",
                  deliveryMethod: fd.get("deliveryMethod") || "Online",
                  durationMinutes: fd.get("durationMinutes") ? Number(fd.get("durationMinutes")) : 45,
                  title: fd.get("title") || undefined,
                },
              });
            }, "Görüşme planlandı.");
            if (ok) close();
          }}
          className="p-4 space-y-4"
        >
          {showStudentSelect && (
            <Field label="Öğrenci *">
              <SelectInput
                name="studentId"
                options={studentOptions}
                defaultValue=""
                placeholder="Seçiniz"
                required
              />
            </Field>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Field label="Tarih *">
              <TextInput name="date" type="date" defaultValue={today} required />
            </Field>
            <Field label="Saat *">
              <TextInput name="time" type="time" defaultValue="16:00" required />
            </Field>
          </div>
          <Field label="Tür">
            <SelectInput
              name="sessionType"
              options={SESSION_TYPES}
              defaultValue="Regular Coaching"
            />
          </Field>
          <Field label="Yöntem">
            <SelectInput
              name="deliveryMethod"
              options={DELIVERY_METHODS}
              defaultValue="Online"
            />
          </Field>
          <Field label="Süre (dk)">
            <TextInput name="durationMinutes" type="number" defaultValue="45" />
          </Field>
          <Field label="Başlık">
            <TextInput name="title" />
          </Field>
          <button
            type="submit"
            disabled={pending}
            className="w-full bg-primary text-on-primary px-4 py-2 text-[11px] font-mono font-semibold uppercase tracking-wider disabled:opacity-50"
          >
            Planla
          </button>
        </form>
      )}
    </FormSheet>
  );
}

function StatusSelect({
  options,
  value,
  onChange,
  disabled,
}: {
  options: Option[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const allOptions = options.some((o) => o.value === value) ? options : [...options, { value, label: value }];
  return (
    <select
      className="border border-outline-variant bg-surface-lowest px-2 py-1 text-[11px] font-mono uppercase tracking-wider text-on-surface"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
    >
      {allOptions.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}

export function GoalStatusSelect({ goalId, value }: { goalId: string; value: string | null }) {
  const { run } = useAction();
  const [local, setLocal] = useState(value ?? "");
  useEffect(() => setLocal(value ?? ""), [value]);
  return (
    <span onClick={(e) => e.stopPropagation()}>
      <StatusSelect
        options={GOAL_STATUSES}
        value={local}
        onChange={async (status) => {
          const prev = local;
          setLocal(status);
          const ok = await run(() => updateGoalStatus({ data: { goalId, status } }), "Durum güncellendi.");
          if (!ok) setLocal(prev);
        }}
      />
    </span>
  );
}

export function SprintStatusSelect({ sprintId, value }: { sprintId: string; value: string | null }) {
  const { run } = useAction();
  const [local, setLocal] = useState(value ?? "");
  useEffect(() => setLocal(value ?? ""), [value]);
  return (
    <span onClick={(e) => e.stopPropagation()}>
      <StatusSelect
        options={SPRINT_STATUSES}
        value={local}
        onChange={async (status) => {
          const prev = local;
          setLocal(status);
          const ok = await run(() => updateSprintStatus({ data: { sprintId, status } }), "Durum güncellendi.");
          if (!ok) setLocal(prev);
        }}
      />
    </span>
  );
}

export function TaskStatusSelect({ taskId, value }: { taskId: string; value: string | null }) {
  const { run } = useAction();
  const [local, setLocal] = useState(value ?? "");
  useEffect(() => setLocal(value ?? ""), [value]);
  return (
    <span onClick={(e) => e.stopPropagation()}>
      <StatusSelect
        options={TASK_STATUSES}
        value={local}
        onChange={async (status) => {
          const prev = local;
          setLocal(status);
          const ok = await run(() => updateTaskStatus({ data: { taskId, status } }), "Durum güncellendi.");
          if (!ok) setLocal(prev);
        }}
      />
    </span>
  );
}

export function SessionStatusSelect({ sessionId, value }: { sessionId: string; value: string | null }) {
  const { run } = useAction();
  const [local, setLocal] = useState(value ?? "");
  useEffect(() => setLocal(value ?? ""), [value]);
  return (
    <span onClick={(e) => e.stopPropagation()}>
      <StatusSelect
        options={SESSION_STATUSES}
        value={local}
        onChange={async (status) => {
          const prev = local;
          setLocal(status);
          const ok = await run(() => updateSessionStatus({ data: { sessionId, status } }), "Durum güncellendi.");
          if (!ok) setLocal(prev);
        }}
      />
    </span>
  );
}

export function TaskCompleteButton({ taskId, done }: { taskId: string; done: boolean }) {
  const { run } = useAction();
  const [local, setLocal] = useState(done);
  useEffect(() => setLocal(done), [done]);
  return (
    <button
      type="button"
      onClick={async (e) => {
        e.stopPropagation();
        const next = !local;
        setLocal(next);
        const ok = await run(
          () => updateTaskStatus({ data: { taskId, status: next ? "Done" : "To Do" } }),
          next ? "Görev tamamlandı." : "Görev yeniden açıldı.",
        );
        if (!ok) setLocal(!next);
      }}
      className={cn(
        "h-5 w-5 shrink-0 flex items-center justify-center border border-outline-variant rounded text-[11px] font-mono",
        local ? "bg-primary text-on-primary" : "bg-surface-lowest text-on-surface-variant",
      )}
      aria-label={local ? "Yeniden aç" : "Tamamlandı olarak işaretle"}
      aria-pressed={local}
    >
      {local && "✓"}
    </button>
  );
}

export function AIReviewActions({ recommendationId, title }: { recommendationId: string; title: string }) {
  const { run, pending } = useAction();
  const [showAcceptDetail, setShowAcceptDetail] = useState(false);
  const [createTask, setCreateTask] = useState(true);
  const [taskTitle, setTaskTitle] = useState(title);
  const [dueDate, setDueDate] = useState("");

  const handleAccept = async () => {
    await run(async () => {
      await reviewAIRecommendation({
        data: {
          recommendationId,
          decision: "Accepted",
          createTask,
          taskTitle: createTask ? taskTitle : undefined,
          dueDate: createTask && dueDate ? dueDate : undefined,
        },
      });
    }, `Öneri kabul edildi.${createTask ? " Görev oluşturuldu." : ""}`);
    setShowAcceptDetail(false);
  };

  const handleReject = async () => {
    if (!window.confirm("Bu öneri reddedilsin mi?")) return;
    await run(async () => {
      await reviewAIRecommendation({ data: { recommendationId, decision: "Rejected" } });
    }, "Öneri reddedildi.");
  };

  return (
    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
      <button
        onClick={() => setShowAcceptDetail(true)}
        disabled={pending}
        className="bg-primary text-on-primary px-2 py-1 text-[10px] font-mono font-semibold uppercase tracking-wider rounded disabled:opacity-50"
      >
        Kabul et
      </button>
      <button
        onClick={handleReject}
        disabled={pending}
        className="inline-flex items-center gap-1 border border-outline-variant px-2 py-1 text-[10px] font-mono font-semibold uppercase tracking-wider text-on-surface hover:bg-surface-high disabled:opacity-50"
      >
        Reddet
      </button>
      {showAcceptDetail && (
        <div className="absolute z-10 mt-2 p-3 bg-surface-lowest border border-outline-variant rounded shadow-lg min-w-[280px]">
          <label className="flex items-center gap-2 text-sm text-on-surface">
            <input
              type="checkbox"
              checked={createTask}
              onChange={(e) => setCreateTask(e.target.checked)}
              className="h-4 w-4"
            />
            Göreve çevir
          </label>
          {createTask && (
            <div className="mt-2 space-y-2">
              <input
                type="text"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                className="w-full border border-outline-variant bg-surface-lowest px-2 py-1 text-sm text-on-surface"
                placeholder="Görev başlığı"
              />
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full border border-outline-variant bg-surface-lowest px-2 py-1 text-sm text-on-surface"
              />
            </div>
          )}
          <button
            onClick={handleAccept}
            disabled={pending}
            className="mt-2 w-full bg-primary text-on-primary px-2 py-1 text-[10px] font-mono font-semibold uppercase tracking-wider disabled:opacity-50"
          >
            Onayla
          </button>
        </div>
      )}
    </div>
  );
}