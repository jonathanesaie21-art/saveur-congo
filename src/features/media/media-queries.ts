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
    },
  });
}