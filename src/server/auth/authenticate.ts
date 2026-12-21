import type { Role } from "@/lib/contracts";
import { hashPassword, verifyPassword } from "@/server/password";

export type AuthUser = { id: string; name: string; email: string; role: Role };
type StoredUser = AuthUser & { passwordHash: string; enabled: boolean };
export type FindUserByEmail = (email: string) => Promise<StoredUser | null>;

/** Cause précise de l'échec : sert à afficher UN message sous le bon champ. */
export const AUTH_FAILURES = [
  "invalid_email", // adresse mal formée (champ e-mail)
  "unknown_email", // aucun compte avec cette adresse (champ e-mail)
  "disabled", // compte désactivé, mot de passe correct (champ e-mail)
  "missing_password", // mot de passe vide (champ mot de passe)
  "wrong_password", // mot de passe incorrect (champ mot de passe)
  "google_only", // compte créé avec Google, sans mot de passe (champ e-mail)
] as const;
export type AuthFailure = (typeof AUTH_FAILURES)[number];
export type AuthResult =
  | { ok: true; user: AuthUser }
  | { ok: false; reason: AuthFailure };

const MAX_LENGTH = 200;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Empreinte factice : on la vérifie même si l'e-mail n'existe pas, pour que le
// temps de réponse ne trahisse pas l'existence d'un compte.
let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= hashPassword("mot-de-passe-factice"));

/**
 * Vérifie un couple e-mail / mot de passe et dit précisément ce qui ne va pas.
 * Un compte désactivé n'est signalé qu'avec le BON mot de passe.
 */
export async function authenticate(
  credentials: Partial<Record<string, unknown>> | undefined,
  findUser: FindUserByEmail,
): Promise<AuthResult> {
  const email =
    typeof credentials?.email === "string"
      ? credentials.email.trim().toLowerCase()
      : "";
  const password =
    typeof credentials?.password === "string" ? credentials.password : "";

  if (!email || email.length > MAX_LENGTH || !EMAIL_PATTERN.test(email))
    return { ok: false, reason: "invalid_email" };
  if (!password) return { ok: false, reason: "missing_password" };

  const user = await findUser(email);
  const valid =
    password.length <= MAX_LENGTH &&
    (await verifyPassword(
      password,
      user?.passwordHash ?? (await getDummyHash()),
    ));

  if (!user) return { ok: false, reason: "unknown_email" };
  if (!valid) return { ok: false, reason: "wrong_password" };
  if (!user.enabled) return { ok: false, reason: "disabled" };

  return {
    ok: true,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  };
}
