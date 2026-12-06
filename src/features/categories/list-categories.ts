import type { Category } from "@/lib/contracts";
import { prisma } from "@/server/db";

/** Toutes les catégories, par ordre alphabétique (référentiel public, sans donnée sensible). */
export async function listCategories(): Promise<Category[]> {
  const rows = await prisma.category.findMany({
    orderBy: { name: "asc" },
    select: { id: true, slug: true, name: true, description: true },
  });
  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description ?? undefined,
  }));
}
