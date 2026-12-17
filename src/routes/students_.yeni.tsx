import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useState, FormEvent } from "react";
import { firstClick } from "@/lib/ui/double-submit";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell/AppShell";
import { getStudentFormOptions, createStudent, type StudentFormOptions } from "@/lib/students/create.server";
import { Icon } from "@/components/icon";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/students_/yeni")({
  loader: async () => {
    return await getStudentFormOptions();
  },
  head: () => ({
    meta: [
      { title: "Yeni öğrenci — Koç360" },
      { name: "description", content: "Koç360'ta yeni öğrenci ve veli ekleyin." },
      { property: "og:title", content: "Yeni öğrenci — Koç360" },
      { property: "og:description", content: "Koç360'ta yeni öğrenci ve veli ekleyin." },
    ],
  }),
  component: YeniOgrenciPage,
});

function YeniOgrenciPage() {
  const formOptions = Route.useLoaderData() as StudentFormOptions;
  const router = useRouter();

  const [kvkkInformed, setKvkkInformed] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    studentId: "",
    studentEmail: "",
    educationLevel: "",
    examTrack: "",
    grade: "",
    startDate: new Date().toISOString().split("T")[0],
    status: "",
    coachEmail: "" as string | null,
    parentName: "",
    parentEmail: "",
    parentPhone: "",
  });

  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target;
    if (name === "coachEmail" && formOptions.role === "coach") return;
    setFormData((prev) => ({ ...prev, [name]: type === "checkbox" ? (e.target as HTMLInputElement).checked : value }));
    if (error) setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting || !firstClick("ogrenci-olustur")) return;
    setError(null);
    setIsSubmitting(true);

    try {
      const payload = {
        name: formData.name,
        studentId: formData.studentId || undefined,
        email: formData.studentEmail || undefined,
        educationLevel: formData.educationLevel || undefined,
        examTrack: formData.examTrack || undefined,
        grade: formData.grade || undefined,
        startDate: formData.startDate || undefined,
        status: formData.status || undefined,
        coachEmail: formOptions.role === "admin" ? (formData.coachEmail || null) : null,
        parent: formData.parentName
          ? {
              name: formData.parentName,
              email: formData.parentEmail || undefined,
              phone: formData.parentPhone || undefined,
            }
          : null,
      };

      const result = await createStudent({ data: payload });
      if (result.warning) toast.warning(result.warning);
      await router.invalidate();
      await router.navigate({ to: "/students/$studentId", params: { studentId: result.id } });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bir hata oluştu.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderSelect = (
    name: keyof typeof formData,
    options: string[],
    label: string,
    required = false,
  ) => {
    const showSelect = options.length > 0;
    return (
      <div className="space-y-1.5">
        <label htmlFor={name} className="block text-sm font-medium text-foreground">
          {label} {required && <span className="text-red-500">*</span>}
        </label>
        {showSelect ? (
          <select
            id={name}
            name={name}
            value={formData[name] ?? ""}
            onChange={handleChange}
            className="w-full rounded-lg border border-outline-variant bg-surface-lowest px-4 py-2.5 text-sm text-foreground placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-colors"
          >
            <option value="">Seçiniz</option>
            {options.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        ) : (
          <input
            type="text"
            id={name}
            name={name}
            value={formData[name] ?? ""}
            onChange={handleChange}
            className="w-full rounded-lg border border-outline-variant bg-surface-lowest px-4 py-2.5 text-sm text-foreground placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-colors"
            placeholder="Serbest metin girin"
          />
        )}
      </div>
    );
  };

  return (
    <AppShell>
      <div className="max-w-3xl mx-auto space-y-8">
        <header>
          <Link
            to="/students"
            search={{ filter: "all" }}
            className="inline-flex items-center gap-2 text-sm text-secondary hover:text-foreground transition-colors mb-4"
          >
            <Icon name="chevron_left" className="text-[18px]" />
            Geri
          </Link>
          <h1 className="text-3xl font-extrabold tracking-tight text-foreground">Yeni öğrenci</h1>
          <p className="mt-1 text-sm text-secondary">Öğrenci ve veli bilgilerini girin.</p>
        </header>

        <form onSubmit={handleSubmit} className="space-y-6" noValidate>
          {error && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-600 dark:text-red-400" role="alert">
              {error}
            </div>
          )}

          <section className="space-y-6 rounded-xl border border-outline-variant bg-surface-lowest p-6">
            <h2 className="text-lg font-semibold text-foreground">Öğrenci Bilgileri</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <label htmlFor="name" className="block text-sm font-medium text-foreground">
                  Ad Soyad <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  id="name"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  required
                  minLength={2}
                  className="w-full rounded-lg border border-outline-variant bg-surface-lowest px-4 py-2.5 text-sm text-foreground placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-colors"
                  placeholder="Örn: Ahmet Yılmaz"
                  autoFocus
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="studentEmail" className="block text-sm font-medium text-foreground">
                  Öğrenci e-postası
                </label>
                <input
                  type="email"
                  id="studentEmail"
                  name="studentEmail"
                  value={formData.studentEmail}
                  onChange={handleChange}
                  className="w-full rounded-lg border border-outline-variant bg-surface-lowest px-4 py-2.5 text-sm text-foreground placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-colors"
                  placeholder="ogrenci@ornek.com"
                />
                <p className="text-[11px] text-on-surface-variant">Öğrenci paneli daveti bu adrese gider.</p>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="studentId" className="block text-sm font-medium text-foreground">
                  Öğrenci No
                </label>
                <input
                  type="text"
                  id="studentId"
                  name="studentId"
                  value={formData.studentId}
                  onChange={handleChange}
                  className="w-full rounded-lg border border-outline-variant bg-surface-lowest px-4 py-2.5 text-sm text-foreground placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-colors"
                  placeholder="Örn: 2024001"
                />
              </div>

              {renderSelect("educationLevel", formOptions.educationLevels, "Eğitim Seviyesi")}
              {renderSelect("examTrack", formOptions.examTracks, "Sınav Hedefi (Exam Track)")}

              <div className="space-y-1.5">
                <label htmlFor="grade" className="block text-sm font-medium text-foreground">
                  Sınıf {formOptions.gradeIsNumber ? "(sayı)" : ""}
                </label>
                {formOptions.grades.length > 0 ? (
                  <select
                    id="grade"
                    name="grade"
                    value={formData.grade}
                    onChange={handleChange}
                    className="w-full rounded-lg border border-outline-variant bg-surface-lowest px-4 py-2.5 text-sm text-foreground placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-colors"
                  >
                    <option value="">Seçiniz</option>
                    {formOptions.grades.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type={formOptions.gradeIsNumber ? "number" : "text"}
                    id="grade"
                    name="grade"
                    value={formData.grade}
                    onChange={handleChange}
                    className="w-full rounded-lg border border-outline-variant bg-surface-lowest px-4 py-2.5 text-sm text-foreground placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-colors"
                    placeholder={formOptions.gradeIsNumber ? "Örn: 11" : "Serbest metin girin"}
                  />
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="startDate" className="block text-sm font-medium text-foreground">
                  Başlangıç Tarihi
                </label>
                <input
                  type="date"
                  id="startDate"
                  name="startDate"
                  value={formData.startDate}
                  onChange={handleChange}
                  className="w-full rounded-lg border border-outline-variant bg-surface-lowest px-4 py-2.5 text-sm text-foreground placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-colors"
                />
              </div>

              {renderSelect("status", formOptions.statuses, "Durum")}

              {formOptions.role === "admin" && (
                <div className="space-y-1.5">
                  <label htmlFor="coachEmail" className="block text-sm font-medium text-foreground">
                    Koç
                  </label>
                  <select
                    id="coachEmail"
                    name="coachEmail"
                    value={formData.coachEmail ?? ""}
                    onChange={(e) => setFormData((prev) => ({ ...prev, coachEmail: e.target.value || null }))}
                    className="w-full rounded-lg border border-outline-variant bg-surface-lowest px-4 py-2.5 text-sm text-foreground placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-colors"
                  >
                    <option value="">Atanmamış</option>
                    {formOptions.coaches.map((c) => (
                      <option key={c.email} value={c.email}>
                        {c.name} ({c.email})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {formOptions.role === "coach" && (
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-foreground">Koç</label>
                  <div className="rounded-lg border border-outline-variant bg-surface-high px-4 py-2.5 text-sm text-foreground">
                    {formOptions.coaches.find((c) => c.email === formOptions.coaches[0]?.email)?.name ?? "Siz"}
                    ({user?.email ?? "Siz"})
                  </div>
                </div>
              )}
            </div>
          </section>

          <section className="space-y-6 rounded-xl border border-outline-variant bg-surface-lowest p-6">
            <h2 className="text-lg font-semibold text-foreground">Veli Bilgileri <span className="text-sm font-normal text-secondary">(isteğe bağlı)</span></h2>
            <p className="text-sm text-secondary">Veli adı girilirse veli kaydı oluşturulur ve öğrenciye bağlanır.</p>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label htmlFor="parentName" className="block text-sm font-medium text-foreground">
                  Veli Ad Soyad
                </label>
                <input
                  type="text"
                  id="parentName"
                  name="parentName"
                  value={formData.parentName}
                  onChange={handleChange}
                  className="w-full rounded-lg border border-outline-variant bg-surface-lowest px-4 py-2.5 text-sm text-foreground placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-colors"
                  placeholder="Örn: Ayşe Yılmaz"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="parentEmail" className="block text-sm font-medium text-foreground">
                  E-posta
                </label>
                <input
                  type="email"
                  id="parentEmail"
                  name="parentEmail"
                  value={formData.parentEmail}
                  onChange={handleChange}
                  className="w-full rounded-lg border border-outline-variant bg-surface-lowest px-4 py-2.5 text-sm text-foreground placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-colors"
                  placeholder="veli@ornek.com"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="parentPhone" className="block text-sm font-medium text-foreground">
                  Telefon
                </label>
                <input
                  type="tel"
                  id="parentPhone"
                  name="parentPhone"
                  value={formData.parentPhone}
                  onChange={handleChange}
                  className="w-full rounded-lg border border-outline-variant bg-surface-lowest px-4 py-2.5 text-sm text-foreground placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-colors"
                  placeholder="05XX XXX XX XX"
                />
              </div>
            </div>
          </section>

          <label className="flex items-start gap-2 text-xs text-secondary">
            <input type="checkbox" checked={kvkkInformed} onChange={(e) => setKvkkInformed(e.target.checked)} className="mt-0.5" />
            <span>Veli, <Link to="/kvkk" target="_blank" className="underline">KVKK aydınlatma metni</Link> hakkında bilgilendirildi.</span>
          </label>

          <div className="flex justify-end gap-3">
            <Link
              to="/students"
            search={{ filter: "all" }}
              className="rounded-lg border border-outline-variant bg-surface-lowest px-6 py-2.5 text-sm font-medium text-foreground hover:bg-surface-high transition-colors"
            >
              İptal
            </Link>
            <button
              type="submit"
              disabled={isSubmitting || !formData.name.trim().length || !kvkkInformed}
              className={cn(
                "rounded-lg px-6 py-2.5 text-sm font-mono font-semibold uppercase tracking-wide transition-opacity",
                "bg-primary text-primary-foreground hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed",
              )}
            >
              {isSubmitting ? "Kaydediliyor…" : "Kaydet"}
            </button>
          </div>
        </form>
      </div>
    </AppShell>
  );
}

// User email for coach display - we need to get it from session
// Since this is a client component, we'll use a workaround
function getUserEmail(): string {
  return "";
}

const user = { email: getUserEmail() };
