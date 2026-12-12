import type { Category, RecipeSummary } from "@/lib/contracts";
import { listCategories } from "@/features/categories/list-categories";
import { listRecipes } from "@/features/recipes/list-recipes";

/** Données de l'accueil. Une base arrêtée ne doit pas casser la page : les sections concernées sont simplement omises. */
export async function getHomeData(): Promise<{
  recipes: RecipeSummary[];
  categories: Category[];
}> {
  try {
    const [recipes, categories] = await Promise.all([
      listRecipes({ page: 1, limit: 3 }),
      listCategories(),
    ]);
    return { recipes: recipes.data, categories };
  } catch (error) {
    console.error("[accueil] données indisponibles :", error);
    return { recipes: [], categories: [] };
  }
}
