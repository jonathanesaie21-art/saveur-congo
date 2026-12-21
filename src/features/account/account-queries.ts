import { prisma } from "@/server/db";
import { SEARCH_KEEP, cleanSearch, retentionCutoff } from "./account";

/** Le compte existe-t-il encore et est-il actif ? (un compte suspendu perd l'accès à cette page) */
export async function isMemberActive(id: string): Promise<boolean> {
  const member = await prisma.member.findUnique({ where: { id }, select: { enabled: true } });
  return member?.enabled === true;
}

export async function getAccount(id: string) {
  const [member, contributions, searches] = await Promise.all([
    prisma.member.findUnique({
      where: { id },
      select: {
        firstName: true,
        lastName: true,
        email: true,
        provider: true,
        notifyNewRecipes: true,
        recordSearches: true,
        createdAt: true,
      },
    }),
    prisma.contribution.count({ where: { memberId: id } }),
    prisma.memberSearch.findMany({
      where: { memberId: id, createdAt: { gte: retentionCutoff() } },
      orderBy: { createdAt: "desc" },
      take: SEARCH_KEEP,
      select: { id: true, query: true, createdAt: true },
    }),
  ]);
  return member ? { ...member, contributions, searches } : null;
}

export const updateProfile = (id: string, data: { firstName: string; lastName: string }) =>
  prisma.member.update({ where: { id }, data, select: { id: true } });

export const updatePreferences = (id: string, data: { notifyNewRecipes: boolean; recordSearches: boolean }) =>
  prisma.member.update({ where: { id }, data, select: { id: true } });

export async function getPasswordHash(id: string): Promise<string | null> {
  const member = await prisma.member.findUnique({ where: { id }, select: { passwordHash: true } });
  return member?.passwordHash ?? null;
}

export const setPasswordHash = (id: string, passwordHash: string) =>
  prisma.member.update({ where: { id }, data: { passwordHash }, select: { id: true } });

export const clearSearches = (memberId: string) => prisma.memberSearch.deleteMany({ where: { memberId } });

/**
 * Mémorise une recherche du catalogue pour un membre connecté qui l'accepte.
 * Ignore la répétition de la dernière recherche, purge au-delà de 90 jours et de 50 entrées.
 */
export async function recordSearch(memberId: string, raw: string): Promise<void> {
  const query = cleanSearch(raw);
  if (!query) return;

  const member = await prisma.member.findUnique({ where: { id: memberId }, select: { enabled: true, recordSearches: true } });
  if (!member?.enabled || !member.recordSearches) return;

  const last = await prisma.memberSearch.findFirst({
    where: { memberId },
    orderBy: { createdAt: "desc" },
    select: { query: true },
  });
  if (last?.query.toLowerCase() === query.toLowerCase()) return;

  await prisma.memberSearch.create({ data: { memberId, query } });
  await prisma.memberSearch.deleteMany({ where: { memberId, createdAt: { lt: retentionCutoff() } } });
  const surplus = await prisma.memberSearch.findMany({
    where: { memberId },
    orderBy: { createdAt: "desc" },
    skip: SEARCH_KEEP,
    select: { id: true },
  });
  if (surplus.length) await prisma.memberSearch.deleteMany({ where: { id: { in: surplus.map((s) => s.id) } } });
}

/** Rattache une contribution anonyme au compte, seulement si elle n'appartient encore à personne. */
export async function attachContribution(memberId: string, contributionId: string): Promise<boolean> {
  const { count } = await prisma.contribution.updateMany({
    where: { id: contributionId, memberId: null },
    data: { memberId },
  });
  return count === 1;
}