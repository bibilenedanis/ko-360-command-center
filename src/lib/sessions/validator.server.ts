import type { PromptOutput } from "@/lib/report/prompt.types";
import { SessionBriefSchema } from "./brief.schema";
import type { SessionBrief } from "./brief.schema";

export class SessionBriefValidationError extends Error {
  constructor(
    message: string,
    public readonly errors: string[]
  ) {
    super(message);
    this.name = "SessionBriefValidationError";
  }
}

export function validateSessionBrief(output: PromptOutput): SessionBrief {
  const errors: string[] = [];

  const parsed = safeJsonParse(output.text, errors);
  if (!parsed) {
    throw new SessionBriefValidationError(
      "Session brief is not valid JSON",
      errors
    );
  }

  const zodResult = SessionBriefSchema.safeParse(normalize(parsed));
  if (!zodResult.success) {
    for (const issue of zodResult.error.issues) {
      errors.push(`${issue.path.join(".")}: ${issue.message}`);
    }
    throw new SessionBriefValidationError(
      "Session brief schema validation failed",
      errors
    );
  }

  runBusinessValidation(zodResult.data, errors);
  if (errors.length > 0) {
    throw new SessionBriefValidationError(
      "Session brief business validation failed",
      errors
    );
  }

  return zodResult.data;
}

function safeJsonParse(text: string, errors: string[]): unknown | null {
  let t = text.trim();
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) t = fence[1].trim();
  const a = t.indexOf("{"), b = t.lastIndexOf("}");
  if (a > 0 || (b >= 0 && b < t.length - 1)) t = t.slice(a, b + 1);
  try {
    return JSON.parse(t);
  } catch (e) {
    errors.push("Response is not valid JSON");
    return null;
  }
}

/** Az verili öğrencilerde model boş alan/boş madde döndürebilir: temizle, boş metni açıkça "veri yok" yap. */
function normalize(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") return raw;
  const x = { ...(raw as Record<string, unknown>) };
  const text = (v: unknown, fallback: string) => (typeof v === "string" && v.trim() ? v.trim() : fallback);
  const list = (v: unknown) =>
    (Array.isArray(v) ? v : typeof v === "string" ? [v] : [])
      .map((i) => (typeof i === "string" ? i.trim() : i && typeof i === "object" ? String(Object.values(i)[0] ?? "").trim() : ""))
      .filter((i) => i.length > 0);
  x.currentSituation = text(x.currentSituation, "Sistemde bu öğrenci için henüz yeterli kayıt yok.");
  x.progressSinceLastSession = text(x.progressSinceLastSession, "Önceki görüşme kaydı olmadığı için ilerleme değerlendirilemiyor.");
  for (const k of ["risks", "opportunities", "recommendedDiscussionTopics", "recommendedActions", "coachChecklist"]) x[k] = list(x[k]);
  const c = typeof x.confidence === "string" ? parseFloat(x.confidence) : x.confidence;
  x.confidence = typeof c === "number" && isFinite(c) ? Math.min(1, Math.max(0, c > 1 ? c / 100 : c)) : 0.3;
  return x;
}

function runBusinessValidation(brief: SessionBrief, errors: string[]): void {
  // Riskler/fırsatlar ve düşük güven, veri az olan yeni öğrencilerde meşrudur; reddedilmez (ürün kuralı: veri yetersizse açıkça söyle).
  if (brief.recommendedDiscussionTopics.length === 0) {
    errors.push(
      "recommendedDiscussionTopics: At least one discussion topic must be provided"
    );
  }

  if (brief.recommendedActions.length === 0) {
    errors.push(
      "recommendedActions: At least one recommended action must be provided"
    );
  }

}
