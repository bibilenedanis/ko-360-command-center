import { useEffect, useState } from "react";
import { toast } from "sonner";
import { firstClick } from "@/lib/ui/double-submit";
import { PanelHeader } from "./PanelHeader";
import { listPortalAccess, invitePortalUser, removePortalAccess, saveContactEmail } from "@/lib/portal/access-invite.server";

type PRole = "student" | "parent";
type Access = {
  accounts: { id: string; email: string; role: PRole }[];
  pending: { id: string; email: string; role: PRole }[];
  studentEmail: string | null;
  parents: { id: string; name: string; email: string | null }[];
};
const ROLE_TR = { student: "Öğrenci", parent: "Veli" } as const;
const same = (a?: string | null, b?: string | null) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();
const btn = "shrink-0 px-3 py-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider disabled:opacity-50";
const btnPrimary = `${btn} bg-primary text-on-primary`;
const btnGhost = `${btn} border border-outline-variant text-on-surface-variant hover:bg-surface-high`;

/** Koç: öğrenciyi ve veliyi kayıtlı e-postalarıyla tek dokunuşla kendi panellerine davet eder. */
export function PortalAccessPanel({ studentId, studentName }: { studentId: string; studentName?: string }) {
  const [data, setData] = useState<Access | null>(null);

  const load = async () => {
    try {
      setData((await listPortalAccess({ data: { studentId } })) as Access);
    } catch {
      setData({ accounts: [], pending: [], studentEmail: null, parents: [] });
    }
  };
  useEffect(() => { void load(); }, [studentId]);

  const people: { key: string; role: PRole; label: string; email: string | null; parentId: string | null }[] = data
    ? [
        { key: "student", role: "student", label: studentName ? `${studentName} (öğrenci)` : "Öğrenci", email: data.studentEmail, parentId: null },
        ...data.parents.map((p) => ({ key: p.id, role: "parent" as const, label: `${p.name} (veli)`, email: p.email, parentId: p.id })),
      ]
    : [];

  // Kayıtlı kişilerle eşleşmeyen hesap/davetler (ör. başka adrese gönderilmiş) ayrıca listelenir.
  const extras = data
    ? [
        ...data.accounts.map((a) => ({ key: a.id, email: a.email, role: a.role, state: "Aktif", userId: a.id as string | null, invitationId: null as string | null })),
        ...data.pending.map((p) => ({ key: p.id, email: p.email, role: p.role, state: "Davet gönderildi", userId: null as string | null, invitationId: p.id as string | null })),
      ].filter((x) => !people.some((p) => p.role === x.role && same(p.email, x.email)))
    : [];

  const activeCount = data ? data.accounts.length + data.pending.length : 0;

  return (
    <section className="border border-outline-variant bg-surface-lowest">
      <PanelHeader title="Öğrenci ve veli erişimi" count={activeCount} />
      <div className="space-y-3 px-5 py-4">
        <p className="text-xs text-on-surface-variant">Davet edilen öğrenci görevlerini, hedeflerini ve günlük girişini; veli ilerleme özetini ve paylaşılan raporları kendi panelinde görür. Koç notları ve AI önerileri onlara görünmez.</p>
        {data === null ? (
          <p className="text-sm text-on-surface-variant">Yükleniyor…</p>
        ) : (
          <>
            <ul className="divide-y divide-[color:var(--outline-variant)] border border-outline-variant">
              {people.map((p) => (
                <PersonRow key={p.key} studentId={studentId} person={p} data={data} onChange={load} />
              ))}
            </ul>
            {data.parents.length === 0 && (
              <p className="text-[11px] text-on-surface-variant">Bu öğrenciye bağlı veli kaydı yok. Veliyi aşağıdaki “Başka bir adrese davet” ile ekleyebilirsiniz.</p>
            )}
            {extras.length > 0 && (
              <ul className="divide-y divide-[color:var(--outline-variant)] border border-outline-variant">
                {extras.map((r) => (
                  <li key={r.key} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                    <div className="min-w-0">
                      <p className="truncate text-on-surface">{r.email}</p>
                      <p className="text-[11px] font-mono text-on-surface-variant">{ROLE_TR[r.role]} · {r.state}</p>
                    </div>
                    <RemoveButton studentId={studentId} email={r.email} userId={r.userId} invitationId={r.invitationId} onDone={load} />
                  </li>
                ))}
              </ul>
            )}
            <OtherAddressForm studentId={studentId} onDone={load} />
          </>
        )}
      </div>
    </section>
  );
}

function PersonRow({ studentId, person, data, onChange }: {
  studentId: string;
  person: { role: PRole; label: string; email: string | null; parentId: string | null };
  data: Access;
  onChange: () => void;
}) {
  const [editing, setEditing] = useState(!person.email);
  const [value, setValue] = useState(person.email ?? "");
  const [busy, setBusy] = useState(false);
  useEffect(() => { setValue(person.email ?? ""); setEditing(!person.email); }, [person.email]);

  const account = data.accounts.find((a) => a.role === person.role && same(a.email, person.email));
  const invite = data.pending.find((i) => i.role === person.role && same(i.email, person.email));

  const invite_ = async (email: string, resendId?: string) => {
    if (resendId) await removePortalAccess({ data: { studentId, invitationId: resendId } as any });
    const r = await invitePortalUser({ data: { studentId, email, role: person.role } });
    toast.success(r.mode === "linked" ? "Mevcut hesaba bağlandı." : resendId ? "Davet yeniden gönderildi." : "Davet e-postası gönderildi.");
  };

  const run = async (key: string, fn: () => Promise<void>) => {
    if (busy || !firstClick(key)) return;
    setBusy(true);
    try { await fn(); onChange(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "İşlem başarısız."); }
    finally { setBusy(false); }
  };

  const state = account ? "Aktif" : invite ? "Davet gönderildi, henüz kabul edilmedi" : person.email ? "Davet edilmedi" : "E-posta kayıtlı değil";

  return (
    <li className="space-y-2 px-3 py-2.5 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-medium text-on-surface">{person.label}</p>
          <p className="text-[11px] font-mono text-on-surface-variant">
            {person.email && !editing ? <span className="text-on-surface">{person.email} · </span> : null}{state}
          </p>
        </div>
        {!editing && (
          <div className="flex flex-wrap gap-2">
            {account ? (
              <RemoveButton studentId={studentId} email={account.email} userId={account.id} invitationId={null} onDone={onChange} />
            ) : invite ? (
              <>
                <button type="button" disabled={busy} className={btnGhost} onClick={() => run("davet-tekrar-" + person.role + (person.parentId ?? ""), () => invite_(person.email!, invite.id))}>
                  {busy ? "Gönderiliyor…" : "Yeniden gönder"}
                </button>
                <RemoveButton studentId={studentId} email={invite.email} userId={null} invitationId={invite.id} onDone={onChange} />
              </>
            ) : (
              <button type="button" disabled={busy} className={btnPrimary} onClick={() => run("davet-" + person.role + (person.parentId ?? ""), () => invite_(person.email!))}>
                {busy ? "Gönderiliyor…" : "Davet et"}
              </button>
            )}
            {!account && !invite && (
              <button type="button" className={btnGhost} onClick={() => setEditing(true)}>Değiştir</button>
            )}
          </div>
        )}
      </div>
      {editing && (
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void run("eposta-" + person.role + (person.parentId ?? ""), async () => {
              await saveContactEmail({ data: { studentId, parentId: person.parentId ?? undefined, email: value } as any });
              await invite_(value.trim().toLowerCase());
              setEditing(false);
            });
          }}
        >
          <input type="email" required value={value} onChange={(e) => setValue(e.target.value)} placeholder={person.role === "student" ? "öğrenci e-postası" : "veli e-postası"} className="min-w-[180px] flex-1 border border-outline-variant bg-surface-lowest px-3 py-2 text-sm" />
          <button type="submit" disabled={busy} className={btnPrimary}>{busy ? "Gönderiliyor…" : "Kaydet ve davet et"}</button>
          {person.email && <button type="button" className={btnGhost} onClick={() => { setValue(person.email ?? ""); setEditing(false); }}>Vazgeç</button>}
        </form>
      )}
    </li>
  );
}

function RemoveButton({ studentId, email, userId, invitationId, onDone }: { studentId: string; email: string; userId: string | null; invitationId: string | null; onDone: () => void }) {
  return (
    <button
      type="button"
      className={btnGhost}
      onClick={async () => {
        if (!confirm(`${email} erişimi kaldırılsın mı?`)) return;
        try {
          await removePortalAccess({ data: { studentId, userId: userId ?? undefined, invitationId: invitationId ?? undefined } as any });
          toast.success("Erişim kaldırıldı.");
          onDone();
        } catch (e) { toast.error(e instanceof Error ? e.message : "Kaldırılamadı."); }
      }}
    >Kaldır</button>
  );
}

function OtherAddressForm({ studentId, onDone }: { studentId: string; onDone: () => void }) {
  const [role, setRole] = useState<PRole>("parent");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <details>
      <summary className="cursor-pointer text-[11px] font-mono uppercase tracking-wider text-on-surface-variant">Başka bir adrese davet</summary>
      <form
        className="mt-2 flex flex-wrap gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy || !firstClick("portal-davet")) return;
          setBusy(true);
          try {
            const r = await invitePortalUser({ data: { studentId, email, role } });
            toast.success(r.mode === "linked" ? "Mevcut hesaba bağlandı." : "Davet e-postası gönderildi.");
            setEmail("");
            onDone();
          } catch (err) { toast.error(err instanceof Error ? err.message : "Davet gönderilemedi."); }
          finally { setBusy(false); }
        }}
      >
        <select value={role} onChange={(e) => setRole(e.target.value as PRole)} className="border border-outline-variant bg-surface-lowest px-2 py-2 text-sm">
          <option value="parent">Veli</option>
          <option value="student">Öğrenci</option>
        </select>
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="e-posta adresi" className="min-w-[180px] flex-1 border border-outline-variant bg-surface-lowest px-3 py-2 text-sm" />
        <button type="submit" disabled={busy} className={btnPrimary}>{busy ? "Gönderiliyor…" : "Davet et"}</button>
      </form>
    </details>
  );
}
