/** Règles pures de la suppression définitive d'une fiche (sans dépendance : testables seules). */

export const RECIPE_DELETE_ACTION = "Suppression définitive de la fiche";
export const MOTIF_MIN = 10;
export const MOTIF_MAX = 500;

export type DeletionCounts = {
  ingredients: number;
  variants: number;
  appellations: number;
  territories: number;
  sources: number;
  testimonies: number;
  feedbacks: number;
  media: number;
  contributions: number;
};

/** Confirmation : le nom exact de la fiche (espaces de début et de fin ignorés, casse respectée). */
export const confirmationMatches = (name: string, typed: string): boolean =>
  typed.trim() === name.trim();

const list = (items: [number, string][]): string =>
  items
    .filter(([count]) => count > 0)
    .map(([count, label]) => `${count} ${label}`)
    .join(", ");

/** Texte inscrit dans l'historique : motif + ce qui a été supprimé + ce qui a seulement été détaché. */
export function deletionComment(motif: string, c: DeletionCounts): string {
  const removed = list([
    [c.ingredients, "ingrédient(s)"],
    [c.variants, "variante(s)"],
    [c.appellations, "appellation(s)"],
    [c.territories, "territoire(s)"],
    [c.sources, "source(s)"],
    [c.testimonies, "témoignage(s)"],
    [c.feedbacks, "retour(s) de visiteurs"],
  ]);
  const kept = list([
    [c.media, "photographie(s)"],
    [c.contributions, "contribution(s)"],
  ]);
  return (
    `Motif : ${motif.trim()}. ` +
    `Supprimé avec la fiche : ${removed || "aucun élément lié"}. ` +
    `Conservé, détaché de la fiche : ${kept || "aucun élément"}.`
  );
}
