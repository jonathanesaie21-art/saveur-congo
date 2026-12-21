import type { RecipeDetail } from "@/lib/contracts";
import { prisma } from "@/server/db";
import { toRecipeDetail } from "./recipe-detail";

const ingredientSelect = {
  quantity: true,
  unit: true,
  ingredient: { select: { name: true } },
} as const;

/**
 * Détail d'une fiche PUBLIÉE (CV01, CV02). Renvoie null si le slug n'existe pas
 * ou si la fiche n'est pas publiée : l'appelant répond 404 dans les deux cas,
 * sans révéler l'existence d'un brouillon.
 *
 * Filtres appliqués ici, côté serveur, pour ne jamais exposer :
 *  - un média dont les droits ne sont pas vérifiés (RG08, CV11)
 *  - un témoignage sans consentement
 *  - un territoire hors référentiel vérifié (CV04)
 */
export async function getPublishedRecipe(
  slug: string,
): Promise<RecipeDetail | null> {
  const row = await prisma.recipe.findFirst({
    where: { slug, status: "PUBLIEE" },
    select: {
      id: true,
      slug: true,
      name: true,
      description: true,
      steps: true,
      history: true,
      verification: true,
      publishedAt: true,
      updatedAt: true,
      category: { select: { id: true, slug: true, name: true } },
      ingredients: {
        select: ingredientSelect,
        orderBy: { ingredient: { name: "asc" } },
      },
      variants: {
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          context: true,
          servings: true,
          steps: true,
          ingredients: {
            select: ingredientSelect,
            orderBy: { ingredient: { name: "asc" } },
          },
          sources: { select: { id: true } },
        },
      },
      appellations: {
        select: { label: true, language: true, locality: true, sourceId: true },
      },
      territories: {
        where: { territory: { verified: true } },
        select: {
          precision: true,
          sourceId: true,
          territory: {
            select: { id: true, type: true, name: true, parentId: true },
          },
        },
      },
      testimonies: {
        where: { consent: true },
        orderBy: [{ date: "asc" }, { id: "asc" }],
        select: { id: true, content: true, authorCode: true, date: true },
      },
      sources: {
        select: { id: true, type: true, title: true, reference: true },
      },
      media: {
        where: { rightsVerified: true },
        orderBy: [{ isPrimary: "desc" }, { id: "asc" }],
        select: { id: true, url: true, caption: true },
      },
    },
  });

  return row ? toRecipeDetail(row) : null;
}
