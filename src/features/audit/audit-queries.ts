import type { AuditLogEntry, Paginated } from "@/lib/contracts";
import { prisma } from "@/server/db";
import {
  buildWhere,
  toAuditEntry,
  type AuditQuery,
  type AuditRow,
  type AuditScope,
} from "./audit";

const SELECT = {
  id: true,
  actorName: true,
  actorRole: true,
  action: true,
  targetLabel: true,
  before: true,
  after: true,
  comment: true,
  createdAt: true,
} as const;

/** Journal d'audit, plus récent d'abord, limité au périmètre de l'utilisateur. */
export async function listAudit(
  query: AuditQuery,
  scope: AuditScope,
): Promise<Paginated<AuditLogEntry>> {
  const where = buildWhere(query, scope);
  const [total, rows] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (query.page - 1) * query.limit,
      take: query.limit,
      select: SELECT,
    }),
  ]);
  return {
    data: (rows as AuditRow[]).map(toAuditEntry),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

/** Responsables proposés dans le filtre (Administrateur seulement). */
export async function listAuditActors(): Promise<{ id: string; name: string }[]> {
  return prisma.user.findMany({
    where: { auditLogs: { some: {} } },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
}