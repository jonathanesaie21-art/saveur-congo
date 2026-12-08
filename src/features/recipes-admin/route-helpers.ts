import type { z } from "zod";
import { toFieldErrors } from "@/features/contributions/contribution-schema";
import { fail } from "@/server/http";
import type { Result } from "./recipe-admin-queries";

export const NO_STORE = { "Cache-Control": "no-store" };
const MAX_BODY_BYTES = 40_000;

/** Convertit un résultat métier en réponse HTTP (contrat d'erreurs §11). */
export function respond<T>(result: Result<T>, status = 200): Response {
  switch (result.kind) {
    case "ok":
      return Response.json(result.data, { status, headers: NO_STORE });
    case "not_found":
      return fail(
        404,
        { code: "NOT_FOUND", message: "Élément introuvable." },
        NO_STORE,
      );
    case "forbidden":
      return fail(
        403,
        {
          code: "FORBIDDEN",
          message: "Action non autorisée pour votre rôle ou pour ce statut.",
        },
        NO_STORE,
      );
    case "conflict":
      return fail(
        409,
        { code: "STATUS_CONFLICT", message: result.message },
        NO_STORE,
      );
    case "invalid":
      return fail(
        422,
        {
          code: "BUSINESS_RULE",
          message: "La fiche ne respecte pas toutes les règles.",
          fields: result.fields,
        },
        NO_STORE,
      );
  }
}

export const internalError = (error: unknown) => {
  console.error(error);
  return fail(
    500,
    { code: "INTERNAL_ERROR", message: "Une erreur est survenue." },
    NO_STORE,
  );
};

/** Lit et valide un corps JSON : renvoie les données ou la réponse d'erreur (415, 413, 400). */
export async function readBody<S extends z.ZodType>(
  request: Request,
  schema: S,
): Promise<
  { ok: true; data: z.output<S> } | { ok: false; response: Response }
> {
  if (
    !request.headers
      .get("content-type")
      ?.toLowerCase()
      .includes("application/json")
  )
    return {
      ok: false,
      response: fail(
        415,
        {
          code: "UNSUPPORTED_MEDIA_TYPE",
          message: "Le corps de la requête doit être du JSON.",
        },
        NO_STORE,
      ),
    };
  const raw = await request.text();
  if (Buffer.byteLength(raw) > MAX_BODY_BYTES)
    return {
      ok: false,
      response: fail(
        413,
        { code: "PAYLOAD_TOO_LARGE", message: "Requête trop volumineuse." },
        NO_STORE,
      ),
    };
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return {
      ok: false,
      response: fail(
        400,
        {
          code: "VALIDATION_ERROR",
          message: "Corps de requête JSON invalide.",
        },
        NO_STORE,
      ),
    };
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success)
    return {
      ok: false,
      response: fail(
        400,
        {
          code: "VALIDATION_ERROR",
          message: "Certains champs sont invalides.",
          fields: toFieldErrors(parsed.error),
        },
        NO_STORE,
      ),
    };
  return { ok: true, data: parsed.data };
}
