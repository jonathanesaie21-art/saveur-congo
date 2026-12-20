/** Règles pures de la page « Mon compte » : aucune dépendance, testables seules. */

export const SEARCH_RETENTION_DAYS = 90; // durée de conservation de l'historique des recherches
export const SEARCH_KEEP = 50; // nombre maximum de recherches gardées par compte

export type Errors = Record<string, string>;

const NAME_PATTERN = /^[\p{L}][\p{L}' -]*$/u;

function checkName(raw: unknown): { value: string; error?: string } {
  const value = typeof raw === "string" ? raw.replace(/\s+/g, " ").trim() : "";
  if (!value) return { value, error: "Obligatoire" };
  if (value.length > 60) return { value, error: "60 caractères maximum" };
  if (!NAME_PATTERN.test(value)) return { value, error: "Lettres, espaces, apostrophes et tirets seulement" };
  return { value };
}

export function parseProfile(raw: { firstName: unknown; lastName: unknown }) {
  const first = checkName(raw.firstName);
  const last = checkName(raw.lastName);
  const errors: Errors = {};
  if (first.error) errors.firstName = first.error;
  if (last.error) errors.lastName = last.error;
  if (Object.keys(errors).length) return { ok: false as const, errors, values: { firstName: first.value, lastName: last.value } };
  return { ok: true as const, data: { firstName: first.value, lastName: last.value } };
}

export function parsePasswordChange(raw: { current: unknown; next: unknown; confirm: unknown }) {
  const current = typeof raw.current === "string" ? raw.current : "";
  const next = typeof raw.next === "string" ? raw.next : "";
  const confirm = typeof raw.confirm === "string" ? raw.confirm : "";
  const errors: Errors = {};

  if (!current) errors.current = "Obligatoire";
  if (!next) errors.next = "Obligatoire";
  else if (next.length < 10) errors.next = "10 caractères minimum";
  else if (next.length > 200) errors.next = "200 caractères maximum";
  else if (!/\p{L}/u.test(next) || !/\d/.test(next)) errors.next = "Au moins une lettre et un chiffre";
  else if (next === current) errors.next = "Le nouveau mot de passe doit être différent de l’actuel";
  if (!confirm) errors.confirm = "Obligatoire";
  else if (next && confirm !== next) errors.confirm = "Les deux mots de passe sont différents";

  if (Object.keys(errors).length) return { ok: false as const, errors };
  return { ok: true as const, data: { current, next } };
}

/** Recherche à mémoriser : 2 à 100 caractères, espaces nettoyés. Sinon null (rien n'est enregistré). */
export function cleanSearch(raw: unknown): string | null {
  const value = typeof raw === "string" ? raw.replace(/\s+/g, " ").trim() : "";
  return value.length >= 2 && value.length <= 100 ? value : null;
}

export const retentionCutoff = (now: Date = new Date(), days = SEARCH_RETENTION_DAYS) =>
  new Date(now.getTime() - days * 86_400_000);