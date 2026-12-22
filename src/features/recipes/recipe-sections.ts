import type { RecipeDetail, Source } from "../../lib/contracts";

/** Sections de la fiche, dans l'ordre de la maquette. L'identifiant sert d'ancre (#ingredients). */
export const SECTIONS = [
  { id: "presentation", label: "Présentation" },
  { id: "ingredients", label: "Ingrédients" },
  { id: "preparation", label: "Préparation" },
  { id: "histoire", label: "Histoire" },
  { id: "appellations", label: "Appellations" },
  { id: "variantes", label: "Variantes" },
  { id: "temoignages", label: "Témoignages" },
  { id: "sources", label: "Sources" },
] as const;
export type SectionId = (typeof SECTIONS)[number]["id"];

/** Message affiché quand une section n'a aucune donnée : jamais de contenu inventé (RG05). */
export const EMPTY_MESSAGES: Record<
  Exclude<SectionId, "presentation">,
  string
> = {
  ingredients:
    "Ingrédients à documenter. Aucune liste n’est encore disponible pour ce plat.",
  preparation:
    "Préparation à documenter. Aucune étape n’est encore disponible pour ce plat.",
  histoire:
    "Aucune origine ni date historique n’est établie pour cette fiche. Les récits seront distingués des faits confirmés.",
  appellations:
    "Aucune appellation locale vérifiée disponible. Proposez une appellation en précisant sa langue, son contexte et sa source.",
  variantes:
    "Aucune variante documentée pour le moment. Les variantes seront présentées séparément, sans leur attribuer un territoire non vérifié.",
  temoignages:
    "Aucun témoignage publié pour le moment. Les témoignages sont présentés avec une référence et un consentement.",
  sources:
    "Aucune source documentaire associée pour le moment. Statut : à vérifier.",
};

/** « À vérifier » tant que la fiche n'est pas vérifiée ou qu'aucune source n'y est rattachée. */
export const needsVerification = (
  recipe: Pick<RecipeDetail, "verification" | "sources">,
): boolean => recipe.verification !== "VERIFIE" || recipe.sources.length === 0;

export const formatIngredient = (i: {
  name: string;
  quantity?: string;
  unit?: string;
}): string => [i.quantity, i.unit, i.name].filter(Boolean).join(" ");

export const SOURCE_TYPE_LABELS: Record<Source["type"], string> = {
  ECRITE: "Source écrite",
  TEMOIGNAGE: "Témoignage",
  TERRAIN: "Enquête de terrain",
};

export const formatDate = (iso: string | undefined): string | undefined => {
  if (!iso) return undefined;
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? undefined
    : date.toLocaleDateString("fr-FR", {
        year: "numeric",
        month: "long",
        day: "numeric",
        timeZone: "UTC",
      });
};
