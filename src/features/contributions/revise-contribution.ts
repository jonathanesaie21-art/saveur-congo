import type { ContributionTrackView } from "@/lib/contracts";
import { prisma } from "@/server/db";
import {
  applyRevision,
  REVISABLE_STATUS,
  RESUBMITTED_STATUS,
  type ParsedRevision,
} from "./revision";
import { TRACK_SELECT } from "./track-contribution";
import { payloadName, toTrackView, type TrackedRow } from "./tracking";

/**
 * Enregistre la réponse du contributeur : nouvelle version du contenu et retour en modération.
 * Renvoie null si le statut a changé entre-temps (un autre appel ou une décision de la modération) : réponse 409.
 */
export async function reviseContribution(
  row: TrackedRow,
  revision: ParsedRevision,
): Promise<ContributionTrackView | null> {
  const payload = JSON.parse(
    JSON.stringify(applyRevision(row.payload, revision, new Date())),
  );

  return prisma.$transaction(async (tx) => {
    const { count } = await tx.contribution.updateMany({
      // Verrou optimiste : la mise à jour n'a lieu que si rien n'a bougé depuis la lecture.
      where: { id: row.id, status: REVISABLE_STATUS, updatedAt: row.updatedAt },
      data: { payload, status: RESUBMITTED_STATUS },
    });
    if (count === 0) return null;

    await tx.auditLog.create({
      data: {
        actorName: "Contributeur anonyme",
        action: "Réponse à une correction",
        targetType: "Contribution",
        targetId: row.id,
        targetLabel: `${payloadName(row.payload)} · ${row.publicId}`,
        before: REVISABLE_STATUS,
        after: RESUBMITTED_STATUS,
        comment: revision.message,
      },
    });

    const updated = await tx.contribution.findUniqueOrThrow({
      where: { id: row.id },
      select: TRACK_SELECT,
    });
    return toTrackView(updated);
  });
}
