import type { NextRequest } from "next/server";
import { getPublishedRecipe } from "@/features/recipes/get-recipe";
import { isValidSlug } from "@/features/recipes/recipe-detail";
import { fail } from "@/server/http";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;

  if (!isValidSlug(slug)) {
    return fail(400, {
      code: "VALIDATION_ERROR",
      message: "Identifiant de fiche invalide.",
    });
  }

  try {
    const recipe = await getPublishedRecipe(slug);
    if (!recipe)
      return fail(404, { code: "NOT_FOUND", message: "Fiche introuvable." });
    return Response.json(recipe);
  } catch (error) {
    console.error(error);
    return fail(500, {
      code: "INTERNAL_ERROR",
      message: "Une erreur est survenue.",
    });
  }
}
