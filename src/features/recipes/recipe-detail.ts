import type {
  RecipeDetail,
  Source,
  Territory,
  VerificationState,
} from "../../lib/contracts";

/** Un slug est en minuscules, chiffres et tirets : « poulet-a-la-moambe ». */
export const isValidSlug = (value: string): boolean =>
  value.length > 0 &&
  value.length <= 100 &&
  /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);

type Ingredient = {
  quantity: string | null;
  unit: string | null;
  ingredient: { name: string };
};

/** Forme du résultat de la requête Prisma de get-recipe.ts (la requête filtre déjà ce qui est non public). */
export interface RecipeDetailRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  steps: string[];
  history: string | null;
  verification: VerificationState;
  publishedAt: Date | null;
  updatedAt: Date;
  category: { id: string; slug: string; name: string };
  ingredients: Ingredient[];
  variants: {
    id: string;
    name: string;
    context: string | null;
    servings: number | null;
    steps: string[];
    ingredients: Ingredient[];
    sources: { id: string }[];
  }[];
  appellations: {
    label: string;
    language: string | null;
    locality: string | null;
    sourceId: string | null;
  }[];
  territories: {
    precision: string | null;
    sourceId: string;
    territory: Territory;
  }[];
  testimonies: {
    id: string;
    content: string;
    authorCode: string | null;
    date: Date | null;
  }[];
  sources: {
    id: string;
    type: Source["type"];
    title: string;
    reference: string | null;
  }[];
  media: { id: string; url: string; caption: string | null }[];
}

// Les champs facultatifs absents sont omis du JSON (undefined), jamais « null ».
const opt = <T>(value: T | null | undefined): T | undefined =>
  value ?? undefined;

const toIngredient = (i: Ingredient) => ({
  name: i.ingredient.name,
  quantity: opt(i.quantity),
  unit: opt(i.unit),
});

export function toRecipeDetail(row: RecipeDetailRow): RecipeDetail {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    category: row.category,
    imageUrl: row.media[0]?.url ?? null,
    verification: row.verification,
    steps: row.steps,
    ingredients: row.ingredients.map(toIngredient),
    variants: row.variants.map((v) => ({
      id: v.id,
      name: v.name,
      context: opt(v.context),
      servings: opt(v.servings),
      steps: v.steps,
      ingredients: v.ingredients.map(toIngredient),
      sourceIds: v.sources.map((s) => s.id),
    })),
    localNames: row.appellations.map((a) => ({
      label: a.label,
      language: opt(a.language),
      locality: opt(a.locality),
      sourceId: opt(a.sourceId),
    })),
    history: opt(row.history),
    territories: row.territories.map((t) => ({
      territory: t.territory,
      precision: opt(t.precision),
      sourceId: t.sourceId,
    })),
    testimonials: row.testimonies.map((t) => ({
      id: t.id,
      content: t.content,
      authorCode: opt(t.authorCode),
      date: t.date?.toISOString(),
    })),
    sources: row.sources.map((s) => ({
      id: s.id,
      type: s.type,
      title: s.title,
      reference: opt(s.reference),
    })),
    media: row.media.map((m) => ({
      id: m.id,
      url: m.url,
      caption: opt(m.caption),
    })),
    publishedAt: (row.publishedAt ?? row.updatedAt).toISOString(),
  };
}
