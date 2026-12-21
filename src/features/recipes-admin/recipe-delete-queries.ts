import { can } from "@/lib/permissions";
import { prisma } from "@/server/db";
import type { Actor, Result } from "./recipe-admin-queries";
import {
  RECIPE_DELETE_ACTION,
  confirmationMatches,
  deletionComment,
} from "./recipe-delete";

/** Supprime définitivement une fiche et l'inscrit dans l'historique, en une seule transaction. */
export async function deleteRecipe(
  id: string,
  input: { confirmation: string; motif: string },
  actor: Actor,
): Promise<Result<{ id: string; name: string }>> {
  if (!can(actor.role, "recipe.delete")) return { kind: "forbidden" };

  const recipe = await prisma.recipe.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      slug: true,
      status: true,
      _count: {
        select: {
          ingredients: true,
          variants: true,
          appellations: true,
          territories: true,
          sources: true,
          testimonies: true,
          feedbacks: true,
          media: true,
          contributions: true,
        },
      },
    },
  });
  if (!recipe) return { kind: "not_found" };
  if (!confirmationMatches(recipe.name, input.confirmation)) {
    return {
      kind: "invalid",
      fields: {
        confirmation: "Saisissez exactement le nom de la fiche pour confirmer.",
      },
    };
  }

  const done = await prisma.$transaction(async (tx) => {
    // Un retour (correction, signalement) ne peut pas exister sans sa fiche : il disparaît avec elle.
    await tx.feedback.deleteMany({ where: { recipeId: id } });
    const { count } = await tx.recipe.deleteMany({ where: { id } });
    if (count === 0) return false; // supprimée entre-temps par quelqu'un d'autre

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: RECIPE_DELETE_ACTION,
        targetType: "Recipe",
        targetId: recipe.id,
        targetLabel: `${recipe.name} · ${recipe.slug}`,
        before: recipe.status,
        after: "Supprimée définitivement",
        comment: deletionComment(input.motif, recipe._count),
      },
    });
    return true;
  });

  return done
    ? { kind: "ok", data: { id: recipe.id, name: recipe.name } }
    : { kind: "not_found" };
}
