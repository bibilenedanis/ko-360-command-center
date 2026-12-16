import { useEffect, useState } from "react";
import { toast } from "sonner";
import { firstClick } from "@/lib/ui/double-submit";
import { PanelHeader } from "./PanelHeader";
import { listPortalAccess, invitePortalUser, removePortalAccess } from "@/lib/portal/access-invite.server";

type PRole = "student" | "parent";
type Access = { accounts: { id: string; email: string; role: PRole }[]; pending: { id: string; email: string; role: PRole }[]; suggestedParentEmail: string | null };
const ROLE_TR = { student: "Öğrenci", parent: "Veli" } as const;

/** Koç: öğrenciyi ve veliyi kendi panellerine davet eder. */
export function PortalAccessPanel({ studentId }: { studentId: string }) {
  const [data, setData] = useState<Access | null>(null);
  const [role, setRole] = useState<"student" | "parent">("parent");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const d = (await listPortalAccess({ data: { studentId } })) as Access;
      setData(d);
      if (!email && d.suggestedParentEmail && role === "parent") setEmail(d.suggestedParentEmail);
    } catch (e) {
      setData({ accounts: [], pending: [], suggestedParentEmail: null });
    }
  };
  useEffect(() => { void load(); }, [studentId]);

  const rows = [
    ...(data?.accounts ?? []).map((a) => ({ key: a.id, email: a.email, role: a.role, state: "Aktif", userId: a.id, invitationId: null as string | null })),
    ...(data?.pending ?? []).map((p) => ({ key: p.id, email: p.email, role: p.role, state: "Davet gönderildi", userId: null as string | null, invitationId: p.id })),
  ];

  return (
    <section className="border border-outline-variant bg-surface-lowest">
      <PanelHeader title="Öğrenci ve veli erişimi" count={rows.length} />
      <div className="space-y-3 px-5 py-4">
        <p className="text-xs text-on-surface-variant">Davet edilen öğrenci görevlerini, hedeflerini ve günlük girişini; veli ilerleme özetini ve paylaşılan raporları kendi panelinde görür. Koç notları ve AI önerileri onlara görünmez.</p>
        {data === null ? (
          <p className="text-sm text-on-surface-variant">Yükleniyor…</p>
        ) : rows.length > 0 ? (
          <ul className="divide-y divide-[color:var(--outline-variant)] border border-outline-variant">
            {rows.map((r) => (
              <li key={r.key} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                <div className="min-w-0">
                  <p className="truncate text-on-surface">{r.email}</p>
                  <p className="text-[11px] font-mono text-on-surface-variant">{ROLE_TR[r.role]} · {r.state}</p>
                </div>
                <button
                  type="button"
                  className="shrink-0 border border-outline-variant px-2 py-1 text-[11px] font-mono uppercase tracking-wider text-on-surface-variant hover:bg-surface-high"
                  onClick={async () => {
                    if (!confirm(`${r.email} erişimi kaldırılsın mı?`)) return;
                    try {
                      await removePortalAccess({ data: { studentId, userId: r.userId ?? undefined, invitationId: r.invitationId ?? undefined } as any });
                      toast.success("Erişim kaldırıldı.");
                      void load();
                    } catch (e) { toast.error(e instanceof Error ? e.message : "Kaldırılamadı."); }
                  }}
                >Kaldır</button>
              </li>
            ))}
          </ul>
        ) : null}
        <form
          className="flex flex-wrap gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy || !firstClick("portal-davet")) return;
            setBusy(true);
            try {
              const r = await invitePortalUser({ data: { studentId, email, role } });
              toast.success(r.mode === "linked" ? "Mevcut hesaba bağlandı." : "Davet e-postası gönderildi.");
              setEmail("");
              void load();
            } catch (err) { toast.error(err instanceof Error ? err.message : "Davet gönderilemedi."); }
            finally { setBusy(false); }
          }}
        >
          <select value={role} onChange={(e) => { const v = e.target.value as "student" | "parent"; setRole(v); setEmail(v === "parent" ? data?.suggestedParentEmail ?? "" : ""); }} className="border border-outline-variant bg-surface-lowest px-2 py-2 text-sm">
            <option value="parent">Veli</option>
            <option value="student">Öğrenci</option>
          </select>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="e-posta adresi" className="min-w-[180px] flex-1 border border-outline-variant bg-surface-lowest px-3 py-2 text-sm" />
          <button type="submit" disabled={busy} className="bg-primary px-3 py-2 text-[11px] font-mono font-semibold uppercase tracking-wider text-on-primary disabled:opacity-50">{busy ? "Gönderiliyor…" : "Davet et"}</button>
        </form>
      </div>
    </section>
  );
}
