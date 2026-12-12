import type { NextRequest } from "next/server";
import { checkBusinessRules, contributionSchema, toFieldErrors } from "@/features/contributions/contribution-schema";
import { ContributionReferenceError, createContribution } from "@/features/contributions/create-contribution";
import { fail } from "@/server/http";
import { enforceRateLimit, fakeContributionReceipt, isHoneypotTripped } from "@/server/public-guard";

const MAX_BODY_BYTES = 100_000;
// La réponse contient le secret de suivi : elle ne doit jamais être mise en cache.
const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(request: NextRequest) {
  // 1. Limitation de débit (429) avant toute lecture du corps.
  const limited = enforceRateLimit(request.headers, "contribution", NO_STORE);
  if (limited) return limited;

  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    return fail(415, { code: "UNSUPPORTED_MEDIA_TYPE", message: "Le corps de la requête doit être du JSON." }, NO_STORE);
  }
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_BODY_BYTES) return fail(413, { code: "PAYLOAD_TOO_LARGE", message: "Contribution trop volumineuse." }, NO_STORE);

  const raw = await request.text();
  if (Buffer.byteLength(raw) > MAX_BODY_BYTES) {
    return fail(413, { code: "PAYLOAD_TOO_LARGE", message: "Contribution trop volumineuse." }, NO_STORE);
  }

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return fail(400, { code: "VALIDATION_ERROR", message: "Corps de requête JSON invalide." }, NO_STORE);
  }

  // 2. Anti-spam : champ piège rempli = robot. On répond « succès » sans rien enregistrer.
  if (isHoneypotTripped(json)) {
    return Response.json(fakeContributionReceipt(), { status: 201, headers: NO_STORE });
  }

  // 3. Validation Zod (400) puis règles métier (422).
  const parsed = contributionSchema.safeParse(json);
  if (!parsed.success) {
    return fail(400, { code: "VALIDATION_ERROR", message: "Certains champs sont invalides.", fields: toFieldErrors(parsed.error) }, NO_STORE);
  }

  const violations = checkBusinessRules(parsed.data);
  if (Object.keys(violations).length) {
    return fail(422, { code: "BUSINESS_RULE", message: "La contribution ne respecte pas les règles de dépôt.", fields: violations }, NO_STORE);
  }

  try {
    const created = await createContribution(parsed.data);
    return Response.json(created, { status: 201, headers: NO_STORE });
  } catch (error) {
    if (error instanceof ContributionReferenceError) {
      return fail(422, { code: "BUSINESS_RULE", message: "Une référence envoyée est introuvable.", fields: error.fields }, NO_STORE);
    }
    console.error(error);
    return fail(500, { code: "INTERNAL_ERROR", message: "Une erreur est survenue." }, NO_STORE);
  }
}