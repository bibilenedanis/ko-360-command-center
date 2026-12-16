import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { firstClick } from "@/lib/ui/double-submit";
import type { SessionUser } from "@/lib/auth/session";
import { acceptKvkk } from "@/lib/kvkk/kvkk";

/** İlk girişte sağ altta küçük, bir kerelik KVKK onay kartı. */
export function KvkkNotice({ user }: { user?: SessionUser }) {
  const [done, setDone] = useState(false);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (done || !user?.signedIn || !user.role || user.kvkkAccepted) return null;
  const isParent = user.role === "parent";

  const submit = async () => {
    if (busy || !firstClick("kvkk")) return;
    setBusy(true);
    setError(null);
    try {
      await acceptKvkk({ data: { parentConsent: consent } });
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Kaydedilemedi, tekrar dene.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div role="dialog" aria-label="KVKK bilgilendirmesi" className="fixed bottom-3 right-3 z-50 w-[calc(100%-1.5rem)] max-w-xs rounded-lg border border-outline-variant bg-surface-lowest p-3 text-xs text-on-surface-variant shadow-lg">
      <p>
        Kişisel verilerin KVKK kapsamında işlenir.{" "}
        <Link to="/kvkk" target="_blank" className="underline">Aydınlatma metni</Link>
      </p>
      {isParent && (
        <label className="mt-2 flex items-start gap-2">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5" />
          <span>Çocuğumun verilerinin koçluk hizmeti için işlenmesine açık rıza veriyorum.</span>
        </label>
      )}
      {error && <p className="mt-1 text-red-600">{error}</p>}
      <div className="mt-2 flex justify-end">
        <button onClick={submit} disabled={busy || (isParent && !consent)} className="rounded-md bg-primary px-3 py-1 font-semibold text-primary-foreground disabled:opacity-50">
          {busy ? "…" : "Okudum, onaylıyorum"}
        </button>
      </div>
    </div>
  );
}

/** Sayfa altındaki küçük KVKK linki. */
export function KvkkFooterLink() {
  return (
    <p className="py-4 text-center text-[11px] text-on-surface-variant/70">
      <Link to="/kvkk" className="hover:underline">KVKK Aydınlatma Metni</Link>
    </p>
  );
}
