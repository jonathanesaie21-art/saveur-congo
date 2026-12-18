"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { parsePasswordChange, parseProfile } from "@/features/account/account";
import { parsePasswordSet } from "@/features/account/password-set";
import {
  attachContribution,
  clearSearches,
  getPasswordHash,
  isMemberActive,
  setPasswordHash,
  updatePreferences,
  updateProfile,
} from "@/features/account/account-queries";
import { findTrackedContribution } from "@/features/contributions/track-contribution";
import { PUBLIC_ID_PATTERN } from "@/features/contributions/tracking";
import { hashPassword, verifyPassword } from "@/server/password";
import { clientIp, rateLimit } from "@/server/rate-limit";

export type AccountState = {
  ok?: string;
  errors?: Record<string, string>;
  values?: Record<string, string>;
};

const WINDOW = 15 * 60_000;
const text = (value: FormDataEntryValue | null) =>
  typeof value === "string" ? value : "";

/** L'identité vient toujours de la SESSION : aucun identifiant n'est lu dans le formulaire. */
async function currentMember(): Promise<string> {
  const user = (await auth())?.user;
  if (user?.kind !== "member" || !user.id)
    redirect("/connexion?callbackUrl=%2Fcompte");
  if (!(await isMemberActive(user.id))) redirect("/connexion?erreur=suspendu");
  return user.id;
}

export async function updateProfileAction(
  _prev: AccountState,
  form: FormData,
): Promise<AccountState> {
  const id = await currentMember();
  const parsed = parseProfile({
    firstName: form.get("firstName"),
    lastName: form.get("lastName"),
  });
  if (!parsed.ok) return { errors: parsed.errors, values: parsed.values };
  await updateProfile(id, parsed.data);
  revalidatePath("/compte");
  return { ok: "Profil enregistré." };
}

export async function changePasswordAction(
  _prev: AccountState,
  form: FormData,
): Promise<AccountState> {
  const id = await currentMember();
  if (!rateLimit(`pwd:${id}`, { limit: 5, windowMs: WINDOW }).ok) {
    return {
      errors: { form: "Trop de tentatives. Réessayez dans quelques minutes." },
    };
  }
  const parsed = parsePasswordChange({
    current: form.get("current"),
    next: form.get("next"),
    confirm: form.get("confirm"),
  });
  if (!parsed.ok) return { errors: parsed.errors };

  const stored = await getPasswordHash(id);
  if (!stored)
    return {
      errors: {
        form: "Ce compte utilise Google : il n’a pas de mot de passe à changer.",
      },
    };
  if (!(await verifyPassword(parsed.data.current, stored))) {
    return { errors: { current: "Mot de passe actuel incorrect" } };
  }
  await setPasswordHash(id, await hashPassword(parsed.data.next));
  return { ok: "Mot de passe modifié." };
}

/** Compte créé avec Google : définir un mot de passe pour pouvoir aussi se connecter avec l'e-mail. */
export async function setPasswordAction(
  _prev: AccountState,
  form: FormData,
): Promise<AccountState> {
  const id = await currentMember();
  if (!rateLimit(`pwd-set:${id}`, { limit: 5, windowMs: WINDOW }).ok) {
    return {
      errors: { form: "Trop de tentatives. Réessayez dans quelques minutes." },
    };
  }
  if (await getPasswordHash(id)) {
    return {
      errors: {
        form: "Ce compte a déjà un mot de passe : utilisez « Changer le mot de passe ».",
      },
    };
  }
  const parsed = parsePasswordSet({ next: form.get("next"), confirm: form.get("confirm") });
  if (!parsed.ok) return { errors: parsed.errors };

  await setPasswordHash(id, await hashPassword(parsed.data.next));
  revalidatePath("/compte");
  return { ok: "Mot de passe défini. Vous pouvez maintenant vous connecter avec Google ou avec votre e-mail." };
}

export async function savePreferencesAction(
  _prev: AccountState,
  form: FormData,
): Promise<AccountState> {
  const id = await currentMember();
  await updatePreferences(id, {
    notifyNewRecipes: form.get("notifyNewRecipes") === "on",
    recordSearches: form.get("recordSearches") === "on",
  });
  revalidatePath("/compte");
  return { ok: "Préférences enregistrées." };
}

export async function clearSearchesAction(): Promise<void> {
  const id = await currentMember();
  await clearSearches(id);
  revalidatePath("/compte");
}

/** Rattache une ancienne contribution anonyme : l'identifiant ET le secret de suivi sont exigés. */
export async function linkContributionAction(
  _prev: AccountState,
  form: FormData,
): Promise<AccountState> {
  const id = await currentMember();
  const publicId = text(form.get("publicId")).trim().toUpperCase();
  const secret = text(form.get("secret")).trim();
  const values = { publicId };

  const errors: Record<string, string> = {};
  if (!PUBLIC_ID_PATTERN.test(publicId))
    errors.publicId = "Identifiant invalide (exemple : SC-AB12CD34)";
  if (!secret) errors.secret = "Obligatoire";
  if (Object.keys(errors).length) return { errors, values };

  const ip = clientIp(new Headers(await headers()));
  if (!rateLimit(`link:${id}:${ip}`, { limit: 5, windowMs: WINDOW }).ok) {
    return {
      errors: { form: "Trop de tentatives. Réessayez dans quelques minutes." },
      values,
    };
  }

  // Même message pour un identifiant inconnu et un secret faux (CV06).
  const found = await findTrackedContribution(publicId, secret);
  if (!found || !(await attachContribution(id, found.id))) {
    return {
      errors: {
        secret:
          "Identifiant ou code secret incorrect, ou contribution déjà rattachée à un compte",
      },
      values,
    };
  }
  revalidatePath("/compte");
  return { ok: `La contribution ${publicId} est rattachée à votre compte.` };
}
