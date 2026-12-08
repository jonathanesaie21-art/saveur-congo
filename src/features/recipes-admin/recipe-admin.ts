import { z } from "zod";
import type { RecipeStatus, Role } from "../../lib/contracts";
import { normalize } from "../../lib/normalize";
import { can } from "../../lib/permissions";

z.config(z.locales.fr());

const text = (max: number) =>
  z
    .string({ error: "Obligatoire" })
    .trim()
    .min(1, "Obligatoire")
    .max(max, `${max} caractères maximum`);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `${max} caractères maximum`)
    .transform((v) => v || undefined)
    .optional();

/** Corps de POST /admin/recipes et PATCH /admin/recipes/{id}. Un brouillon peut être incomplet (sauf nom et catégorie). */
export const recipeInputSchema = z.object({
  name: text(120),
  categoryId: text(40),
  description: z
    .string()
    .trim()
    .max(5000, "5000 caractères maximum")
    .default(""),
  history: optionalText(5000),
  ingredients: z
    .array(
      z.object({
        name: text(100),
        quantity: optionalText(50),
        unit: optionalText(30),
      }),
    )
    .max(60, "60 ingrédients maximum")
    .default([]),
  steps: z.array(text(1500)).max(40, "40 étapes maximum").default([]),
  sources: z
    .array(
      z.object({
        id: z.string().trim().max(40).optional(),
        type: z.enum(["ECRITE", "TEMOIGNAGE", "TERRAIN"], {
          error: "Type de source inconnu",
        }),
        title: text(200),
        reference: optionalText(500),
      }),
    )
    .max(20, "20 sources maximum")
    .default([]),
});
export type RecipeInput = z.output<typeof recipeInputSchema>;

/** Corps de POST/PATCH /admin/categories. */
export const categoryInputSchema = z.object({
  name: text(80),
  description: optionalText(300),
});
export type CategoryInput = z.output<typeof categoryInputSchema>;

/** « Poulet à la moambé » devient « poulet-a-la-moambe ». */
export const slugify = (value: string): string =>
  normalize(value)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/, "") || "fiche";

/** Deux ingrédients de même nom (sans accents ni casse) sont refusés : la clé en base est (fiche, ingrédient). */
export function duplicateIngredients(
  input: RecipeInput,
): Record<string, string> {
  const seen = new Set<string>();
  for (const i of input.ingredients) {
    const key = normalize(i.name);
    if (seen.has(key))
      return { ingredients: `L'ingrédient « ${i.name} » apparaît deux fois.` };
    seen.add(key);
  }
  return {};
}

/**
 * Qui peut modifier une fiche selon son statut :
 * - BROUILLON : le Rédacteur et l'Administrateur ;
 * - A_VALIDER : l'Administrateur seulement (le Rédacteur l'a transmise) ;
 * - PUBLIEE : personne (il faut d'abord la dépublier).
 */
export function canEditRecipe(
  role: Role | undefined,
  status: RecipeStatus,
): boolean {
  if (status === "BROUILLON") return can(role, "draft.write");
  if (status === "A_VALIDER") return can(role, "recipe.publish");
  return false;
}

export interface PublicationCheck {
  name: string;
  description: string;
  categoryId: string | null;
  sourceCount: number;
  media: { rightsDeclared: boolean }[];
}

/** Contrôle avant transmission et publication (nom, description, catégorie, sources, droits des photos). */
export function publicationProblems(
  recipe: PublicationCheck,
): Record<string, string> {
  const problems: Record<string, string> = {};
  if (!recipe.name.trim()) problems.name = "Le nom est obligatoire.";
  if (!recipe.description.trim())
    problems.description = "La description est obligatoire.";
  if (!recipe.categoryId) problems.categoryId = "La catégorie est obligatoire.";
  if (recipe.sourceCount < 1)
    problems.sources = "Au moins une source est obligatoire.";
  if (recipe.media.some((m) => !m.rightsDeclared))
    problems.media = "Les droits d'une photographie ne sont pas déclarés.";
  return problems;
}

export const RECIPE_ACTIONS = {
  create: "Création de la fiche",
  update: "Modification de la fiche",
  submit: "Transmission pour validation",
  publish: "Publication",
  unpublish: "Dépublication",
} as const;

export interface RecipeEditorView {
  id: string;
  slug: string;
  name: string;
  description: string;
  categoryId: string;
  history: string;
  status: RecipeStatus;
  publishedAt: string | null;
  updatedAt: string;
  ingredients: { name: string; quantity: string; unit: string }[];
  steps: string[];
  sources: {
    id: string;
    type: "ECRITE" | "TEMOIGNAGE" | "TERRAIN";
    title: string;
    reference: string;
  }[];
}

export interface RecipeEditorRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  categoryId: string;
  history: string | null;
  status: RecipeStatus;
  publishedAt: Date | null;
  updatedAt: Date;
  steps: string[];
  ingredients: {
    quantity: string | null;
    unit: string | null;
    ingredient: { name: string };
  }[];
  sources: {
    id: string;
    type: "ECRITE" | "TEMOIGNAGE" | "TERRAIN";
    title: string;
    reference: string | null;
  }[];
}

export const toEditorView = (row: RecipeEditorRow): RecipeEditorView => ({
  id: row.id,
  slug: row.slug,
  name: row.name,
  description: row.description,
  categoryId: row.categoryId,
  history: row.history ?? "",
  status: row.status,
  publishedAt: row.publishedAt?.toISOString() ?? null,
  updatedAt: row.updatedAt.toISOString(),
  steps: row.steps,
  ingredients: row.ingredients.map((i) => ({
    name: i.ingredient.name,
    quantity: i.quantity ?? "",
    unit: i.unit ?? "",
  })),
  sources: row.sources.map((s) => ({
    id: s.id,
    type: s.type,
    title: s.title,
    reference: s.reference ?? "",
  })),
});

/** Paramètres de la liste des fiches : valeurs inconnues ignorées. */
export function parseRecipeListQuery(params: URLSearchParams) {
  const status = params.get("status") ?? "";
  const page = Number.parseInt(params.get("page") ?? "1", 10);
  return {
    status: (["BROUILLON", "A_VALIDER", "PUBLIEE"] as const).find(
      (s) => s === status,
    ),
    q: (params.get("q") ?? "").trim().slice(0, 100),
    page: Number.isFinite(page) && page > 0 ? Math.min(page, 1000) : 1,
    limit: 20,
  };
}
