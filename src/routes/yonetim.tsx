import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { AppShell } from "@/components/app-shell/AppShell";
import { Icon } from "@/components/icon";
import { listCoachData, inviteCoach, revokeInvitation, assignCoach, type CoachListData } from "@/lib/admin/coaches.server";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/yonetim")({
  loader: async () => {
    return await listCoachData();
  },
  head: () => ({
    meta: [
      { title: "Yönetim — Koç360" },
      { name: "description", content: "Koç360 yönetim paneli: koçları, davetleri ve öğrenci atamalarını yönetin." },
      { property: "og:title", content: "Yönetim — Koç360" },
      { property: "og:description", content: "Koç360 yönetim paneli: koçları, davetleri ve öğrenci atamalarını yönetin." },
    ],
  }),
  component: YonetimPage,
});

function YonetimPage() {
  const data = Route.useLoaderData() as CoachListData;
  const { coaches, invitations, students } = data;
  const router = useRouter();

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteSuccess, setInviteSuccess] = useState<string | null>(null);
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteError(null);
    setInviteSuccess(null);

    try {
      await inviteCoach({ data: { email: inviteEmail.trim() } });
      setInviteSuccess("Davet gönderildi.");
      setInviteEmail("");
      await router.invalidate();
    } catch (error) {
      setInviteError(error instanceof Error ? error.message : "Davet gönderilemedi.");
    }
  };

  const handleRevoke = async (invitationId: string) => {
    setInviteError(null);
    setInviteSuccess(null);

    try {
      await revokeInvitation({ data: { invitationId } });
      setInviteSuccess("Davet geri alındı.");
      await router.invalidate();
    } catch (error) {
      setInviteError(error instanceof Error ? error.message : "Davet geri alınamadı.");
    }
  };

  const handleAssign = async (studentId: string, coachEmail: string | null) => {
    setRowErrors((prev) => ({ ...prev, [studentId]: "" }));

    try {
      await assignCoach({ data: { studentId, coachEmail } });
      await router.invalidate();
    } catch (error) {
      setRowErrors((prev) => ({ ...prev, [studentId]: error instanceof Error ? error.message : "Atama yapılamadı." }));
    }
  };

  const coachOptions = [
    { value: "", label: "Atanmamış" },
    ...coaches.map((c) => ({ value: c.email, label: `${c.name} (${c.email})` })),
  ];

  return (
    <AppShell>
      <div className="space-y-8">
        <header>
          <h1 className="text-3xl font-extrabold tracking-tight text-foreground">Yönetim</h1>
          <p className="mt-1 text-sm text-secondary">Koçları, davetleri ve öğrenci atamalarını yönetin.</p>
        </header>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-foreground">Koçlar</h2>
          {coaches.length === 0 ? (
            <div className="rounded-lg border border-outline-variant bg-surface-lowest p-6 text-center text-secondary">
              Henüz koç yok.
            </div>
          ) : (
            <>
            <div className="hidden md:block rounded-lg border border-outline-variant bg-surface-lowest overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-surface-high">
                  <tr>
                    <th className="text-left px-4 py-3 font-mono font-semibold uppercase text-[10px] text-secondary">Ad</th>
                    <th className="text-left px-4 py-3 font-mono font-semibold uppercase text-[10px] text-secondary">E-posta</th>
                    <th className="text-left px-4 py-3 font-mono font-semibold uppercase text-[10px] text-secondary">Atanmış öğrenci</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {coaches.map((coach) => {
                    const assignedCount = students.filter((s) => s.coachEmail === coach.email).length;
                    return (
                      <tr key={coach.id} className="hover:bg-surface-high transition-colors">
                        <td className="px-4 py-3 text-foreground">{coach.name}</td>
                        <td className="px-4 py-3 font-mono text-secondary">{coach.email}</td>
                        <td className="px-4 py-3 text-secondary">{assignedCount}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <ul className="md:hidden space-y-2">
              {coaches.map((coach) => {
                const assignedCount = students.filter((s) => s.coachEmail === coach.email).length;
                return (
                  <li key={coach.id} className="rounded-lg border border-outline-variant bg-surface-lowest p-4">
                    <p className="font-medium text-foreground">{coach.name}</p>
                    <p className="font-mono text-xs text-secondary break-all">{coach.email}</p>
                    <p className="mt-1 text-sm text-secondary">Atanmış öğrenci: {assignedCount}</p>
                  </li>
                );
              })}
            </ul>
            </>
          )}
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-foreground">Koç davet et</h2>

          <form onSubmit={handleInvite} className="flex flex-col sm:flex-row gap-3 max-w-md">
            <label htmlFor="invite-email" className="sr-only">E-posta</label>
            <input
              id="invite-email"
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="koç@ornek.com"
              className="flex-1 rounded-md border border-outline-variant bg-surface-lowest px-3 py-2 text-sm text-foreground placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
              required
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Davet gönder
            </button>
          </form>

          {inviteError && (
            <div className="rounded-md bg-destructive/10 border border-destructive/20 p-3 text-sm text-destructive" role="alert">
              {inviteError}
            </div>
          )}
          {inviteSuccess && (
            <div className="rounded-md bg-green-500/10 border border-green-500/20 p-3 text-sm text-green-500" role="status">
              {inviteSuccess}
            </div>
          )}

          <h3 className="text-lg font-medium text-foreground">Bekleyen davetler</h3>
          {invitations.length === 0 ? (
            <div className="rounded-lg border border-outline-variant bg-surface-lowest p-6 text-center text-secondary">
              Bekleyen davet yok.
            </div>
          ) : (
            <>
            <div className="hidden md:block rounded-lg border border-outline-variant bg-surface-lowest overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-surface-high">
                  <tr>
                    <th className="text-left px-4 py-3 font-mono font-semibold uppercase text-[10px] text-secondary">E-posta</th>
                    <th className="text-left px-4 py-3 font-mono font-semibold uppercase text-[10px] text-secondary">Oluşturulma</th>
                    <th className="text-left px-4 py-3 font-mono font-semibold uppercase text-[10px] text-secondary"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {invitations.map((inv) => (
                    <tr key={inv.id} className="hover:bg-surface-high transition-colors">
                      <td className="px-4 py-3 font-mono text-foreground">{inv.email}</td>
                      <td className="px-4 py-3 text-secondary font-mono">
                        {new Date(inv.createdAt).toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" })}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => handleRevoke(inv.id)}
                          className="text-sm text-destructive hover:underline"
                        >
                          Geri al
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="md:hidden space-y-2">
              {invitations.map((inv) => (
                <li key={inv.id} className="rounded-lg border border-outline-variant bg-surface-lowest p-4 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono text-sm text-foreground break-all">{inv.email}</p>
                    <p className="text-xs text-secondary font-mono">
                      {new Date(inv.createdAt).toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" })}
                    </p>
                  </div>
                  <button onClick={() => handleRevoke(inv.id)} className="shrink-0 text-sm text-destructive hover:underline">
                    Geri al
                  </button>
                </li>
              ))}
            </ul>
            </>
          )}
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-foreground">Öğrenci atama</h2>
          {students.length === 0 ? (
            <div className="rounded-lg border border-outline-variant bg-surface-lowest p-6 text-center text-secondary">
              Henüz öğrenci yok.
            </div>
          ) : (
            <>
            <div className="hidden md:block rounded-lg border border-outline-variant bg-surface-lowest overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-surface-high">
                  <tr>
                    <th className="text-left px-4 py-3 font-mono font-semibold uppercase text-[10px] text-secondary">Öğrenci</th>
                    <th className="text-left px-4 py-3 font-mono font-semibold uppercase text-[10px] text-secondary">Mevcut koç</th>
                    <th className="text-left px-4 py-3 font-mono font-semibold uppercase text-[10px] text-secondary">Yeni koç</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {students.map((student) => {
                    const currentCoach = coaches.find((c) => c.email === student.coachEmail);
                    const error = rowErrors[student.id];
                    return (
                      <tr key={student.id} className="hover:bg-surface-high transition-colors">
                        <td className="px-4 py-3 text-foreground">{student.name}</td>
                        <td className="px-4 py-3 text-secondary">
                          {currentCoach ? `${currentCoach.name} (${currentCoach.email})` : "Atanmamış"}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <select
                              value={student.coachEmail ?? ""}
                              onChange={(e) => handleAssign(student.id, e.target.value || null)}
                              className="flex-1 min-w-[200px] rounded-md border border-outline-variant bg-surface-lowest px-3 py-1.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                            >
                              {coachOptions.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                            {error && (
                              <Icon name="error" className="text-destructive text-[18px] shrink-0" />
                            )}
                          </div>
                          {error && (
                            <p className="mt-1 text-xs text-destructive">{error}</p>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <ul className="md:hidden space-y-2">
              {students.map((student) => {
                const currentCoach = coaches.find((c) => c.email === student.coachEmail);
                const error = rowErrors[student.id];
                return (
                  <li key={student.id} className="rounded-lg border border-outline-variant bg-surface-lowest p-4 space-y-2">
                    <p className="font-medium text-foreground">{student.name}</p>
                    <p className="text-xs text-secondary break-all">
                      Mevcut koç: {currentCoach ? `${currentCoach.name} (${currentCoach.email})` : "Atanmamış"}
                    </p>
                    <label className="block text-xs font-mono uppercase text-secondary" htmlFor={`koc-m-${student.id}`}>Yeni koç</label>
                    <select
                      id={`koc-m-${student.id}`}
                      value={student.coachEmail ?? ""}
                      onChange={(e) => handleAssign(student.id, e.target.value || null)}
                      className="w-full md:flex-1 md:min-w-[200px] rounded-md border border-outline-variant bg-surface-lowest px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                    >
                      {coachOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    {error && <p className="text-xs text-destructive">{error}</p>}
                  </li>
                );
              })}
            </ul>
            </>
          )}
        </section>
      </div>
    </AppShell>
  );
}
