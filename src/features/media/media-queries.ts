import type { Role } from "@/lib/contracts";
import { prisma } from "@/server/db";
import { MEDIA_ACTIONS, type ImageMime, type UploadMeta } from "./media";

export const mediaUrl = (id: string) => `/api/v1/media/${id}`;

/** Enregistre un fichier envoyé : droits déclarés par le contributeur, jamais vérifiés à ce stade. */
export async function createUploadedMedia(id: string, mimeType: ImageMime, meta: UploadMeta) {
  return prisma.media.create({
    data: {
      id,
      url: mediaUrl(id),
      mimeType,
      caption: meta.caption ?? null,
      author: meta.author ?? null,
      license: meta.license ?? null,
      sourceUrl: meta.sourceUrl ?? null,
      rightsDeclared: true,
      rightsVerified: false,
    },
    select: { id: true, url: true, mimeType: true },
  });
}

export async function getMediaForServing(id: string) {
  return prisma.media.findUnique({ where: { id }, select: { id: true, mimeType: true, rightsVerified: true } });
}

/** Un modérateur valide (ou retire la validation) des droits : l'action est historisée (AuditLog). */
export async function setMediaRightsVerified(
  id: string,
  verified: boolean,
  actor: { id: string; name: string; role: Role },
): Promise<{ id: string; rightsVerified: boolean } | null> {
  return prisma.$transaction(async (tx) => {
    const media = await tx.media.findUnique({
      where: { id },
      select: { id: true, caption: true, rightsDeclared: true, rightsVerified: true },
    });
    if (!media) return null;
    // On ne valide pas des droits que personne n'a déclarés.
    if (verified && !media.rightsDeclared) return null;
    if (media.rightsVerified === verified) return { id: media.id, rightsVerified: verified };

    await tx.media.update({ where: { id }, data: { rightsVerified: verified } });
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: verified ? MEDIA_ACTIONS.verified : MEDIA_ACTIONS.unverified,
        targetType: "Media",
        targetId: media.id,
        targetLabel: `${media.caption || "Photographie"} · ${media.id}`,
        before: media.rightsVerified ? "Droits validés" : "Droits non validés",
        after: verified ? "Droits validés" : "Droits non validés",
      },
    });
    return { id: media.id, rightsVerified: verified };
  });
}

/** Photographies rattachées à une contribution (identifiant public SC-XXXXXXXX). */
export async function listContributionMedia(publicId: string) {
  return prisma.media.findMany({
    where: { contribution: { publicId } },
    orderBy: { id: "asc" },
    select: {
      id: true,
      url: true,
      caption: true,
      author: true,
      rightsDeclared: true,
      rightsVerified: true,
      isPrimary: true,
      recipeId: true,
      recipe: { select: { name: true } },
    },
  });
}

/** Fiches proposées dans le menu « Rattacher à une fiche ». */
export async function listAttachableRecipes() {
  return prisma.recipe.findMany({
    orderBy: [{ name: "asc" }, { id: "asc" }],
    select: { id: true, name: true, status: true },
  });
}

export type AttachResult =
  | { kind: "ok"; recipeId: string | null; isPrimary: boolean }
  | { kind: "not_found" }
  | { kind: "recipe_not_found" }
  | { kind: "rights_not_verified" };

/**
 * Rattache une photographie à une fiche (recipeId) ou la retire de sa fiche (recipeId = null).
 * Seule une photographie aux droits validés peut être rattachée (RG08). « principale » remplace
 * l'ancienne photo principale de la fiche, qui reste rattachée comme photo secondaire.
 */
export async function setMediaRecipe(
  id: string,
  input: { recipeId: string | null; primary: boolean },
  actor: { id: string; name: string; role: Role },
): Promise<AttachResult> {
  return prisma.$transaction(async (tx) => {
    const media = await tx.media.findUnique({
      where: { id },
      select: {
        id: true,
        caption: true,
        rightsVerified: true,
        recipeId: true,
        recipe: { select: { name: true } },
      },
    });
    if (!media) return { kind: "not_found" } as const;

    if (input.recipeId === null) {
      await tx.media.update({
        where: { id },
        data: { recipeId: null, isPrimary: false },
      });
      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.role,
          action: MEDIA_ACTIONS.detached,
          targetType: "Media",
          targetId: media.id,
          targetLabel: `${media.caption || "Photographie"} · ${media.id}`,
          before: media.recipe?.name ?? "Aucune fiche",
          after: "Aucune fiche",
        },
      });
      return { kind: "ok", recipeId: null, isPrimary: false } as const;
    }

    if (!media.rightsVerified) return { kind: "rights_not_verified" } as const;
    const recipe = await tx.recipe.findUnique({
      where: { id: input.recipeId },
      select: { id: true, name: true },
    });
    if (!recipe) return { kind: "recipe_not_found" } as const;

    if (input.primary)
      await tx.media.updateMany({
        where: { recipeId: recipe.id, isPrimary: true, NOT: { id } },
        data: { isPrimary: false },
      });
    await tx.media.update({
      where: { id },
      data: { recipeId: recipe.id, isPrimary: input.primary },
    });
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: MEDIA_ACTIONS.attached,
        targetType: "Media",
        targetId: media.id,
        targetLabel: `${media.caption || "Photographie"} · ${media.id}`,
        before: media.recipe?.name ?? "Aucune fiche",
        after: `${recipe.name}${input.primary ? " (photo principale)" : ""}`,
      },
    });
    return { kind: "ok", recipeId: recipe.id, isPrimary: input.primary } as const;
  });
}