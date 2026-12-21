import type { NextRequest } from "next/server";
import { MEDIA_ID_PATTERN } from "@/features/media/media";
import { setMediaRightsVerified } from "@/features/media/media-queries";
import { fail } from "@/server/http";
import { requireAction } from "@/server/require-action";

const NO_STORE = { "Cache-Control": "no-store" };
type Context = { params: Promise<{ id: string }> };

/** PATCH /api/v1/admin/media/{id} { verified: boolean } : validation des droits d'une photographie (moderation.decide). */
export async function PATCH(request: NextRequest, { params }: Context) {
  const result = await requireAction("moderation.decide");
  if (!result.ok) return result.response;

  const id = (await params).id;
  const notFound = () => fail(404, { code: "NOT_FOUND", message: "Photographie introuvable." }, NO_STORE);
  if (!MEDIA_ID_PATTERN.test(id)) return notFound();

  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    return fail(415, { code: "UNSUPPORTED_MEDIA_TYPE", message: "Le corps doit être du JSON." }, NO_STORE);
  }
  let body: unknown;
  try {
    body = JSON.parse(await request.text());
  } catch {
    return fail(400, { code: "VALIDATION_ERROR", message: "Corps de requête JSON invalide." }, NO_STORE);
  }
  const verified = (body as { verified?: unknown } | null)?.verified;
  if (typeof verified !== "boolean") {
    return fail(
      400,
      { code: "VALIDATION_ERROR", message: "Valeur invalide.", fields: { verified: "Booléen obligatoire" } },
      NO_STORE,
    );
  }

  try {
    const updated = await setMediaRightsVerified(id, verified, result.user);
    return updated ? Response.json(updated, { headers: NO_STORE }) : notFound();
  } catch (error) {
    console.error(error);
    return fail(500, { code: "INTERNAL_ERROR", message: "Une erreur est survenue." }, NO_STORE);
  }
}