import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { toast } from "sonner";
import { CURRICULUM_LABEL, EXAM_CATALOG, EXAM_KINDS, calcNet, catalog, type Curriculum, type ExamKind } from "@/lib/exams/catalog";
import { saveExam } from "@/lib/exams/exams.server";
import { detectQuestionTopic, readKarne } from "@/lib/exams/vision.server";
import { listExamTemplates, type ExamTemplate } from "@/lib/exams/templates.server";
import { applyTemplate, parseQuestionNumbers } from "@/lib/exams/topicmatch";
import { TOPIC_SOURCE_LABEL, type TopicSource } from "@/lib/exams/analysis";
import { filesToImages } from "@/lib/ui/images";
import { firstClick } from "@/lib/ui/double-submit";
import { cn } from "@/lib/utils";

type Src = TopicSource | "koc";
interface RowState {
  d: string;
  y: string;
  q: string;
  t: string[];
  src: Record<string, Src>;
  u: string[];
  open: boolean;
  wrong: string;
  blank: string;
}
type Mode = "elle" | "karne" | "sablon";

const input = "w-full border border-outline-variant bg-surface-lowest px-2 py-1.5 text-sm text-on-surface tabular-nums";
const SRC_SHORT: Record<Src, string> = { karne: "karne", sablon: "şablon", foto: "foto", ogrenci: "öğrenci", koc: "koç" };

function emptyRows(kind: ExamKind): Record<string, RowState> {
  return Object.fromEntries(EXAM_CATALOG[kind].map((s) => [s.name, { d: "", y: "", q: String(s.questions), t: [], src: {}, u: [], open: false, wrong: "", blank: "" }]));
}

const fmt = (n: number) => n.toLocaleString("tr-TR", { maximumFractionDigits: 2 });

function ModeTabs({ mode, setMode }: { mode: Mode; setMode: (m: Mode) => void }) {
  const tabs: [Mode, string][] = [["karne", "Karneden"], ["sablon", "Şablonla"], ["elle", "Elle"]];
  return (
    <div role="tablist" className="grid grid-cols-3 border border-outline-variant">
      {tabs.map(([m, label]) => (
        <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => setMode(m)}
          className={cn("px-2 py-2 text-[12px] font-mono", mode === m ? "bg-primary text-on-primary" : "text-on-surface-variant")}>
          {label}
        </button>
      ))}
    </div>
  );
}

/** Soru fotoğrafından konu önerisi (tek soru). */
function QuestionPhotoButton({ kind, subject, curriculum, onTopic }: { kind: ExamKind; subject: string; curriculum: Curriculum; onTopic: (t: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <input ref={ref} type="file" accept="image/*" capture="environment" className="hidden"
        onChange={async (e) => {
          const f = e.target.files;
          e.target.value = "";
          if (!f?.length) return;
          setBusy(true);
          try {
            const [image] = await filesToImages(f, 1);
            const r = await detectQuestionTopic({ data: { kind, subject, image, curriculum } });
            if (r.topic) {
              onTopic(r.topic);
              toast.success(`Önerilen konu: ${r.topic}${r.reason ? ` — ${r.reason}` : ""}`);
            } else {
              toast.message("Bu sorunun konusu güvenle belirlenemedi. Koç görüşmede bakabilir.");
            }
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Okunamadı.");
          } finally {
            setBusy(false);
          }
        }} />
      <button type="button" disabled={busy} onClick={() => ref.current?.click()} className="text-[11px] font-mono text-primary disabled:opacity-50">
        {busy ? "Soru okunuyor…" : "📷 Soru fotoğrafından konu bul"}
      </button>
    </>
  );
}

/** Ders bazlı deneme girişi. Koç için studentId verilir; öğrenci kendi hesabıyla girer. */
export function ExamForm({ studentId, today, defaultKind = "LGS", curriculum = "2018", onSaved }: { studentId?: string; today: string; defaultKind?: ExamKind; /** Konu listesinin programı (öğrencinin sınıfından). */ curriculum?: Curriculum; onSaved?: () => void }) {
  const router = useRouter();
  const isCoach = !!studentId;
  const [mode, setMode] = useState<Mode>("karne");
  const [kind, setKind] = useState<ExamKind>(defaultKind);
  const [date, setDate] = useState(today);
  const [name, setName] = useState("");
  const [rows, setRows] = useState<Record<string, RowState>>(() => emptyRows(defaultKind));
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false);
  const [notes, setNotes] = useState<string[]>([]);
  const [templates, setTemplates] = useState<ExamTemplate[] | null>(null);
  const [templateId, setTemplateId] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const subjects = catalog(kind, curriculum);
  const template = templates?.find((t) => t.id === templateId) ?? null;

  useEffect(() => {
    if (mode !== "sablon") return;
    let alive = true;
    setTemplates(null);
    listExamTemplates({ data: { kind } })
      .then((list) => alive && setTemplates(list))
      .catch(() => alive && setTemplates([]));
    return () => {
      alive = false;
    };
  }, [mode, kind]);

  const totalNet = useMemo(
    () => subjects.reduce((a, s) => {
      const r = rows[s.name];
      if (!r || (r.d === "" && r.y === "")) return a;
      return a + calcNet(kind, Number(r.d || 0), Number(r.y || 0));
    }, 0),
    [rows, subjects, kind],
  );

  const set = (s: string, patch: Partial<RowState>) => setRows((prev) => ({ ...prev, [s]: { ...prev[s], ...patch } }));
  const addTopic = (s: string, t: string, k: Src) =>
    setRows((prev) => {
      const r = prev[s];
      if (r.t.includes(t)) return prev;
      return { ...prev, [s]: { ...r, t: [...r.t, t], src: { ...r.src, [t]: k }, open: true } };
    });
  const removeTopic = (s: string, t: string) =>
    setRows((prev) => {
      const r = prev[s];
      const { [t]: _x, ...src } = r.src;
      return { ...prev, [s]: { ...r, t: r.t.filter((x) => x !== t), src } };
    });

  const reset = (k: ExamKind) => {
    setRows(emptyRows(k));
    setNotes([]);
    setTemplateId("");
  };

  async function onKarne(files: FileList) {
    setReading(true);
    setNotes([]);
    try {
      const images = await filesToImages(files, 3);
      const m = await readKarne({ data: { kind, images, curriculum } });
      const next = emptyRows(kind);
      for (const r of m.rows) {
        const cur = next[r.s];
        if (!cur) continue;
        if (r.d !== null) cur.d = String(r.d);
        if (r.y !== null) cur.y = String(r.y);
        if (r.q !== null) cur.q = String(r.q);
      }
      for (const t of m.topics) {
        const cur = next[t.s];
        if (cur && !cur.t.includes(t.t)) {
          cur.t.push(t.t);
          cur.src[t.t] = "karne";
          cur.open = true;
        }
      }
      const n: string[] = [];
      for (const g of m.groups) {
        n.push(`Karnede ${g.name} toplu verilmiş${g.d !== null ? ` (${g.d} D, ${g.y ?? 0} Y)` : ""}. ${g.subjects.join(", ")} için doğru-yanlışı aşağıya ders ders girin.`);
      }
      if (m.unmatched.length) {
        n.push(`Listede karşılığı bulunamayan konular (koça iletilir): ${m.unmatched.map((u) => `${u.subject ? `${u.subject} – ` : ""}${u.topic}`).join("; ")}.`);
        // Eşleşmeyen konu, dersi biliniyorsa o derse not olarak eklenir.
        for (const u of m.unmatched) {
          const s = subjects.find((x) => x.name.toLocaleLowerCase("tr") === u.subject.toLocaleLowerCase("tr"))?.name;
          if (s && !next[s].u.includes(u.topic)) next[s].u.push(u.topic);
        }
      }
      if (m.unknownSubjects.length) n.push(`Tanınmayan ders satırları atlandı: ${m.unknownSubjects.join(", ")}.`);
      setRows(next);
      setNotes(n);
      if (!name && m.title) setName(m.title.slice(0, 120));
      toast.success(`Karne okundu: ${m.rows.length} ders, ${m.topics.length} eksik konu. Kaydetmeden önce kontrol edin.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Karne okunamadı.");
    } finally {
      setReading(false);
    }
  }

  function onTemplateNumbers(s: string, patch: Partial<Pick<RowState, "wrong" | "blank">>) {
    setRows((prev) => {
      const r = { ...prev[s], ...patch };
      const q = Number(r.q || 0);
      const wrong = parseQuestionNumbers(r.wrong, q);
      const blank = parseQuestionNumbers(r.blank, q);
      if (!r.wrong.trim() && !r.blank.trim()) return { ...prev, [s]: { ...r, d: "", y: "", t: r.t.filter((t) => r.src[t] !== "sablon") } };
      const res = applyTemplate(q, template?.map[s], wrong, blank);
      const kept = r.t.filter((t) => r.src[t] !== "sablon");
      const src = Object.fromEntries(Object.entries(r.src).filter(([, v]) => v !== "sablon")) as Record<string, Src>;
      const t = [...kept];
      for (const x of res.topics) if (!t.includes(x)) { t.push(x); src[x] = "sablon"; }
      return { ...prev, [s]: { ...r, d: String(res.d), y: String(res.y), t, src, open: t.length > 0 } };
    });
  }

  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy || !firstClick("deneme")) return;
        setBusy(true);
        try {
          const payload = subjects.map((s) => {
            const r = rows[s.name];
            const base = { s: s.name, d: r.d, y: r.y, q: r.q, u: r.u };
            if (isCoach) return { ...base, t: r.t };
            return { ...base, t: [], p: r.t.map((t) => ({ t, k: (r.src[t] === "koc" ? "ogrenci" : r.src[t] ?? "ogrenci") as TopicSource })) };
          });
          const res = await saveExam({ data: { kind, date, name, rows: payload, studentId } });
          const pending = !isCoach && subjects.some((s) => rows[s.name].t.length > 0);
          toast.success(`Deneme kaydedildi. Toplam net ${fmt(res.net)}.${pending ? " Konular koç onayından sonra analize girer." : ""}`);
          reset(kind);
          setName("");
          onSaved?.();
          void router.invalidate();
        } catch (err) {
          toast.error(err instanceof Error ? err.message : "Kaydedilemedi.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <label className="text-xs text-on-surface-variant">Sınav
          <select value={kind} onChange={(e) => { const k = e.target.value as ExamKind; setKind(k); reset(k); }} className={input}>
            {EXAM_KINDS.map((k) => <option key={k} value={k}>{k}</option>)}
          </select>
        </label>
        <label className="text-xs text-on-surface-variant">Tarih
          <input type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} className={input} required />
        </label>
        <label className="col-span-2 text-xs text-on-surface-variant">Deneme adı (isteğe bağlı)
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} className={input} placeholder="Ör. Özdebir Türkiye Geneli 3" />
        </label>
      </div>

      {curriculum === "maarif" && (
        <p className="text-[11px] text-on-surface-variant">Konu listesi: {CURRICULUM_LABEL.maarif} (öğrencinin sınıfına göre).</p>
      )}

      <ModeTabs mode={mode} setMode={(m) => { setMode(m); if (m !== mode) reset(kind); }} />

      {mode === "karne" && (
        <div className="space-y-2 border border-dashed border-outline-variant p-3">
          <p className="text-[12px] text-on-surface-variant">Yayının verdiği karnenin fotoğrafını veya PDF'ini yükleyin. Dersler ve eksik konular otomatik dolar; kaydetmeden önce kontrol edin. Dosya saklanmaz.</p>
          <input ref={fileRef} type="file" accept="image/*,application/pdf" multiple className="hidden"
            onChange={(e) => { const f = e.target.files; if (f?.length) void onKarne(f); e.target.value = ""; }} />
          <button type="button" disabled={reading} onClick={() => fileRef.current?.click()}
            className="w-full border border-primary px-3 py-2 text-[12px] font-mono font-semibold text-primary disabled:opacity-50">
            {reading ? "Karne okunuyor… (10-20 sn)" : "Karne fotoğrafı / PDF seç"}
          </button>
        </div>
      )}

      {mode === "sablon" && (
        <div className="space-y-2 border border-dashed border-outline-variant p-3">
          <p className="text-[12px] text-on-surface-variant">Denemenin şablonunu seçin, her derste yalnız yanlış ve boş soru numaralarını yazın (ör. 3, 7, 12-14). Doğru sayısı ve konular şablondan gelir.</p>
          {templates === null ? (
            <p className="text-[12px] text-on-surface-variant">Şablonlar yükleniyor…</p>
          ) : templates.length ? (
            <select value={templateId} onChange={(e) => { setTemplateId(e.target.value); setRows(emptyRows(kind)); }} className={input} aria-label="Şablon">
              <option value="">Şablon seçin</option>
              {templates.map((t) => <option key={t.id} value={t.id}>{t.name}{t.publisher ? ` · ${t.publisher}` : ""}</option>)}
            </select>
          ) : (
            <p className="text-[12px] text-on-surface-variant">{kind} için henüz şablon yok. {isCoach ? "Deneme şablonları sayfasından ekleyebilirsiniz." : "Koçunuz ekleyince burada görünür; şimdilik karneden girin."}</p>
          )}
          {isCoach && <a href="/sablonlar" className="block text-[11px] font-mono text-primary">Deneme şablonları →</a>}
        </div>
      )}

      {notes.length > 0 && (
        <ul className="space-y-1 border border-amber-300 bg-amber-50 p-3 text-[12px] text-amber-900">
          {notes.map((n) => <li key={n}>{n}</li>)}
        </ul>
      )}

      {(mode !== "sablon" || template) && (
        <div className="border border-outline-variant">
          <div className="grid grid-cols-[minmax(0,1fr)_3.5rem_3.5rem_3.5rem_3.5rem] gap-2 border-b border-outline-variant bg-surface-low px-3 py-2 text-[10px] font-mono uppercase tracking-wider text-on-surface-variant">
            <span>Ders</span><span className="text-center">Doğru</span><span className="text-center">Yanlış</span><span className="text-center">Soru</span><span className="text-right">Net</span>
          </div>
          <ul className="divide-y divide-[color:var(--outline-variant)]">
            {subjects.map((s) => {
              const r = rows[s.name];
              const filled = r.d !== "" || r.y !== "";
              const net = filled ? calcNet(kind, Number(r.d || 0), Number(r.y || 0)) : null;
              const over = Number(r.d || 0) + Number(r.y || 0) > Number(r.q || 0);
              const q = Number(r.q || 0);
              const missing = mode === "sablon" && template
                ? applyTemplate(q, template.map[s.name], parseQuestionNumbers(r.wrong, q), parseQuestionNumbers(r.blank, q)).missing
                : [];
              return (
                <li key={s.name} className="px-3 py-2">
                  <div className="grid grid-cols-[minmax(0,1fr)_3.5rem_3.5rem_3.5rem_3.5rem] items-center gap-2">
                    <span className="min-w-0 break-words text-sm text-on-surface">{s.name}</span>
                    <input aria-label={`${s.name} doğru`} type="number" inputMode="numeric" min={0} max={100} value={r.d} readOnly={mode === "sablon"} onChange={(e) => set(s.name, { d: e.target.value })} className={cn(input, "text-center", over && "border-destructive", mode === "sablon" && "bg-surface-low")} />
                    <input aria-label={`${s.name} yanlış`} type="number" inputMode="numeric" min={0} max={100} value={r.y} readOnly={mode === "sablon"} onChange={(e) => set(s.name, { y: e.target.value })} className={cn(input, "text-center", over && "border-destructive", mode === "sablon" && "bg-surface-low")} />
                    <input aria-label={`${s.name} soru sayısı`} type="number" inputMode="numeric" min={1} max={100} value={r.q} readOnly={mode === "sablon"} onChange={(e) => set(s.name, { q: e.target.value })} className={cn(input, "text-center text-on-surface-variant")} />
                    <span className="text-right font-mono text-sm tabular-nums text-on-surface">{net === null ? "—" : fmt(net)}</span>
                  </div>
                  {mode === "sablon" && (
                    <div className="mt-1.5 grid grid-cols-2 gap-2">
                      <input aria-label={`${s.name} yanlış soru numaraları`} inputMode="text" value={r.wrong} onChange={(e) => onTemplateNumbers(s.name, { wrong: e.target.value })} className={input} placeholder="Yanlış no: 3, 7" />
                      <input aria-label={`${s.name} boş soru numaraları`} inputMode="text" value={r.blank} onChange={(e) => onTemplateNumbers(s.name, { blank: e.target.value })} className={input} placeholder="Boş no: 12-14" />
                      {missing.length > 0 && <p className="col-span-2 text-[11px] text-on-surface-variant">Şablonda konusu olmayan sorular: {missing.join(", ")}</p>}
                    </div>
                  )}
                  {filled && (
                    <div className="mt-1.5 space-y-1.5">
                      {r.t.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {r.t.map((t) => (
                            <button key={t} type="button" onClick={() => removeTopic(s.name, t)} title="Kaldır"
                              className="border border-primary bg-primary/10 px-2 py-0.5 text-[11px] text-on-surface">
                              {t} <span className="text-on-surface-variant">· {SRC_SHORT[r.src[t] ?? "koc"]} ✕</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {r.u.length > 0 && <p className="text-[11px] text-on-surface-variant">Karnede eşleşmeyen: {r.u.join(", ")}</p>}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                        <QuestionPhotoButton kind={kind} subject={s.name} curriculum={curriculum} onTopic={(t) => addTopic(s.name, t, "foto")} />
                        {isCoach && (
                          <button type="button" onClick={() => set(s.name, { open: !r.open })} className="text-[11px] font-mono text-primary">
                            {r.open ? "▾" : "▸"} Konu listesinden seç
                          </button>
                        )}
                      </div>
                      {isCoach && r.open && (
                        <div className="flex flex-wrap gap-1.5">
                          {s.topics.filter((t) => !r.t.includes(t)).map((t) => (
                            <button key={t} type="button" onClick={() => addTopic(s.name, t, "koc")}
                              className="border border-outline-variant px-2 py-0.5 text-[11px] text-on-surface-variant">
                              {t}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="flex items-center justify-between border-t border-outline-variant bg-surface-low px-3 py-2">
            <span className="text-[11px] font-mono uppercase tracking-wider text-on-surface-variant">Toplam net</span>
            <span className="font-mono text-base font-semibold tabular-nums text-on-surface">{fmt(Math.round(totalNet * 100) / 100)}</span>
          </div>
        </div>
      )}
      <p className="text-[11px] text-on-surface-variant">
        Boş bırakılan dersler kaydedilmez. {kind === "LGS" ? "3 yanlış 1 doğruyu götürür." : "4 yanlış 1 doğruyu götürür."}{" "}
        {isCoach
          ? "Konular karneden, şablondan, soru fotoğrafından veya listeden gelir; kaydettiğinizde analize girer."
          : `Konular ${TOPIC_SOURCE_LABEL.karne}, ${TOPIC_SOURCE_LABEL.sablon} veya ${TOPIC_SOURCE_LABEL.foto} gelir ve koçunuz onaylayınca analize girer.`}
      </p>
      <button type="submit" disabled={busy || reading} className="w-full bg-primary px-3 py-2.5 text-[12px] font-mono font-semibold uppercase tracking-wider text-on-primary disabled:opacity-50">
        {busy ? "Kaydediliyor…" : "Denemeyi kaydet"}
      </button>
    </form>
  );
}
