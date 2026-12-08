import type {
  ContributionStatus,
  ModerationDetail,
  ModerationItem,
  Paginated,
  Role,
} from "@/lib/contracts";
import { canTransition } from "@/lib/contracts";
import { prisma } from "@/server/db";
import { payloadName } from "../contributions/tracking";
import {
  DECISION_ACTIONS,
  isVisibleToContributor,
  matchesQuery,
  toModerationDetail,
  toModerationItem,
  type ModerationQuery,
  type ModerationRow,
  type ParsedDecision,
} from "./moderation";

const SELECT = {
  id: true,
  publicId: true,
  type: true,
  status: true,
  payload: true,
  rights: true,
  moderatorComment: true,
  createdAt: true,
} as const;

const MAX_SCANNED = 500; // MVP : la recherche par nom se fait en mémoire sur les 500 plus récentes

/** Contributions soumises (hors brouillons), plus récentes d'abord. */
export async function listModeration(
  query: ModerationQuery,
): Promise<Paginated<ModerationItem>> {
  const rows = (await prisma.contribution.findMany({
    where: query.status
      ? { status: query.status }
      : { status: { not: "BROUILLON" } },
    orderBy: { createdAt: "desc" },
    take: MAX_SCANNED,
    select: SELECT,
  })) as ModerationRow[];

  const matching = rows.filter((row) => matchesQuery(row, query.q));
  const start = (query.page - 1) * query.limit;
  return {
    data: matching.slice(start, start + query.limit).map(toModerationItem),
    meta: {
      page: query.page,
      limit: query.limit,
      total: matching.length,
      totalPages: Math.max(1, Math.ceil(matching.length / query.limit)),
    },
  };
}

/** Détail d'une contribution (par identifiant public) avec son historique. */
export async function getModerationDetail(
  publicId: string,
): Promise<ModerationDetail | null> {
  const row = (await prisma.contribution.findUnique({
    where: { publicId },
    select: SELECT,
  })) as ModerationRow | null;
  if (!row || row.status === "BROUILLON") return null;

  const history = await prisma.auditLog.findMany({
    where: { targetType: "Contribution", targetId: row.id },
    orderBy: { createdAt: "desc" },
  });
  return toModerationDetail(row, history);
}

export type DecideResult =
  | { kind: "ok"; detail: ModerationDetail }
  | { kind: "not_found" }
  | { kind: "conflict"; current: ContributionStatus };

/**
 * Enregistre une décision. Le statut est vérifié deux fois : transition permise (409) et
 * verrou optimiste (la mise à jour n'a lieu que si le statut n'a pas bougé depuis la lecture).
 * « Accepter » ne publie jamais : le statut passe à ACCEPTEE, la publication est une autre action.
 */
export async function decideModeration(
  publicId: string,
  input: ParsedDecision,
  actor: { id: string; name: string; role: Role },
): Promise<DecideResult> {
  const row = (await prisma.contribution.findUnique({
    where: { publicId },
    select: SELECT,
  })) as ModerationRow | null;
  if (!row || row.status === "BROUILLON") return { kind: "not_found" };
  if (!canTransition(row.status, input.decision))
    return { kind: "conflict", current: row.status };

  const updated = await prisma.$transaction(async (tx) => {
    const { count } = await tx.contribution.updateMany({
      where: { id: row.id, status: row.status },
      data: {
        status: input.decision,
        ...(isVisibleToContributor(input.decision)
          ? { moderatorComment: input.comment }
          : {}),
      },
    });
    if (count === 0) return false;

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: DECISION_ACTIONS[input.decision],
        targetType: "Contribution",
        targetId: row.id,
        targetLabel: `${payloadName(row.payload)} · ${row.publicId}`,
        before: row.status,
        after: input.decision,
        comment: input.comment,
      },
    });
    return true;
  });

  if (!updated) {
    const now = await prisma.contribution.findUnique({
      where: { id: row.id },
      select: { status: true },
    });
    return { kind: "conflict", current: now?.status ?? row.status };
  }
  const detail = await getModerationDetail(publicId);
  return detail ? { kind: "ok", detail } : { kind: "not_found" };
}
