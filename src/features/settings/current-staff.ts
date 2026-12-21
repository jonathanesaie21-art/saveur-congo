import { auth } from "@/auth";
import { findStaffById, type StaffAccount } from "./settings-queries";
import { isSessionRevoked } from "./settings";

export type SessionUser = { id?: string; role?: unknown; signedAt?: number } | undefined;

/**
 * Compte de l'équipe correspondant à la session, relu en base.
 * Refus (null) : pas de session, membre du public, compte supprimé ou suspendu,
 * ou session ouverte avant le dernier changement de mot de passe.
 */
export async function staffFromSession(user: SessionUser): Promise<StaffAccount | null> {
  if (!user?.id || !user.role) return null;
  const account = await findStaffById(user.id);
  if (!account || !account.enabled) return null;
  if (isSessionRevoked(user.signedAt, account.passwordChangedAt)) return null;
  return account;
}

export async function currentStaff(): Promise<StaffAccount | null> {
  return staffFromSession((await auth())?.user);
}
