"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { signOut } from "@/auth";
import { currentStaff } from "@/features/settings/current-staff";
import {
  buildEmailChangeMail,
  emailConfirmationUrl,
  newEmailToken,
  parseEmailChange,
  parsePasswordChange,
  parseProfile,
} from "@/features/settings/settings";
import {
  dropEmailRequests,
  isEmailTaken,
  saveEmailRequest,
  savePassword,
  saveProfile,
} from "@/features/settings/settings-queries";
import { appUrl, sendMail } from "@/server/mail";
import { hashPassword, verifyPassword } from "@/server/password";
import { rateLimit } from "@/server/rate-limit";

export type SettingsState = {
  errors?: Record<string, string>;
  /** Valeurs à remettre dans les champs (jamais les mots de passe). */
  values?: Record<string, string>;
  success?: string;
};

const WINDOW = 15 * 60_000;
const tooMany: SettingsState = {
  errors: { form: "Trop de tentatives. Réessayez dans quelques minutes." },
};

/** L'identité vient TOUJOURS de la session : aucun identifiant n'est lu dans le formulaire. */
async function requireStaff() {
  const account = await currentStaff();
  if (!account) redirect("/connexion");
  return account;
}

export async function updateProfileAction(
  _previous: SettingsState,
  form: FormData,
): Promise<SettingsState> {
  const account = await requireStaff();
  if (!rateLimit(`settings-profile:${account.id}`, { limit: 20, windowMs: WINDOW }).ok) return tooMany;

  const parsed = parseProfile(form);
  const typed = {
    firstName: String(form.get("firstName") ?? ""),
    lastName: String(form.get("lastName") ?? ""),
  };
  if (!parsed.ok) return { errors: parsed.errors, values: typed };

  const result = await saveProfile(account, parsed.data);
  if (result === "unchanged")
    return { success: "Rien à enregistrer : ces informations sont déjà à jour.", values: parsed.data };
  revalidatePath("/admin", "layout");
  return { success: "Nom enregistré. La modification figure dans votre historique.", values: parsed.data };
}

export async function requestEmailChangeAction(
  _previous: SettingsState,
  form: FormData,
): Promise<SettingsState> {
  const account = await requireStaff();
  if (!rateLimit(`settings-email:${account.id}`, { limit: 5, windowMs: WINDOW }).ok) return tooMany;

  const parsed = parseEmailChange(form);
  const typed = { newEmail: String(form.get("newEmail") ?? "") };
  if (!parsed.ok) return { errors: parsed.errors, values: typed };
  const { newEmail, currentPassword } = parsed.data;

  if (!(await verifyPassword(currentPassword, account.passwordHash)))
    return { errors: { currentPassword: "Mot de passe incorrect." }, values: typed };
  if (newEmail === account.email)
    return { errors: { newEmail: "C'est déjà votre adresse actuelle." }, values: typed };
  if (await isEmailTaken(newEmail))
    return { errors: { newEmail: "Cette adresse est déjà utilisée." }, values: typed };

  const { token, tokenHash, expiresAt } = newEmailToken();
  await saveEmailRequest(account.id, { newEmail, tokenHash, expiresAt });
  try {
    const mail = buildEmailChangeMail({
      firstName: account.firstName,
      link: emailConfirmationUrl(appUrl(), token),
    });
    const result = await sendMail({ to: newEmail, ...mail });
    return {
      success: result.sent
        ? `Un lien de confirmation a été envoyé à ${newEmail} (valable 1 heure). Votre adresse actuelle reste active jusqu'à la confirmation.`
        : `Mode développement : aucun courrier réel. Le lien de confirmation est affiché dans le terminal du serveur (valable 1 heure).`,
    };
  } catch (error) {
    console.error("[paramètres] envoi du courrier impossible :", error);
    await dropEmailRequests(account.id);
    return {
      errors: { form: "L'envoi du courrier a échoué. Vérifiez la configuration SMTP, puis réessayez." },
      values: typed,
    };
  }
}

export async function changePasswordAction(
  _previous: SettingsState,
  form: FormData,
): Promise<SettingsState> {
  const account = await requireStaff();
  if (!rateLimit(`settings-password:${account.id}`, { limit: 5, windowMs: WINDOW }).ok) return tooMany;

  const parsed = parsePasswordChange(form);
  if (!parsed.ok) return { errors: parsed.errors };
  if (!(await verifyPassword(parsed.data.currentPassword, account.passwordHash)))
    return { errors: { currentPassword: "Mot de passe incorrect." } };

  await savePassword(account, await hashPassword(parsed.data.newPassword));
  // Toutes les sessions sont coupées, la mienne aussi : je me reconnecte avec le nouveau mot de passe.
  await signOut({ redirectTo: "/connexion?erreur=mdp-change" });
  return {};
}
