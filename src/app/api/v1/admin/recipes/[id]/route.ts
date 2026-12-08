import type { NextRequest } from "next/server";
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
