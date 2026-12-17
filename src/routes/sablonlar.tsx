import { useRef, useState } from "react";
import { createFileRoute, useRouteContext, useRouter } from "@tanstack/react-router";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell/AppShell";
import { CURRICULUM_LABEL, EXAM_CATALOG, EXAM_KINDS, subjectDef, type ExamKind } from "@/lib/exams/catalog";
import { deleteExamTemplate, listExamTemplates, saveExamTemplate, type ExamTemplate, type TemplateMap } from "@/lib/exams/templates.server";
import { readTopicTable } from "@/lib/exams/vision.server";
import { filesToImages } from "@/lib/ui/images";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/sablonlar")({
  loader: () => listExamTemplates({ data: {} }),
  head: () => ({ meta: [{ title: "Deneme şablonları — Koç360" }] }),
  component: SablonlarPage,
});

const input = "w-full border border-outline-variant bg-surface-lowest px-2 py-1.5 text-sm text-on-surface";

function emptyMap(kind: ExamKind): TemplateMap {
  return Object.fromEntries(EXAM_CATALOG[kind].map((s) => [s.name, Array(s.questions).fill(null)]));
}

function Editor({ initial, onDone }: { initial: ExamTemplate | null; onDone: () => void }) {
  const router = useRouter();
  const [kind, setKind] = useState<ExamKind>(initial?.kind ?? "LGS");
  const [name, setName] = useState(initial?.name ?? "");
  const [publisher, setPublisher] = useState(initial?.publisher ?? "");
  const [map, setMap] = useState<TemplateMap>(() => initial?.map ?? emptyMap("LGS"));
  const [open, setOpen] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [unmatched, setUnmatched] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  const setQ = (s: string, i: number, t: string | null) => setMap((m) => ({ ...m, [s]: m[s].map((x, j) => (j === i ? t : x)) }));
  const filled = Object.values(map).reduce((a, arr) => a + arr.filter(Boolean).length, 0);
  const total = EXAM_CATALOG[kind].reduce((a, s) => a + s.questions, 0);

  return (
    <section className="space-y-4 border border-outline-variant bg-surface-lowest p-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="text-xs text-on-surface-variant">Sınav
          <select value={kind} disabled={!!initial} onChange={(e) => { const k = e.target.value as ExamKind; setKind(k); setMap(emptyMap(k)); setUnmatched([]); }} className={input}>
            {EXAM_KINDS.map((k) => <option key={k} value={k}>{k}</option>)}
          </select>
        </label>
        <label className="text-xs text-on-surface-variant">Şablon adı
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} className={input} placeholder="Ör. Özdebir TYT Türkiye Geneli 4" />
        </label>
        <label className="text-xs text-on-surface-variant">Yayın
          <input value={publisher} onChange={(e) => setPublisher(e.target.value)} maxLength={80} className={input} placeholder="Ör. Özdebir" />
        </label>
      </div>

      <div className="space-y-2 border border-dashed border-outline-variant p-3">
        <p className="text-[12px] text-on-surface-variant">Yayının soru–konu (kazanım) tablosunu veya cevap anahtarı sayfasını yükleyin; konular soru numaralarına otomatik yerleşir. Eşleşmeyenleri aşağıdan elle seçin. Dosya saklanmaz.</p>
        <input ref={fileRef} type="file" accept="image/*,application/pdf" multiple className="hidden"
          onChange={async (e) => {
            const f = e.target.files;
            e.target.value = "";
            if (!f?.length) return;
            setReading(true);
            try {
              const images = await filesToImages(f, 3);
              const r = await readTopicTable({ data: { kind, images, base: map } });
              setMap(r.map);
              setUnmatched(r.unmatched.map((u) => `${u.subject} ${u.no}: ${u.topic}`));
              if (!name && r.title) setName(r.title);
              toast.success(`${r.filled} soru dolduruldu${r.unmatched.length ? `, ${r.unmatched.length} eşleşmedi` : ""}.`);
            } catch (err) {
              toast.error(err instanceof Error ? err.message : "Tablo okunamadı.");
            } finally {
              setReading(false);
            }
          }} />
        <button type="button" disabled={reading} onClick={() => fileRef.current?.click()} className="w-full border border-primary px-3 py-2 text-[12px] font-mono font-semibold text-primary disabled:opacity-50">
          {reading ? "Tablo okunuyor… (20-40 sn)" : "Konu tablosu fotoğrafı / PDF seç"}
        </button>
        {unmatched.length > 0 && (
          <p className="text-[11px] text-amber-900">Listede karşılığı bulunamayanlar: {unmatched.slice(0, 30).join("; ")}{unmatched.length > 30 ? "…" : ""}</p>
        )}
      </div>

      <p className="text-[12px] text-on-surface-variant">{filled}/{total} sorunun konusu girili.</p>
      <ul className="divide-y divide-[color:var(--outline-variant)] border border-outline-variant">
        {EXAM_CATALOG[kind].map((s) => {
          const n = map[s.name].filter(Boolean).length;
          return (
            <li key={s.name}>
              <button type="button" onClick={() => setOpen(open === s.name ? null : s.name)} className="flex w-full items-center justify-between px-3 py-2 text-sm">
                <span>{open === s.name ? "▾" : "▸"} {s.name}</span>
                <span className={cn("font-mono text-[12px]", n === s.questions ? "text-emerald-700" : "text-on-surface-variant")}>{n}/{s.questions}</span>
              </button>
              {open === s.name && (
                <div className="grid grid-cols-1 gap-1.5 px-3 pb-3 sm:grid-cols-2">
                  {map[s.name].map((t, i) => (
                    <label key={i} className="flex items-center gap-2 text-[12px]">
                      <span className="w-7 shrink-0 text-right font-mono text-on-surface-variant">{i + 1}</span>
                      <select value={t ?? ""} onChange={(e) => setQ(s.name, i, e.target.value || null)} className={cn(input, "py-1 text-[12px]")} aria-label={`${s.name} ${i + 1}. soru konusu`}>
                        <option value="">—</option>
                        {(() => {
                          const m = subjectDef(kind, s.name, "maarif")?.topics ?? [];
                          if (m === s.topics) return s.topics.map((x) => <option key={x} value={x}>{x}</option>);
                          return (
                            <>
                              <optgroup label={CURRICULUM_LABEL["2018"]}>{s.topics.map((x) => <option key={x} value={x}>{x}</option>)}</optgroup>
                              <optgroup label={CURRICULUM_LABEL.maarif}>{m.filter((x) => !s.topics.includes(x)).map((x) => <option key={"m-" + x} value={x}>{x}</option>)}</optgroup>
                            </>
                          );
                        })()}
                      </select>
                    </label>
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <div className="flex gap-2">
        <button type="button" disabled={busy} onClick={async () => {
          setBusy(true);
          try {
            await saveExamTemplate({ data: { id: initial?.id, kind, name, publisher, map } });
            toast.success("Şablon kaydedildi.");
            await router.invalidate();
            onDone();
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Kaydedilemedi.");
          } finally {
            setBusy(false);
          }
        }} className="flex-1 bg-primary px-3 py-2.5 text-[12px] font-mono font-semibold uppercase tracking-wider text-on-primary disabled:opacity-50">
          {busy ? "Kaydediliyor…" : "Şablonu kaydet"}
        </button>
        <button type="button" onClick={onDone} className="border border-outline-variant px-3 py-2.5 text-[12px] font-mono">Vazgeç</button>
      </div>
    </section>
  );
}

function SablonlarPage() {
  const templates = Route.useLoaderData();
  const router = useRouter();
  const { sessionUser: su } = useRouteContext({ from: "__root__" });
  const me = su && su.signedIn ? su : null;
  const [editing, setEditing] = useState<ExamTemplate | "new" | null>(null);

  return (
    <AppShell>
      <div className="space-y-6 p-6">
        <header>
          <p className="text-xs font-mono uppercase tracking-[0.18em] text-on-surface-variant">Denemeler</p>
          <h1 className="mt-2 text-3xl font-semibold text-on-surface">Deneme şablonları</h1>
          <p className="mt-2 max-w-2xl text-sm text-on-surface-variant">
            Bir yayının denemesinde her sorunun konusu. Bir kez girilir, tüm koçlar ve öğrenciler kullanır: öğrenci yalnız yanlış ve boş soru numaralarını yazar, konular buradan gelir.
          </p>
        </header>

        {editing ? (
          <Editor key={editing === "new" ? "new" : editing.id} initial={editing === "new" ? null : editing} onDone={() => setEditing(null)} />
        ) : (
          <button type="button" onClick={() => setEditing("new")} className="bg-primary px-4 py-2.5 text-[12px] font-mono font-semibold uppercase tracking-wider text-on-primary">
            Yeni şablon
          </button>
        )}

        <section className="border border-outline-variant bg-surface-lowest">
          <h2 className="border-b border-outline-variant px-4 py-3 text-[11px] font-bold uppercase tracking-[0.08em] text-on-surface-variant">Şablonlar</h2>
          {templates.length ? (
            <ul className="divide-y divide-[color:var(--outline-variant)]">
              {templates.map((t) => {
                const mine = me?.role === "admin" || !t.createdBy || t.createdBy === me?.email;
                return (
                  <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                    <span className="min-w-0">
                      <span className="text-on-surface">{t.name}</span>
                      <span className="text-on-surface-variant"> · {t.kind}{t.publisher ? ` · ${t.publisher}` : ""}</span>
                    </span>
                    <span className="flex items-center gap-3 font-mono text-[12px]">
                      <span className="text-on-surface-variant">{t.filled}/{t.total} soru</span>
                      {mine && <button type="button" className="text-primary" onClick={() => setEditing(t)}>Düzenle</button>}
                      {mine && (
                        <button type="button" className="text-destructive" onClick={async () => {
                          if (!confirm("Şablon silinsin mi? Daha önce girilen denemeler etkilenmez.")) return;
                          try {
                            await deleteExamTemplate({ data: { id: t.id } });
                            toast.success("Şablon silindi.");
                            void router.invalidate();
                          } catch (err) {
                            toast.error(err instanceof Error ? err.message : "Silinemedi.");
                          }
                        }}>Sil</button>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="px-4 py-3 text-sm text-on-surface-variant">Henüz şablon yok.</p>
          )}
        </section>
      </div>
    </AppShell>
  );
}
