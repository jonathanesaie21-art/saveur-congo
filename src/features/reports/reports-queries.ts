import type { Paginated, Role } from "@/lib/contracts";
import { prisma } from "@/server/db";
import { generatePublicId } from "@/server/tracking";
import {
  FEEDBACK_ACTIONS,
  canTreat,
  toReportDetail,
  toReportItem,
  type FeedbackKindValue,
  type FeedbackRow,
  type ParsedCorrection,
  type ParsedTreat,
  type ReportDetail,
  type ReportItem,
  type ReportsQuery,
} from "./reports";

const SELECT = {
  id: true,
  publicId: true,
  kind: true,
  status: true,
  content: true,
  reason: true,
  reference: true,
  email: true,
  createdAt: true,
  recipe: { select: { name: true, slug: true } },
} as const;

/**
 * Enregistre une correction ou un signalement sur une fiche PUBLIÉE (slug ou identifiant).
 * Ne modifie jamais la fiche (RG07, RG11) : la ligne attend la décision de l'équipe.
 */
export async function createFeedback(
  recipeRef: string,
  kind: FeedbackKindValue,
  input: ParsedCorrection & { reason?: FeedbackRow["reason"] },
): Promise<{ id: string } | null> {
  const recipe = await prisma.recipe.findFirst({
    where: { OR: [{ slug: recipeRef }, { id: recipeRef }], status: "PUBLIEE" },
    select: { id: true },
  });
  if (!recipe) return null;
  const publicId = generatePublicId();
  await prisma.feedback.create({
    data: {
      publicId,
      kind,
      recipeId: recipe.id,
      content: input.message,
      reference: input.source ?? null,
      email: input.contact?.email ?? null,
      reason: kind === "SIGNALEMENT" ? (input.reason ?? null) : null,
    },
  });
  return { id: publicId };
}

/** Liste (plus récents d'abord), filtrable par type et par statut. */
export async function listReports(
  query: ReportsQuery,
): Promise<Paginated<ReportItem>> {
  const where = {
    ...(query.kind ? { kind: query.kind } : {}),
    ...(query.status ? { status: query.status } : {}),
  };
  const [total, rows] = await Promise.all([
    prisma.feedback.count({ where }),
    prisma.feedback.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
      select: SELECT,
    }),
  ]);
  return {
    data: (rows as FeedbackRow[]).map(toReportItem),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getReportDetail(
  publicId: string,
): Promise<ReportDetail | null> {
  const row = (await prisma.feedback.findUnique({
    where: { publicId },
    select: SELECT,
  })) as FeedbackRow | null;
  if (!row) return null;
  const history = await prisma.auditLog.findMany({
    where: { targetType: "Feedback", targetId: row.id },
    orderBy: { createdAt: "desc" },
  });
  return toReportDetail(row, history);
}

export type TreatResult =
  | { kind: "ok"; detail: ReportDetail }
  | { kind: "not_found" }
  | { kind: "conflict" };

/** Marque comme traité (verrou optimiste) et écrit l'historique avec le commentaire. */
export async function treatReport(
  publicId: string,
  input: ParsedTreat,
  actor: { id: string; name: string; role: Role },
): Promise<TreatResult> {
  const row = (await prisma.feedback.findUnique({
    where: { publicId },
    select: SELECT,
  })) as FeedbackRow | null;
  if (!row) return { kind: "not_found" };
  if (!canTreat(row.status)) return { kind: "conflict" };

  const done = await prisma.$transaction(async (tx) => {
    const { count } = await tx.feedback.updateMany({
      where: { id: row.id, status: row.status },
      data: { status: "TRAITE" },
    });
    if (count === 0) return false;
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: FEEDBACK_ACTIONS[row.kind],
        targetType: "Feedback",
        targetId: row.id,
        targetLabel: `${row.recipe.name} · ${row.publicId}`,
        before: row.status,
        after: "TRAITE",
        comment: input.comment,
      },
    });
    return true;
  });
  if (!done) return { kind: "conflict" };
  const detail = await getReportDetail(publicId);
  return detail ? { kind: "ok", detail } : { kind: "not_found" };
}