import { z } from "zod";
import { CONTRIBUTION_TYPES } from "../../lib/contracts";

z.config(z.locales.fr());

const text = (max: number) =>
  z.string({ error: "Obligatoire" }).trim().min(1, "Obligatoire").max(max, `${max} caractères maximum`);
const optionalText = (max: number) =>
  z.string().trim().max(max, `${max} caractères maximum`).transform((v) => v || undefined).optional();
const id = z.string({ error: "Identifiant invalide" }).trim().min(1, "Identifiant invalide").max(40, "Identifiant invalide");

/** Corps de POST /api/v1/contributions (cadrage §11). Les champs inconnus (ex. « media ») sont ignorés. */
export const contributionSchema = z.object({
  type: z.enum(CONTRIBUTION_TYPES, { error: "Type de contribution inconnu" }),
  recipeId: id.optional(),
  plat: z.object({
    nom: text(120),
    description: text(5000),
    categorieId: id.optional(),
  }),
  ingredients: z.array(z.object({ nom: text(100), quantite: optionalText(50), unite: optionalText(30) })).max(60, "60 ingrédients maximum").optional(),
  etapes: z.array(text(1500)).max(40, "40 étapes maximum").optional(),
  territoires: z.array(id).max(20, "20 territoires maximum").optional(),
  sources: z
    .array(z.object({ type: z.enum(["ECRITE", "TEMOIGNAGE", "TERRAIN"], { error: "Type de source inconnu" }), reference: text(500) }))
    .max(20, "20 sources maximum")
    .optional(),
  // L'envoi de photos arrive avec l'issue #13 : tant que l'upload n'existe pas, aucun média ne peut être rattaché.
  mediaIds: z.array(z.string()).max(0, "L'ajout de photographies n'est pas encore disponible").optional(),
  contact: z
    .object({
      email: z
        .string()
        .trim()
        .toLowerCase()
        .max(254, "254 caractères maximum")
        .refine((v) => v === "" || z.email().safeParse(v).success, "Adresse e-mail invalide")
        .optional(),
    })
    .optional(),
  declarationDroits: z.boolean({ error: "La déclaration de droits est obligatoire" }),
});

export type ParsedContribution = z.output<typeof contributionSchema>;

/** Erreurs par champ pour les réponses 400 : { "plat.nom": "Obligatoire" }. */
export function toFieldErrors(error: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    fields[key] ??= issue.message;
  }
  return fields;
}

/** Règles métier (réponse 422) : valides en forme, mais non recevables. */
export function checkBusinessRules(input: ParsedContribution): Record<string, string> {
  const violations: Record<string, string> = {};
  if (input.declarationDroits !== true) {
    violations.declarationDroits = "La déclaration de droits et d'autorisations est obligatoire.";
  }
  if (input.type === "RECETTE") {
    if (!input.ingredients?.length) violations.ingredients = "Au moins un ingrédient est requis pour proposer un plat.";
    if (!input.etapes?.length) violations.etapes = "Au moins une étape de préparation est requise pour proposer un plat.";
  }
  return violations;
}

/** Contenu stocké en base (colonne payload). L'e-mail et les droits ont leurs propres colonnes. */
export function toPayload(input: ParsedContribution) {
  return {
    plat: { nom: input.plat.nom, description: input.plat.description },
    ingredients: input.ingredients ?? [],
    etapes: input.etapes ?? [],
    territoires: input.territoires ?? [],
    sources: input.sources ?? [],
  };
}