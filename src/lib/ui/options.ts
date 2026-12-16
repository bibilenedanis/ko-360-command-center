// Notion seçenek değerleri İngilizce kalır; arayüzde Türkçe etiket gösterilir.
export type Option = { value: string; label: string };

export const GOAL_TYPES: Option[] = [
  { value: "Academic", label: "Akademik" },
  { value: "Exam", label: "Sınav" },
  { value: "Study Habit", label: "Çalışma Alışkanlığı" },
  { value: "Attendance", label: "Devamlılık" },
  { value: "Personal Development", label: "Kişisel Gelişim" },
  { value: "Other", label: "Diğer" },
];
export const GOAL_STATUSES: Option[] = [
  { value: "Not Started", label: "Başlamadı" },
  { value: "In Progress", label: "Devam Ediyor" },
  { value: "At Risk", label: "Risk Altında" },
  { value: "Achieved", label: "Ulaşıldı" },
  { value: "Cancelled", label: "İptal" },
];
export const PRIORITIES: Option[] = [
  { value: "Low", label: "Düşük" },
  { value: "Medium", label: "Orta" },
  { value: "High", label: "Yüksek" },
  { value: "Critical", label: "Kritik" },
];
export const SPRINT_STATUSES: Option[] = [
  { value: "Planned", label: "Planlandı" },
  { value: "Active", label: "Aktif" },
  { value: "Completed", label: "Tamamlandı" },
  { value: "Cancelled", label: "İptal" },
];
export const TASK_STATUSES: Option[] = [
  { value: "To Do", label: "Yapılacak" },
  { value: "In Progress", label: "Devam Ediyor" },
  { value: "Blocked", label: "Engelli" },
  { value: "Done", label: "Tamamlandı" },
  { value: "Cancelled", label: "İptal" },
];
export const TASK_TYPES: Option[] = [
  { value: "Coaching", label: "Koçluk" },
  { value: "Follow-up", label: "Takip" },
  { value: "Assessment", label: "Değerlendirme" },
  { value: "Planning", label: "Planlama" },
  { value: "Reporting", label: "Raporlama" },
  { value: "Administrative", label: "İdari" },
  { value: "Parent Communication", label: "Veli İletişimi" },
  { value: "Other", label: "Diğer" },
];
export const ASSESSMENT_TYPES: Option[] = [
  { value: "Diagnostic", label: "Tanılama" },
  { value: "Mock Exam", label: "Deneme Sınavı" },
  { value: "Practice Test", label: "Alıştırma Testi" },
  { value: "Academic", label: "Akademik" },
  { value: "Coaching", label: "Koçluk" },
  { value: "Other", label: "Diğer" },
];
export const SESSION_TYPES: Option[] = [
  { value: "Regular Coaching", label: "Düzenli Koçluk" },
  { value: "Check-in", label: "Kısa Kontrol" },
  { value: "Assessment Review", label: "Değerlendirme Gözden Geçirme" },
  { value: "Planning", label: "Planlama" },
  { value: "Parent Meeting", label: "Veli Görüşmesi" },
  { value: "Emergency", label: "Acil" },
  { value: "Other", label: "Diğer" },
];
export const SESSION_STATUSES: Option[] = [
  { value: "Scheduled", label: "Planlandı" },
  { value: "Completed", label: "Tamamlandı" },
  { value: "Cancelled", label: "İptal" },
  { value: "No Show", label: "Katılmadı" },
  { value: "Rescheduled", label: "Ertelendi" },
];
export const DELIVERY_METHODS: Option[] = [
  { value: "Online", label: "Çevrim içi" },
  { value: "In Person", label: "Yüz yüze" },
  { value: "Phone", label: "Telefon" },
];
export const REPORT_TYPES: Option[] = [
  { value: "Weekly", label: "Haftalık" },
  { value: "Monthly", label: "Aylık" },
  { value: "Assessment", label: "Değerlendirme" },
  { value: "Progress", label: "Gelişim" },
  { value: "Parent", label: "Veli" },
  { value: "Final", label: "Dönem Sonu" },
  { value: "Other", label: "Diğer" },
];
export const REPORT_STATUSES: Option[] = [
  { value: "Draft", label: "Taslak" },
  { value: "Ready", label: "Onaylandı" },
  { value: "Shared", label: "Paylaşıldı" },
  { value: "Archived", label: "Arşiv" },
];
export const AI_REVIEW_STATUSES: Option[] = [
  { value: "Pending Review", label: "İnceleme Bekliyor" },
  { value: "Accepted", label: "Kabul Edildi" },
  { value: "Rejected", label: "Reddedildi" },
  { value: "Implemented", label: "Uygulandı" },
];

export function labelOf(options: Option[], value: string | null | undefined): string {
  if (!value) return "—";
  return options.find((o) => o.value === value)?.label ?? value;
}
export function values(options: Option[]): string[] {
  return options.map((o) => o.value);
}
