import { fetchStudents } from "@/lib/notion/queries.server";
import { transformStudentToListItem } from "@/lib/notion/transformers";
import { requireStaff } from "@/lib/actions/access.server";
import type { StudentListItem } from "@/types/koc360";
import { getCurrentUser } from "@/lib/auth/session.server";
import { filterStudentsForUser } from "@/lib/auth/scope";

export interface StudentsData {
  students: StudentListItem[];
  source: "notion";
}

function attentionRank(student: StudentListItem): number {
  if (student.attentionStatus === "Critical") return 0;
  if (student.attentionStatus === "Attention") return 1;
  return 2;
}

export async function getStudentsData(): Promise<StudentsData> {
  const user = await requireStaff(); // öğrenci/veli koç verisine erişemez; kendi panelleri /ogrenci, /veli-paneli
  const result = await fetchStudents();

  if (!result.ok) {
    throw new Error(`Öğrenciler yüklenemedi: ${result.message}`);
  }

  const filteredPages = filterStudentsForUser(result.data, user);

  const students = filteredPages
    .map(transformStudentToListItem)
    .sort(
      (a, b) =>
        attentionRank(a) - attentionRank(b) ||
        a.name.localeCompare(b.name, "tr"),
    );

  return {
    students,
    source: "notion",
  };
}
