import { toFieldErrors } from "@/features/contributions/contribution-schema";
import { fail } from "@/server/http";
import { enforceRateLimit, isHoneypotTripped } from "@/server/public-guard";
import { generatePublicId } from "@/server/tracking";
import { createFeedback } from "./reports-queries";
import {
  RECEIPT_MESSAGE,
  RECIPE_REF_PATTERN,
  correctionSchema,
  reportSchema,
  type FeedbackKindValue,
} from "./reports";

const NO_STORE = { "Cache-Control": "no-store" };
const MAX_BODY_BYTES = 10_000;

/**
 * Traitement commun de POST /recipes/{slug}/corrections et /reports.
 * Ordre : limite de débit (429) → JSON (415, 413, 400) → champ piège → Zod (400) → fiche (404).
 */
export async function handleFeedback(
  request: Request,
  recipeRef: string,
  kind: FeedbackKindValue,
): Promise<Response> {
  const limited = enforceRateLimit(
    request.headers,
    kind === "CORRECTION" ? "correction" : "report",
    NO_STORE,
  );
  if (limited) return limited;

  if (!RECIPE_REF_PATTERN.test(recipeRef))
    return fail(
      404,
      { code: "NOT_FOUND", message: "Fiche introuvable." },
      NO_STORE,
    );

  if (
    !request.headers
      .get("content-type")
      ?.toLowerCase()
      .includes("application/json")
  )
    return fail(
      415,
      {
        code: "UNSUPPORTED_MEDIA_TYPE",
        message: "Le corps de la requête doit être du JSON.",
      },
      NO_STORE,
    );
  const raw = await request.text();
  if (Buffer.byteLength(raw) > MAX_BODY_BYTES)
    return fail(
      413,
      { code: "PAYLOAD_TOO_LARGE", message: "Message trop volumineux." },
      NO_STORE,
    );
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return fail(
      400,
      { code: "VALIDATION_ERROR", message: "Corps de requête JSON invalide." },
      NO_STORE,
    );
  }

  // Champ piège rempli = robot : faux succès, rien n'est enregistré.
  if (isHoneypotTripped(json))
    return Response.json(
      {
        id: generatePublicId(),
        status: "SIGNALEMENT_EN_ATTENTE",
        message: RECEIPT_MESSAGE,
      },
      { status: 201, headers: NO_STORE },
    );

  const parsed = (
    kind === "CORRECTION" ? correctionSchema : reportSchema
  ).safeParse(json);
  if (!parsed.success)
    return fail(
      400,
      {
        code: "VALIDATION_ERROR",
        message: "Certains champs sont invalides.",
        fields: toFieldErrors(parsed.error),
      },
      NO_STORE,
    );

  try {
    const created = await createFeedback(recipeRef, kind, parsed.data);
    if (!created)
      return fail(
        404,
        { code: "NOT_FOUND", message: "Fiche introuvable." },
        NO_STORE,
      );
    return Response.json(
      {
        id: created.id,
        status: "SIGNALEMENT_EN_ATTENTE",
        message: RECEIPT_MESSAGE,
      },
      { status: 201, headers: NO_STORE },
    );
  } catch (error) {
    console.error(error);
    return fail(
      500,
      { code: "INTERNAL_ERROR", message: "Une erreur est survenue." },
      NO_STORE,
    );
  }
}