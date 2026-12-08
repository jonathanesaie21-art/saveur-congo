import type { NextRequest } from "next/server";
import { checkBusinessRules, contributionSchema, toFieldErrors } from "@/features/contributions/contribution-schema";
import { ContributionReferenceError, createContribution } from "@/features/contributions/create-contribution";
import { fail } from "@/server/http";

const MAX_BODY_BYTES = 100_000;

export async function POST(request: NextRequest) {
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    return fail(415, { code: "UNSUPPORTED_MEDIA_TYPE", message: "Le corps de la requête doit être du JSON." });
  }
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_BODY_BYTES) return fail(413, { code: "PAYLOAD_TOO_LARGE", message: "Contribution trop volumineuse." });

  const raw = await request.text();
  if (Buffer.byteLength(raw) > MAX_BODY_BYTES) {
    return fail(413, { code: "PAYLOAD_TOO_LARGE", message: "Contribution trop volumineuse." });
  }

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return fail(400, { code: "VALIDATION_ERROR", message: "Corps de requête JSON invalide." });
  }

  const parsed = contributionSchema.safeParse(json);
  if (!parsed.success) {
    return fail(400, { code: "VALIDATION_ERROR", message: "Certains champs sont invalides.", fields: toFieldErrors(parsed.error) });
  }

  const violations = checkBusinessRules(parsed.data);
  if (Object.keys(violations).length) {
    return fail(422, { code: "BUSINESS_RULE", message: "La contribution ne respecte pas les règles de dépôt.", fields: violations });
  }

  try {
    const created = await createContribution(parsed.data);
    // La réponse contient le secret de suivi : elle ne doit jamais être mise en cache.
    return Response.json(created, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof ContributionReferenceError) {
      return fail(422, { code: "BUSINESS_RULE", message: "Une référence envoyée est introuvable.", fields: error.fields });
    }
    console.error(error);
    return fail(500, { code: "INTERNAL_ERROR", message: "Une erreur est survenue." });
  }
}