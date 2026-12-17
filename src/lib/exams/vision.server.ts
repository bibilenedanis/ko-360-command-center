import { createServerFn } from "@tanstack/react-start";
import { getCurrentUser } from "@/lib/auth/session.server";
import { CURRICULA, EXAM_CATALOG, catalog, isExamKind, type Curriculum, type ExamKind } from "./catalog";

const curOf = (v: unknown): Curriculum => ((CURRICULA as readonly string[]).includes(v as string) ? (v as Curriculum) : "2018");
import { mapKarne, mapTemplateRows } from "./topicmatch";
import { parseLooseJson } from "@/lib/plans/plan";

/**
 * Görüntü okuma (karne, konu tablosu, tek soru). Görüntüler saklanmaz; yalnız bu istek boyunca modele gider.
 * Karne ve konu tablosunda model yalnız yazıyı aktarır; kataloğa eşleme topicmatch.ts'de kuralla yapılır.
 */
const NVIDIA_URL = "https://integrate.api.nvidia.com/v1/chat/completions";
const MAX_IMAGE_CHARS = 4_000_000; // ~3 MB base64 (istemci 1600 px JPEG'e küçültür)
const PER_HOUR = 40;
const hits = new Map<string, number[]>();

function rateLimit(userId: string) {
  const now = Date.now();
  const list = (hits.get(userId) ?? []).filter((t) => now - t < 3_600_000);
  if (list.length >= PER_HOUR) throw new Error("Bir saatte en fazla 40 görüntü okunabilir. Biraz sonra tekrar deneyin.");
  list.push(now);
  hits.set(userId, list);
}

function validImages(v: unknown): string[] {
  const arr = Array.isArray(v) ? v : [v];
  const out = arr.filter((x): x is string => typeof x === "string" && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(x));
  if (!out.length) throw new Error("Görüntü okunamadı. JPG veya PNG yükleyin.");
  if (out.length > 3) throw new Error("En fazla 3 sayfa yüklenebilir.");
  if (out.reduce((a, x) => a + x.length, 0) > MAX_IMAGE_CHARS) throw new Error("Görüntü çok büyük.");
  return out;
}

async function callVision(prompt: string, images: string[], maxTokens = 3000): Promise<unknown> {
  const key = process.env.NVIDIA_API_KEY;
  if (!key) throw new Error("AI yapılandırılmamış.");
  let res: Response;
  try {
    res = await fetch(NVIDIA_URL, {
      method: "POST",
      signal: AbortSignal.timeout(55_000),
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: process.env.NVIDIA_VISION_MODEL || "nvidia/nemotron-3.5-super-vl-120b-a12b",
        messages: [{ role: "user", content: [{ type: "text", text: prompt }, ...images.map((url) => ({ type: "image_url", image_url: { url } }))] }],
        temperature: 0.1,
        max_tokens: maxTokens,
        chat_template_kwargs: { enable_thinking: false },
      }),
    });
  } catch {
    throw new Error("Görüntü okuma servisi yanıt vermedi. Biraz sonra tekrar deneyin.");
  }
  if (!res.ok) {
    console.error("[vision]", res.status, (await res.text()).slice(0, 300));
    throw new Error("Görüntü okunamadı. Biraz sonra tekrar deneyin.");
  }
  const j = await res.json();
  const text = j?.choices?.[0]?.message?.content;
  const parsed = typeof text === "string" ? parseLooseJson(text) : null;
  if (!parsed) throw new Error("Görüntüden anlamlı bir tablo çıkmadı. Daha net bir fotoğraf deneyin.");
  return parsed;
}

async function requireReader() {
  const user = await getCurrentUser();
  if (!user.signedIn || !["admin", "coach", "student"].includes(user.role ?? "")) throw new Error("Bu işlem için yetkiniz yok.");
  rateLimit(user.userId);
  return user;
}

const KARNE_PROMPT = `Bu görüntü bir deneme sınavı karnesi. Yorum yapma, yalnızca görüntüde yazanı aynen aktar.
Sadece şu JSON'u döndür:
{"sinav":"başlıkta yazan sınav adı","sonuclar":[{"ders":"karnedeki ders adı","soru":0,"dogru":0,"yanlis":0,"bos":0}],"konular":[{"ders":"karnedeki ders adı","konu":"karnedeki konu veya kazanım adı","yanlis":0,"bos":0}]}
Görüntüde olmayan bir satırı ekleme. Okuyamadığın sayı için null yaz. Konu analizi yoksa "konular" boş liste olsun.`;

/** Karne fotoğrafı/PDF sayfası → ders sonuçları ve kataloğa eşlenmiş eksik konular. */
export const readKarne = createServerFn({ method: "POST" })
  .validator((d: unknown) => {
    const x = (d ?? {}) as Record<string, unknown>;
    if (!isExamKind(x.kind)) throw new Error("Sınav türünü seçin.");
    return { kind: x.kind as ExamKind, cur: curOf(x.curriculum), images: validImages(x.images) };
  })
  .handler(async ({ data }) => {
    await requireReader();
    const raw = (await callVision(KARNE_PROMPT, data.images)) as Record<string, unknown>;
    const mapped = mapKarne(data.kind, raw, data.cur);
    if (!mapped.rows.length && !mapped.groups.length && !mapped.topics.length) {
      throw new Error("Karnede ders sonucu bulunamadı. Sınav türünü ve fotoğrafı kontrol edin.");
    }
    return mapped;
  });

/** Tek soru fotoğrafı → ders ve konu önerisi (yalnız katalogdan; emin değilse konu boş). */
export const detectQuestionTopic = createServerFn({ method: "POST" })
  .validator((d: unknown) => {
    const x = (d ?? {}) as Record<string, unknown>;
    if (!isExamKind(x.kind)) throw new Error("Sınav türünü seçin.");
    const subject = typeof x.subject === "string" && EXAM_CATALOG[x.kind as ExamKind].some((s) => s.name === x.subject) ? (x.subject as string) : null;
    return { kind: x.kind as ExamKind, subject, cur: curOf(x.curriculum), images: validImages(x.image) };
  })
  .handler(async ({ data }) => {
    await requireReader();
    const all = catalog(data.kind, data.cur);
    const subjects = data.subject ? all.filter((s) => s.name === data.subject) : all;
    const list = Object.fromEntries(subjects.map((s) => [s.name, s.topics]));
    const prompt = `Görüntüde bir ${data.kind} sorusu var. Sorunun hangi derse ve konuya ait olduğunu belirle.
Ders ve konu adını AŞAĞIDAKİ listeden birebir seç; listede uygun konu yoksa konu için null yaz. Emin değilsen guven "dusuk" yaz. Soruyu çözme.
Liste: ${JSON.stringify(list)}
Sadece şu JSON'u döndür: {"ders":"...","konu":"...","guven":"yuksek|orta|dusuk","gerekce":"en fazla 1 kısa cümle"}`;
    const j = (await callVision(prompt, data.images, 400)) as Record<string, unknown>;
    const s = subjects.find((x) => x.name === j.ders)?.name ?? (data.subject ?? null);
    const def = s ? all.find((x) => x.name === s) : undefined;
    const topic = def && typeof j.konu === "string" && def.topics.includes(j.konu) ? j.konu : null;
    const confidence = j.guven === "yuksek" || j.guven === "orta" ? (j.guven as "yuksek" | "orta") : "dusuk";
    const reason = typeof j.gerekce === "string" ? j.gerekce.slice(0, 200) : "";
    return { subject: s, topic: confidence === "dusuk" ? null : topic, confidence, reason };
  });

const TABLE_PROMPT = `Bu görüntü bir deneme yayınının soru–konu (kazanım) tablosu veya cevap anahtarı. Yorum yapma, yalnızca yazanı aktar.
Her satır için ders adını, soru numarasını ve konu/kazanım adını yaz. Ders başlığı tablonun üstündeyse o derse ait tüm satırlara aynı ders adını yaz.
Sadece şu JSON'u döndür: {"sinav":"varsa başlık","satirlar":[{"ders":"...","soru_no":1,"konu":"..."}]}
Görüntüde olmayan satır ekleme.`;

/** Konu tablosu fotoğrafı → şablon haritası taslağı (koç/yönetici). */
export const readTopicTable = createServerFn({ method: "POST" })
  .validator((d: unknown) => {
    const x = (d ?? {}) as Record<string, unknown>;
    if (!isExamKind(x.kind)) throw new Error("Sınav türünü seçin.");
    const base = x.base && typeof x.base === "object" ? (x.base as Record<string, (string | null)[]>) : undefined;
    return { kind: x.kind as ExamKind, images: validImages(x.images), base };
  })
  .handler(async ({ data }) => {
    const user = await requireReader();
    if (user.role === "student") throw new Error("Şablonları koç hazırlar.");
    const raw = (await callVision(TABLE_PROMPT, data.images, 6000)) as Record<string, unknown>;
    const r = mapTemplateRows(data.kind, raw, data.base);
    return { title: typeof raw.sinav === "string" ? raw.sinav.slice(0, 120) : "", ...r };
  });
