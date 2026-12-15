import { z } from "zod";
import type { AuthFailure } from "../../server/auth/authenticate";

z.config(z.locales.fr());

const NAME_PATTERN = /^[\p{L}][\p{L}' -]*$/u;
const name = z
  .string({ error: "Obligatoire" })
  .trim()
  .min(1, "Obligatoire")
  .max(60, "60 caractères maximum")
  .regex(NAME_PATTERN, "Lettres, espaces, apostrophes et tirets seulement");

export const registrationSchema = z
  .object({
    firstName: name,
    lastName: name,
    email: z
      .string({ error: "Obligatoire" })
      .trim()
      .toLowerCase()
      .min(1, "Obligatoire")
      .max(200, "200 caractères maximum")
      .pipe(z.email("Adresse e-mail invalide")),
    password: z
      .string({ error: "Obligatoire" })
      .min(10, "10 caractères minimum")
      .max(200, "200 caractères maximum")
      .refine((v) => /\p{L}/u.test(v) && /\d/.test(v), "Au moins une lettre et un chiffre"),
    confirmPassword: z.string({ error: "Obligatoire" }).min(1, "Obligatoire"),
    notifyNewRecipes: z.boolean(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Les deux mots de passe sont différents",
  });
export type Registration = z.output<typeof registrationSchema>;

export type RegistrationParse =
  | { ok: true; data: Registration }
  | { ok: false; errors: Record<string, string>; values: Record<string, string> };

const text = (value: FormDataEntryValue | null) => (typeof value === "string" ? value : "");

/** Lit le formulaire d'inscription. Les mots de passe ne sont jamais renvoyés dans `values`. */
export function parseRegistration(form: FormData): RegistrationParse {
  const input = {
    firstName: text(form.get("firstName")),
    lastName: text(form.get("lastName")),
    email: text(form.get("email")),
    password: text(form.get("password")),
    confirmPassword: text(form.get("confirmPassword")),
    notifyNewRecipes: form.get("notifyNewRecipes") === "on",
  };
  const parsed = registrationSchema.safeParse(input);
  if (parsed.success) return { ok: true, data: parsed.data };
  const errors: Record<string, string> = {};
  for (const issue of parsed.error.issues) errors[String(issue.path[0] ?? "form")] ??= issue.message;
  return {
    ok: false,
    errors,
    values: {
      firstName: input.firstName,
      lastName: input.lastName,
      email: input.email,
      notifyNewRecipes: input.notifyNewRecipes ? "on" : "",
    },
  };
}

/** Prénom et nom d'un profil Google (repli : on coupe le nom complet au premier espace). */
export function splitName(profile: { given_name?: unknown; family_name?: unknown; name?: unknown }) {
  const given = typeof profile.given_name === "string" ? profile.given_name.trim() : "";
  const family = typeof profile.family_name === "string" ? profile.family_name.trim() : "";
  if (given) return { firstName: given.slice(0, 60), lastName: family.slice(0, 60) };
  const full = typeof profile.name === "string" ? profile.name.trim() : "";
  const [first = "Membre", ...rest] = full.split(/\s+/).filter(Boolean);
  return { firstName: first.slice(0, 60), lastName: rest.join(" ").slice(0, 60) };
}

export type GoogleCheck =
  | { ok: true; email: string; firstName: string; lastName: string }
  | { ok: false; reason: "no_email" | "unverified" };

/** Google doit avoir vérifié l'adresse : sinon n'importe qui pourrait se faire passer pour un autre. */
export function checkGoogleProfile(profile: Record<string, unknown> | undefined): GoogleCheck {
  const email = typeof profile?.email === "string" ? profile.email.trim().toLowerCase() : "";
  if (!email) return { ok: false, reason: "no_email" };
  if (profile?.email_verified !== true) return { ok: false, reason: "unverified" };
  return { ok: true, email, ...splitName(profile ?? {}) };
}

/** Message sous le bon champ pour chaque cause d'échec de connexion. */
export const LOGIN_MESSAGES: Record<AuthFailure | "unavailable", { field: "email" | "password" | "form"; message: string }> = {
  invalid_email: { field: "email", message: "Adresse e-mail invalide : vérifiez la saisie (exemple : nom@domaine.com)." },
  unknown_email: { field: "email", message: "Aucun compte ne correspond à cette adresse e-mail." },
  disabled: { field: "email", message: "Ce compte est suspendu. Contactez l'équipe." },
  missing_password: { field: "password", message: "Saisissez votre mot de passe." },
  wrong_password: { field: "password", message: "Mot de passe incorrect." },
  google_only: {
    field: "email",
    message: "Ce compte a été créé avec Google : utilisez le bouton « Continuer avec Google ».",
  },
  unavailable: { field: "form", message: "Connexion impossible pour le moment. Réessayez plus tard." },
};

/** Messages affichés en haut de /connexion selon le paramètre ?erreur= (ou ?error= d'Auth.js). */
export const PAGE_NOTICES: Record<string, { tone: "info" | "error"; message: string }> = {
  "google-equipe": {
    tone: "info",
    message:
      "Cette adresse est celle de l'équipe éditoriale. Saisissez votre mot de passe pour accéder à l'administration.",
  },
  "google-email": { tone: "error", message: "Google n'a pas confirmé votre adresse e-mail : connexion impossible." },
  "google-indisponible": { tone: "error", message: "La connexion avec Google n'est pas encore activée." },
  suspendu: { tone: "error", message: "Ce compte est suspendu. Contactez l'équipe." },
  "mdp-change": {
    tone: "info",
    message: "Mot de passe modifié. Reconnectez-vous avec votre nouveau mot de passe.",
  },
  "session-expiree": {
    tone: "info",
    message: "Votre session n'est plus valide. Reconnectez-vous.",
  },
};
export const GENERIC_PAGE_ERROR = { tone: "error" as const, message: "Connexion avec Google impossible. Réessayez." };