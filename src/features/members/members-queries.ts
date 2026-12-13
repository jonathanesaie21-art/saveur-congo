import { prisma } from "@/server/db";

/** Vrai si l'adresse appartient à l'équipe (Administrateur, Modérateur, Rédacteur). */
export async function isStaffEmail(email: string): Promise<boolean> {
  return !!(await prisma.user.findUnique({ where: { email }, select: { id: true } }));
}

export const findMemberByEmail = (email: string) =>
  prisma.member.findUnique({
    where: { email },
    select: { id: true, firstName: true, lastName: true, email: true, passwordHash: true, enabled: true },
  });

export const isUniqueViolation = (error: unknown) =>
  typeof error === "object" && error !== null && (error as { code?: string }).code === "P2002";

export async function createMember(data: {
  firstName: string;
  lastName: string;
  email: string;
  passwordHash: string;
  notifyNewRecipes: boolean;
}) {
  return prisma.member.create({
    data: { ...data, provider: "PASSWORD", emailVerified: false },
    select: { id: true },
  });
}

/**
 * Compte créé ou retrouvé après une connexion Google (adresse vérifiée par Google).
 * Anti-détournement : si un compte existait avec un mot de passe et une adresse NON vérifiée,
 * ce mot de passe est supprimé (quelqu'un d'autre a pu l'inscrire avec cette adresse).
 */
export async function upsertGoogleMember(data: { email: string; firstName: string; lastName: string }) {
  const existing = await prisma.member.findUnique({
    where: { email: data.email },
    select: { id: true, emailVerified: true, passwordHash: true, enabled: true },
  });
  if (!existing) {
    return prisma.member.create({
      data: { ...data, provider: "GOOGLE", emailVerified: true },
      select: { id: true, enabled: true },
    });
  }
  if (!existing.emailVerified) {
    return prisma.member.update({
      where: { id: existing.id },
      data: { emailVerified: true, provider: "GOOGLE", passwordHash: null },
      select: { id: true, enabled: true },
    });
  }
  return { id: existing.id, enabled: existing.enabled };
}