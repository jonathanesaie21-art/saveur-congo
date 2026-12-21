import type { NextRequest } from "next/server";
import {
  listRecipes,
  createRecipe,
} from "@/features/recipes-admin/recipe-admin-queries";
import {
  parseRecipeListQuery,
  recipeInputSchema,
} from "@/features/recipes-admin/recipe-admin";
import {
  internalError,
  NO_STORE,
  readBody,
  respond,
} from "@/features/recipes-admin/route-helpers";
import { requireAction } from "@/server/require-action";

/** GET /api/v1/admin/recipes?status=&q=&page= : fiches (Rédacteur et Administrateur). */
export async function GET(request: NextRequest) {
  const auth = await requireAction("draft.write");
  if (!auth.ok) return auth.response;
  try {
    const page = await listRecipes(
      parseRecipeListQuery(new URL(request.url).searchParams),
    );
    return Response.json(page, { headers: NO_STORE });
  } catch (error) {
    return internalError(error);
  }
}

/** POST /api/v1/admin/recipes : crée un brouillon. */
export async function POST(request: NextRequest) {
  const auth = await requireAction("draft.write");
  if (!auth.ok) return auth.response;
  const body = await readBody(request, recipeInputSchema);
  if (!body.ok) return body.response;
  try {
    return respond(await createRecipe(body.data, auth.user), 201);
  } catch (error) {
    return internalError(error);
  }
}
