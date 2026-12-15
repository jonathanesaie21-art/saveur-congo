import type { Role } from "@/lib/contracts";
import { prisma } from "@/server/db";
import { hashToken, isExpired, planProfileChange, SETTINGS_ACTIONS } from "./settings";

export type StaffAccount = {
  id: string;
  name: string;
  firstName: string;
  lastName: string;
  email: string;
  role: Role;
  enabled: boolean;
  passwordHash: string;
  passwordChangedAt: Date | null;
};

const SELECT = {
  id: true,
  name: true,
  firstName: true,
  lastName: true,
  email: true,
  role: true,
  enabled: true,
  passwordHash: true,
  passwordChangedAt: true,
} as const;

export const findStaffById = (id: string): Promise<StaffAccount | null> =>
  prisma.user.findUnique({ where: { id }, select: SELECT });

const isUniqueViolation = (error: unknown) =>
  typeof error === "object" && error !== null && (error as { code?: string }).code === "P2002";

/** Une adresse est prise si elle existe chez l'équipe OU chez le public. */
export async function isEmailTaken(email: string): Promise<boolean> {
  const [staff, member] = await Promise.all([
    prisma.user.findUnique({ where: { email }, select: { id: true } }),
    prisma.member.findUnique({ where: { email }, select: { id: true } }),
  ]);
  return !!(staff || member);
}

type Audit = { action: string; before: string | null; after: string | null; comment?: string };

const auditData = (account: StaffAccount, entry: Audit) => ({
  actorId: account.id,
  actorName: account.name,
  actorRole: account.role,
  action: entry.action,
  targetType: "User",
  targetId: account.id,
  targetLabel: `${account.name} · ${account.email}`,
  before: entry.before,
  after: entry.after,
  comment: entry.comment ?? null,
});

export async function saveProfile(
  account: StaffAccount,
  next: { firstName: string; lastName: string },
): Promise<"saved" | "unchanged"> {
  const plan = planProfileChange(account, next);
  if (!plan.changed) return "unchanged";
  await prisma.$transaction([
    prisma.user.update({ where: { id: account.id }, data: plan.data }),
    prisma.auditLog.create({ data: auditData(account, plan.entry) }),
  ]);
  return "saved";
}

export async function savePassword(account: StaffAccount, passwordHash: string) {
  await prisma.$transaction([
    prisma.user.update({
      where: { id: account.id },
      data: { passwordHash, passwordChangedAt: new Date() },
    }),
    prisma.emailChangeRequest.deleteMany({ where: { userId: account.id } }),
    prisma.auditLog.create({
      data: auditData(account, {
        action: SETTINGS_ACTIONS.password,
        before: null,
        after: null,
        comment: "Mot de passe modifié ; les autres sessions ont été fermées.",
      }),
    }),
  ]);
}

/** Une seule demande en attente par compte : la nouvelle remplace l'ancienne. */
export async function saveEmailRequest(
  userId: string,
  data: { newEmail: string; tokenHash: string; expiresAt: Date },
) {
  await prisma.$transaction([
    prisma.emailChangeRequest.deleteMany({ where: { userId } }),
    prisma.emailChangeRequest.create({ data: { userId, ...data } }),
  ]);
}

export const dropEmailRequests = (userId: string) =>
  prisma.emailChangeRequest.deleteMany({ where: { userId } });

export type ConfirmOutcome =
  | { kind: "ok"; oldEmail: string; newEmail: string }
  | { kind: "invalid" }
  | { kind: "expired" }
  | { kind: "taken" };

/** Confirme le changement d'e-mail. Le jeton doit appartenir au compte connecté. */
export async function confirmEmailChange(
  account: StaffAccount,
  token: string,
): Promise<ConfirmOutcome> {
  if (!token || token.length > 200) return { kind: "invalid" };
  const request = await prisma.emailChangeRequest.findUnique({
    where: { tokenHash: hashToken(token) },
  });
  if (!request || request.userId !== account.id) return { kind: "invalid" };
  if (isExpired(request.expiresAt)) {
    await prisma.emailChangeRequest.delete({ where: { id: request.id } });
    return { kind: "expired" };
  }
  if (await isEmailTaken(request.newEmail)) return { kind: "taken" };

  try {
    await prisma.$transaction([
      prisma.user.update({ where: { id: account.id }, data: { email: request.newEmail } }),
      prisma.emailChangeRequest.deleteMany({ where: { userId: account.id } }),
      prisma.auditLog.create({
        data: {
          ...auditData(account, {
            action: SETTINGS_ACTIONS.email,
            before: account.email,
            after: request.newEmail,
          }),
          targetLabel: `${account.name} · ${request.newEmail}`,
        },
      }),
    ]);
  } catch (error) {
    if (isUniqueViolation(error)) return { kind: "taken" };
    throw error;
  }
  return { kind: "ok", oldEmail: account.email, newEmail: request.newEmail };
}
