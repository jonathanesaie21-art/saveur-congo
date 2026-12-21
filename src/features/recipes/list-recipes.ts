import type { Paginated, RecipeListQuery, RecipeSummary } from "@/lib/contracts";
import { normalize } from "@/lib/normalize";
import { prisma } from "@/server/db";

type Query = RecipeListQuery & { page: number; limit: number };

export async function listRecipes(q: Query): Promise<Paginated<RecipeSummary>> {
  // department et locality sont des identifiants de territoire
  const territory = (filter: object) => ({
    territories: { some: { territory: { verified: true, ...filter } } },
  });

  const where = {
    status: "PUBLIEE" as const, // CV01
    AND: [
      q.query ? { searchName: { contains: normalize(q.query) } } : {},
      q.ingredient
        ? { ingredients: { some: { ingredient: { normalizedName: { contains: normalize(q.ingredient) } } } } }
        : {},
      q.category ? { category: { slug: q.category } } : {},
      q.department ? territory({ OR: [{ id: q.department }, { parentId: q.department }] }) : {},
      q.locality ? territory({ id: q.locality, type: "LOCALITE" }) : {},
    ],
  };

  const [total, rows] = await Promise.all([
    prisma.recipe.count({ where }),
    prisma.recipe.findMany({
      where,
      orderBy: [{ name: "asc" }, { id: "asc" }],
      skip: (q.page - 1) * q.limit,
      take: q.limit,
      select: {
        id: true,
        slug: true,
        name: true,
        description: true,
        category: { select: { id: true, slug: true, name: true } },
                media: {
          where: { rightsVerified: true },
          orderBy: [{ isPrimary: "desc" }, { id: "asc" }],
          select: { url: true },
          take: 1,
        },
      },
    }),
  ]);

  return {
    data: rows.map(({ media, ...recipe }) => ({ ...recipe, imageUrl: media[0]?.url ?? null })),
    meta: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) },
  };
}
