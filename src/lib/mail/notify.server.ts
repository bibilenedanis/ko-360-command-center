import { createNotionClient } from "@/lib/notion/client.server";
import { fetchStudents, fetchSessions } from "@/lib/notion/queries.server";
import { extractTitle, extractDate, extractRelationIds, extractSelect } from "@/lib/notion/transformers";
import { sendMail, layout, esc, appOrigin, mailConfigured } from "./mail.server";

const emailOf = (props: any, name: string): string => (props?.[name]?.type === "email" ? props[name].email ?? "" : "");

/** Rapor paylaşılınca öğrencinin velilerine link gönderir. Gönderilen adres sayısını döner. */
export async function notifyParentsReportShared(reportPage: any, sharePath: string): Promise<number> {
  if (!mailConfigured()) return 0;
  const props = reportPage.properties ?? {};
  const studentId = extractRelationIds(props, "Student")[0];
  if (!studentId) return 0;
  const c = createNotionClient();
  if (!c.ok) return 0;
  const student: any = await c.client.pages.retrieve({ page_id: studentId });
  const studentName = extractTitle(student.properties, "Student") || "Öğrenci";
  const parentIds = extractRelationIds(student.properties, "Parents");
  const title = extractTitle(props, "Report") || "Gelişim raporu";
  const link = appOrigin() + sharePath;
  let sent = 0;
  for (const pid of parentIds) {
    const parent: any = await c.client.pages.retrieve({ page_id: pid });
    const to = emailOf(parent.properties, "Email");
    if (!to) continue;
    const name = extractTitle(parent.properties, "Parent");
    const ok = await sendMail(
      to,
      `${studentName} için yeni rapor: ${title}`,
      `Merhaba ${name},\n\n${studentName} için hazırlanan "${title}" raporu paylaşıldı:\n${link}\n\nKoç360`,
      layout(`${studentName} için yeni rapor`, `<p>Merhaba ${esc(name)},</p><p>${esc(studentName)} için hazırlanan <b>${esc(title)}</b> raporu paylaşıldı.</p><p><a href="${link}" style="display:inline-block;background:#1f3a5f;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none">Raporu görüntüle</a></p>`),
    );
    if (ok) sent++;
  }
  return sent;
}

/** Her sabah: her koça bugünkü görüşmelerinin listesi. Sabah 08:00 (TR) cron ile çağrılır. */
export async function sendDailyCoachDigest(): Promise<{ coaches: number; sessions: number; skipped?: number }> {
  if (!mailConfigured()) return { coaches: 0, sessions: 0 };
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });
  const [st, se] = await Promise.all([fetchStudents(), fetchSessions()]);
  if (!st.ok || !se.ok) throw new Error("Notion okunamadı");
  const studentInfo = new Map<string, { name: string; coach: string }>();
  for (const p of st.data) studentInfo.set(p.id, { name: extractTitle(p.properties, "Student"), coach: emailOf(p.properties, "Koç E-posta").toLowerCase() });
  const byCoach = new Map<string, { time: string; student: string; title: string; type: string }[]>();
  for (const s of se.data) {
    const d = extractDate(s.properties, "Session Date");
    if (!d || new Date(d).toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" }) !== today) continue;
    const info = studentInfo.get(extractRelationIds(s.properties, "Student")[0] ?? "");
    if (!info?.coach) continue;
    const time = d.length > 10 ? new Date(d).toLocaleTimeString("tr-TR", { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit" }) : "Gün içinde";
    const list = byCoach.get(info.coach) ?? [];
    list.push({ time, student: info.name, title: extractTitle(s.properties, "Session"), type: extractSelect(s.properties, "Session Type") ?? "" });
    byCoach.set(info.coach, list);
  }
  let total = 0;
  const { auditExists, logAudit } = await import("@/lib/system/log.server");
  const dayStart = new Date(`${today}T00:00:00+03:00`).toISOString();
  const { createHash } = await import("node:crypto");
  let skipped = 0;
  for (const [coach, list] of byCoach) {
    const coachKey = `${today} koc:${createHash("sha256").update(coach).digest("hex").slice(0, 12)}`;
    // Cron iki kez tetiklenirse aynı koça aynı gün ikinci özet gitmez.
    if (await auditExists("Günlük özet", coachKey, dayStart)) { skipped++; continue; }
    list.sort((a, b) => a.time.localeCompare(b.time));
    total += list.length;
    const rows = list.map((x) => `<li><b>${esc(x.time)}</b> — ${esc(x.student)}${x.title ? ` · ${esc(x.title)}` : ""}</li>`).join("");
    await sendMail(
      coach,
      `Bugün ${list.length} görüşmen var`,
      list.map((x) => `${x.time} — ${x.student} ${x.title}`).join("\n") + `\n\n${appOrigin()}/schedule`,
      layout(`Bugün ${list.length} görüşmen var`, `<ul>${rows}</ul><p><a href="${appOrigin()}/schedule">Takvimi aç</a></p>`),
    ).then(async (ok) => { if (ok) await logAudit("Günlük özet", coachKey, `${list.length} görüşme`); });
  }
  return { coaches: byCoach.size - skipped, sessions: total, skipped };
}

/** Koç programı onaylayınca öğrencinin portal hesabına e-posta. Gönderilen e-posta sayısını döner. */
export async function notifyStudentPlanApproved(studentId: string, weekStart: string, itemCount: number): Promise<number> {
  if (!mailConfigured()) return 0;
  const { clerkClient } = await import("@clerk/tanstack-react-start/server");
  const same = (a: string, b: string) => a.replace(/-/g, "") === b.replace(/-/g, "");
  const res: any = await clerkClient().users.getUserList({ limit: 200 });
  const users = ((res.data ?? res) as any[]).filter((u) => {
    const m = u.publicMetadata ?? {};
    const ids: string[] = Array.isArray(m.studentIds) ? m.studentIds : typeof m.studentId === "string" ? [m.studentId] : [];
    return m.role === "student" && ids.some((id) => same(id, studentId));
  });
  const [y, mo, d] = weekStart.split("-");
  const week = `${d}.${mo}.${y}`;
  const link = appOrigin() + "/ogrenci";
  let sent = 0;
  for (const u of users) {
    const to = u.primaryEmailAddress?.emailAddress;
    if (!to) continue;
    const name = u.firstName || "";
    const ok = await sendMail(
      to,
      `Haftalık programın hazır (${week} haftası)`,
      `Merhaba ${name},\n\nKoçun ${week} haftası için çalışma programını onayladı (${itemCount} madde). Yaptıklarını işaretlemeyi unutma:\n${link}\n\nKoç360`,
      layout("Haftalık programın hazır", `<p>Merhaba ${esc(name)},</p><p>Koçun <b>${esc(week)}</b> haftası için çalışma programını onayladı (${itemCount} madde). Yaptıklarını gün gün işaretlemeyi unutma.</p><p><a href="${link}" style="display:inline-block;background:#1f3a5f;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none">Programımı aç</a></p>`),
    );
    if (ok) sent++;
  }
  return sent;
}
