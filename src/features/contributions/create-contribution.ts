import type { ContributionCreated } from "@/lib/contracts";
import { prisma } from "@/server/db";
import { generatePublicId, generateSecret, hashSecret } from "@/server/tracking";
import { toPayload, type ParsedContribution } from "./contribution-schema";

/** Une référence envoyée (fiche, catégorie) n'existe pas : réponse 422. */
export class ContributionReferenceError extends Error {
  constructor(readonly fields: Record<string, string>) {
    super("Référence invalide");
  }
}

const isUniqueViolation = (error: unknown) =>
  typeof error === "object" && error !== null && (error as { code?: string }).code === "P2002";

/**
 * Enregistre une contribution anonyme au statut SOUMISE. Rien n'est publié (RG07).
 * Le secret de suivi n'est renvoyé qu'ici, une seule fois ; seule son empreinte est stockée (RG06).
 */
export async function createContribution(input: ParsedContribution): Promise<ContributionCreated> {
  const fields: Record<string, string> = {};

  if (input.recipeId) {
    const recipe = await prisma.recipe.findFirst({ where: { id: input.recipeId, status: "PUBLIEE" }, select: { id: true } });
    if (!recipe) fields.recipeId = "Fiche concernée introuvable.";
  }
  if (input.plat.categorieId) {
    const category = await prisma.category.findUnique({ where: { id: input.plat.categorieId }, select: { id: true } });
    if (!category) fields["plat.categorieId"] = "Catégorie inconnue.";
  }
  const mediaIds = input.mediaIds ?? [];
  if (mediaIds.length) {
    if (new Set(mediaIds).size !== mediaIds.length) fields.mediaIds = "Photographie en double.";
    else {
      // Seules des photographies envoyées et pas encore rattachées peuvent être jointes.
      const free = await prisma.media.count({
        where: { id: { in: mediaIds }, contributionId: null, recipeId: null },
      });
      if (free !== mediaIds.length) fields.mediaIds = "Photographie introuvable ou déjà utilisée.";
    }
  }
  if (Object.keys(fields).length) throw new ContributionReferenceError(fields);

  const secret = generateSecret();
  const secretHash = await hashSecret(secret);
  const payload = JSON.parse(JSON.stringify(toPayload(input)));

  // Collision d'identifiant public (très improbable) : on retente avec un nouvel identifiant.
  for (let attempt = 0; attempt < 5; attempt++) {
    const publicId = generatePublicId();
    try {
      await prisma.$transaction(async (tx) => {
        const created = await tx.contribution.create({
          data: {
            publicId,
            secretHash,
            type: input.type,
            status: "SOUMISE",
            payload,
            email: input.contact?.email || null,
            rights: input.declarationDroits,
            recipeId: input.recipeId ?? null,
            categoryId: input.plat.categorieId ?? null,
          },
          select: { id: true },
        });
        if (mediaIds.length) {
          // Verrou : une photographie ne peut appartenir qu'à une seule contribution.
          const { count } = await tx.media.updateMany({
            where: { id: { in: mediaIds }, contributionId: null, recipeId: null },
            data: { contributionId: created.id },
          });
          if (count !== mediaIds.length) {
            throw new ContributionReferenceError({ mediaIds: "Photographie introuvable ou déjà utilisée." });
          }
        }
      });
      return { submissionId: publicId, trackingSecret: secret, status: "SOUMISE", message: "Contribution reçue pour examen." };
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
    }
  }
  throw new Error("Impossible de générer un identifiant de suivi unique.");
}