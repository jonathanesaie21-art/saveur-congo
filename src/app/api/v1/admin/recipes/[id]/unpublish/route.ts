import type { NextRequest } from "next/server";
import { transitionRecipe } from "@/features/recipes-admin/recipe-admin-queries";
import { internalError, respond } from "@/features/recipes-admin/route-helpers";
import { requireAction } from "@/server/require-action";

/** POST /api/v1/admin/recipes/{id}/NOM */
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireAction("recipe.publish");
  if (!auth.ok) return auth.response;
  try {
    return respond(
      await transitionRecipe((await params).id, "unpublish", auth.user),
    );
  } catch (error) {
    return internalError(error);
  }
}
