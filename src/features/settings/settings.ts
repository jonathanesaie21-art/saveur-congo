import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";

/**
 * Paramètres de l'équipe (lot B) : prénom, nom, e-mail, mot de passe.
 * Règles : chacun ne modifie QUE son propre compte (l'identité vient de la session),
 * chaque changement est inscrit dans l'historique, jamais la valeur d'un mot de passe.
 * Ce fichier est pur (aucun accès base de données) : il se teste sans serveur.
 */

export const SETTINGS_ACTIONS = {
  name: "Modification du nom ou du prénom",
  email: "Modification de l'e-mail",
  password: "Changement de mot de passe",
} as const;

export const STAFF_PASSWORD_MIN = 12;
export const EMAIL_TOKEN_TTL_MS = 60 * 60 * 1000; // le lien de confirmation dure 1 heure

export type FieldErrors = Record<string, string>;
export type Parsed<T> =
  | { ok: true; data: T }
  | { ok: false; errors: FieldErrors };

const NAME_PATTERN = /^[\p{L}][\p{L}' -]*$/u;
const name = z
  .string({ error: "Obligatoire" })
  .trim()
  .min(1, "Obligatoire")
  .max(60, "60 caractères maximum")
  .regex(NAME_PATTERN, "Lettres, espaces, apostrophes et tirets seulement");

const secret = z
  .string({ error: "Obligatoire" })
  .min(1, "Obligatoire")
  .max(200, "200 caractères maximum");

export const profileSchema = z.object({ firstName: name, lastName: name });

export const emailChangeSchema = z.object({
  newEmail: z
    .string({ error: "Obligatoire" })
    .trim()
    .toLowerCase()
    .min(1, "Obligatoire")
    .max(200, "200 caractères maximum")
    .pipe(z.email("Adresse e-mail invalide")),
  currentPassword: secret,
});

export const passwordChangeSchema = z
  .object({
    currentPassword: secret,
    newPassword: z
      .string({ error: "Obligatoire" })
      .min(STAFF_PASSWORD_MIN, `${STAFF_PASSWORD_MIN} caractères minimum`)
      .max(200, "200 caractères maximum")
      .refine(
        (value) => /\p{L}/u.test(value) && /\d/.test(value),
        "Au moins une lettre et un chiffre",
      ),
    confirmPassword: secret,
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Les deux mots de passe sont différents",
  })
  .refine((d) => d.newPassword !== d.currentPassword, {
    path: ["newPassword"],
    message: "Le nouveau mot de passe doit être différent de l'actuel",
  });

function parse<T>(schema: z.ZodType<T>, input: Record<string, string>): Parsed<T> {
  const parsed = schema.safeParse(input);
  if (parsed.success) return { ok: true, data: parsed.data };
  const errors: FieldErrors = {};
  for (const issue of parsed.error.issues)
    errors[String(issue.path[0] ?? "form")] ??= issue.message;
  return { ok: false, errors };
}

const text = (value: FormDataEntryValue | null) =>
  typeof value === "string" ? value : "";

export const parseProfile = (form: FormData) =>
  parse(profileSchema, {
    firstName: text(form.get("firstName")),
    lastName: text(form.get("lastName")),
  });

export const parseEmailChange = (form: FormData) =>
  parse(emailChangeSchema, {
    newEmail: text(form.get("newEmail")),
    currentPassword: text(form.get("currentPassword")),
  });

export const parsePasswordChange = (form: FormData) =>
  parse(passwordChangeSchema, {
    currentPassword: text(form.get("currentPassword")),
    newPassword: text(form.get("newPassword")),
    confirmPassword: text(form.get("confirmPassword")),
  });

export const fullName = (firstName: string, lastName: string) =>
  `${firstName} ${lastName}`.replace(/\s+/g, " ").trim();

export type ProfilePlan =
  | { changed: false }
  | {
      changed: true;
      data: { firstName: string; lastName: string; name: string };
      entry: { action: string; before: string; after: string };
    };

/** Décide s'il y a quelque chose à enregistrer et ce qu'on inscrit dans l'historique (avant → après). */
export function planProfileChange(
  current: { firstName: string; lastName: string; name: string },
  next: { firstName: string; lastName: string },
): ProfilePlan {
  const before = fullName(current.firstName, current.lastName) || current.name;
  const after = fullName(next.firstName, next.lastName);
  const same =
    current.firstName === next.firstName && current.lastName === next.lastName;
  if (same) return { changed: false };
  return {
    changed: true,
    data: { firstName: next.firstName, lastName: next.lastName, name: after },
    entry: { action: SETTINGS_ACTIONS.name, before, after },
  };
}

/** Jeton envoyé par courrier. Seule son empreinte est enregistrée en base. */
export const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

export function newEmailToken(now: number = Date.now()) {
  const token = randomBytes(32).toString("base64url");
  return {
    token,
    tokenHash: hashToken(token),
    expiresAt: new Date(now + EMAIL_TOKEN_TTL_MS),
  };
}

export const isExpired = (expiresAt: Date, now: number = Date.now()) =>
  expiresAt.getTime() <= now;

/**
 * Une session ouverte AVANT le dernier changement de mot de passe est refusée.
 * `signedAt` = seconde de connexion (arrondie vers le bas) : dans le doute (même seconde), on ne coupe pas.
 */
export function isSessionRevoked(
  signedAt: number | undefined,
  passwordChangedAt: Date | null | undefined,
): boolean {
  if (!passwordChangedAt) return false;
  const signedSecond = typeof signedAt === "number" ? signedAt : 0;
  return (signedSecond + 1) * 1000 <= passwordChangedAt.getTime();
}

export const emailConfirmationUrl = (baseUrl: string, token: string) =>
  `${baseUrl.replace(/\/+$/, "")}/admin/settings/confirmer?token=${encodeURIComponent(token)}`;

export function buildEmailChangeMail(input: { firstName: string; link: string }) {
  const minutes = EMAIL_TOKEN_TTL_MS / 60_000;
  return {
    subject: "Confirmez votre nouvelle adresse e-mail · SaveurCongo",
    text: [
      `Bonjour ${input.firstName || ""}`.trim() + ",",
      "",
      "Vous avez demandé à utiliser cette adresse pour votre compte de l'équipe SaveurCongo.",
      `Pour confirmer, ouvrez ce lien (valable ${minutes} minutes, connexion à votre compte requise) :`,
      input.link,
      "",
      "Si vous n'êtes pas à l'origine de cette demande, ignorez ce message : rien ne sera modifié.",
    ].join("\n"),
  };
}

export function buildEmailChangedNotice(input: { firstName: string; newEmail: string }) {
  return {
    subject: "Votre adresse e-mail a été modifiée · SaveurCongo",
    text: [
      `Bonjour ${input.firstName || ""}`.trim() + ",",
      "",
      `L'adresse de votre compte SaveurCongo est maintenant ${input.newEmail}.`,
      "Si vous n'avez pas fait ce changement, contactez l'Administrateur sans attendre.",
    ].join("\n"),
  };
}
