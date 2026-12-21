import type { NextRequest } from "next/server";
import { z } from "zod";
import { MOTIF_MAX, MOTIF_MIN } from "@/features/recipes-admin/recipe-delete";
import { deleteRecipe } from "@/features/recipes-admin/recipe-delete-queries";
import { recipeInputSchema } from "@/features/recipes-admin/recipe-admin";
import {
  getRecipeEditor,
  updateRecipe,
} from "@/features/recipes-admin/recipe-admin-queries";
import {
  internalError,
  NO_STORE,
  readBody,
  respond,
} from "@/features/recipes-admin/route-helpers";
import { fail } from "@/server/http";
import { requireAction } from "@/server/require-action";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, { params }: Context) {
  const auth = await requireAction("draft.write");
  if (!auth.ok) return auth.response;
  try {
    const recipe = await getRecipeEditor((await params).id);
    return recipe
      ? Response.json(recipe, { headers: NO_STORE })
      : fail(
          404,
          { code: "NOT_FOUND", message: "Fiche introuvable." },
          NO_STORE,
        );
  } catch (error) {
    return internalError(error);
  }
}

/** PATCH : le Rédacteur modifie uniquement les brouillons ; fiche à valider : Administrateur ; publiée : refusé (409). */
export async function PATCH(request: NextRequest, { params }: Context) {
  const auth = await requireAction("draft.write");
  if (!auth.ok) return auth.response;
  const body = await readBody(request, recipeInputSchema);
  if (!body.ok) return body.response;
  try {
    return respond(await updateRecipe((await params).id, body.data, auth.user));
  } catch (error) {
    return internalError(error);
  }
}

const deleteSchema = z.object({
  confirmation: z.string().max(200),
  motif: z
    .string()
    .trim()
    .min(MOTIF_MIN, `Motif obligatoire : ${MOTIF_MIN} caractères minimum.`)
    .max(MOTIF_MAX, `${MOTIF_MAX} caractères maximum.`),
});

/** DELETE : suppression définitive, Administrateur seulement, nom exact + motif obligatoires. */
export async function DELETE(request: NextRequest, { params }: Context) {
  const auth = await requireAction("recipe.delete");
  if (!auth.ok) return auth.response;
  const body = await readBody(request, deleteSchema);
  if (!body.ok) return body.response;
  try {
    const result = await deleteRecipe((await params).id, body.data, auth.user);
    if (result.kind === "invalid") {
      return fail(
        422,
        {
          code: "BUSINESS_RULE",
          message: "Confirmation incorrecte.",
          fields: result.fields,
        },
        NO_STORE,
      );
    }
    return respond(result);
  } catch (error) {
    return internalError(error);
  }
}
