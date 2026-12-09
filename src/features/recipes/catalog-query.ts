/**
 * Paramètres de l'URL du catalogue (/plats?query=…&category=…&page=…).
 * Tout ce qui est invalide est ignoré : jamais d'erreur pour un visiteur (« requête vide ou invalide gérée »).
 */
export const CATALOG_PAGE_SIZE = 12;

export interface CatalogParams {
  query: string;
  /** Slug de catégorie, ou « » pour tous les plats. */
  category: string;
  page: number;
}

type Raw = Record<string, string | string[] | undefined>;

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const first = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

/** Retire les caractères de contrôle, réduit les espaces, limite à 100 caractères. */
const cleanText = (value: string) =>
  Array.from(value)
    .map((ch) => (ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127 ? " " : ch))
    .join("")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);

export function parseCatalogParams(
  raw: Raw,
  knownCategories?: readonly string[],
): CatalogParams {
  const query = cleanText(first(raw.query) ?? "");
  const wanted = (first(raw.category) ?? "").trim().toLowerCase();
  const category =
    wanted.length <= 60 &&
    SLUG.test(wanted) &&
    (!knownCategories || knownCategories.includes(wanted))
      ? wanted
      : "";
  const page = Number.parseInt(first(raw.page) ?? "1", 10);
  return {
    query,
    category,
    page: Number.isInteger(page) && page >= 1 ? Math.min(page, 10_000) : 1,
  };
}

export const hasFilters = (params: Pick<CatalogParams, "query" | "category">) =>
  params.query !== "" || params.category !== "";

/** Adresse du catalogue : paramètres vides et page 1 omis. */
export function catalogHref(params: Partial<CatalogParams>): string {
  const search = new URLSearchParams();
  if (params.query) search.set("query", params.query);
  if (params.category) search.set("category", params.category);
  if (params.page && params.page > 1) search.set("page", String(params.page));
  const text = search.toString();
  return text ? `/plats?${text}` : "/plats";
}
