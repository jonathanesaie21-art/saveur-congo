import type { Role } from "@/lib/contracts";
import { hashPassword, verifyPassword } from "@/server/password";
import {
  authenticate,
  type AuthFailure,
  type FindUserByEmail,
} from "./authenticate";

export type StoredMember = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  /** Vide pour un compte créé avec Google. */
  passwordHash: string | null;
  enabled: boolean;
};
export type FindMemberByEmail = (email: string) => Promise<StoredMember | null>;

export type AnyAuthUser = {
  id: string;
  name: string;
  email: string;
  /** Présent seulement pour l'équipe : un membre du public n'a jamais de rôle. */
  role?: Role;
  kind: "staff" | "member";
};
export type AnyAuthResult =
  | { ok: true; user: AnyAuthUser }
  | { ok: false; reason: AuthFailure };

const MAX_LENGTH = 200;
let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= hashPassword("mot-de-passe-factice"));

/**
 * Connexion unique : l'équipe d'abord, puis les membres du public.
 * Une adresse de l'équipe avec un mauvais mot de passe est refusée, sans jamais essayer les membres.
 */
export async function authenticateAny(
  credentials: Partial<Record<string, unknown>> | undefined,
  finders: { findStaff: FindUserByEmail; findMember: FindMemberByEmail },
): Promise<AnyAuthResult> {
  const staff = await authenticate(credentials, finders.findStaff);
  if (staff.ok) return { ok: true, user: { ...staff.user, kind: "staff" } };
  if (staff.reason !== "unknown_email") return staff;

  // Adresse inconnue de l'équipe : les contrôles de forme sont déjà passés.
  const email = String(credentials?.email ?? "")
    .trim()
    .toLowerCase();
  const password = String(credentials?.password ?? "");
  const member = await finders.findMember(email);
  if (!member) return { ok: false, reason: "unknown_email" };

  if (!member.passwordHash) {
    await verifyPassword(password, await getDummyHash()); // même durée que les autres cas
    return { ok: false, reason: "google_only" };
  }
  const valid =
    password.length <= MAX_LENGTH &&
    (await verifyPassword(password, member.passwordHash));
  if (!valid) return { ok: false, reason: "wrong_password" };
  if (!member.enabled) return { ok: false, reason: "disabled" };

  return {
    ok: true,
    user: {
      id: member.id,
      name: `${member.firstName} ${member.lastName}`.trim(),
      email: member.email,
      kind: "member",
    },
  };
}