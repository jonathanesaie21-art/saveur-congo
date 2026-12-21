import type { NextRequest } from "next/server";
import { z } from "zod";
import { MEDIA_ID_PATTERN } from "@/features/media/media";
import { setMediaRecipe } from "@/features/media/media-queries";
import {
  internalError,
  NO_STORE,
  readBody,
} from "@/features/recipes-admin/route-helpers";
import { fail } from "@/server/http";
import { requireAction } from "@/server/require-action";

const bodySchema = z.object({
  recipeId: z.string().min(1).max(40).nullable(),
  primary: z.boolean().optional(),
});

type Context = { params: Promise<{ id: string }> };

/**
 * PATCH /api/v1/admin/media/{id}/recipe { recipeId: string | null, primary?: boolean }
 * Rattache la photographie à une fiche (ou la retire avec recipeId = null). Réservé à
 * l'Administrateur (recipe.publish) : la photo devient publique avec la fiche.
 */
export async function PATCH(request: NextRequest, { params }: Context) {
  const auth = await requireAction("recipe.publish");
  if (!auth.ok) return auth.response;

  const id = (await params).id;
  if (!MEDIA_ID_PATTERN.test(id))
    return fail(404, { code: "NOT_FOUND", message: "Photographie introuvable." }, NO_STORE);

  const body = await readBody(request, bodySchema);
  if (!body.ok) return body.response;

  try {
    const result = await setMediaRecipe(
      id,
      { recipeId: body.data.recipeId, primary: body.data.primary ?? false },
      auth.user,
    );
    switch (result.kind) {
      case "ok":
        return Response.json(result, { headers: NO_STORE });
      case "not_found":
        return fail(404, { code: "NOT_FOUND", message: "Photographie introuvable." }, NO_STORE);
      case "recipe_not_found":
        return fail(404, { code: "NOT_FOUND", message: "Fiche introuvable." }, NO_STORE);
      case "rights_not_verified":
        return fail(
          422,
          {
            code: "BUSINESS_RULE",
            message: "Validez d'abord les droits de la photographie.",
          },
          NO_STORE,
        );
    }
  } catch (error) {
    return internalError(error);
  }
}