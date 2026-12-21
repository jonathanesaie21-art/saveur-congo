import assert from "node:assert/strict";
import { test } from "node:test";
import {
  isValidSlug,
  toRecipeDetail,
  type RecipeDetailRow,
} from "../../src/features/recipes/recipe-detail";

const baseRow = (): RecipeDetailRow => ({
  id: "r1",
  slug: "madesu",
  name: "Madesu",
  description: "Les haricots dans une préparation simple.",
  steps: [],
  history: null,
  verification: "A_VERIFIER",
  publishedAt: null,
  updatedAt: new Date("2026-12-01T10:00:00.000Z"),
  category: { id: "c1", slug: "legumineuses", name: "Légumineuses" },
  ingredients: [],
  variants: [],
  appellations: [],
  territories: [],
  testimonies: [],
  sources: [],
  media: [],
});

test("slug : formats valides et invalides", () => {
  assert.equal(isValidSlug("poulet-a-la-moambe"), true);
  assert.equal(isValidSlug("saka-saka"), true);
  assert.equal(isValidSlug("madesu2"), true);
  for (const bad of [
    "",
    "Madesu",
    "saka saka",
    "saka--saka",
    "-saka",
    "saka-",
    "../etc",
    "a%2Fb",
    "a".repeat(101),
  ]) {
    assert.equal(isValidSlug(bad), false, JSON.stringify(bad));
  }
});

test("fiche minimale : champs facultatifs omis, aucune valeur inventée", () => {
  const detail = toRecipeDetail(baseRow());
  assert.equal(detail.imageUrl, null);
  assert.equal(detail.history, undefined);
  assert.deepEqual(detail.ingredients, []);
  assert.deepEqual(detail.variants, []);
  assert.deepEqual(detail.localNames, []);
  assert.deepEqual(detail.territories, []);
  assert.deepEqual(detail.testimonials, []);
  assert.equal(detail.verification, "A_VERIFIER");
  // Un champ facultatif absent n'apparaît pas du tout dans le JSON public
  assert.equal(
    Object.hasOwn(JSON.parse(JSON.stringify(detail)), "history"),
    false,
  );
});

test("date de publication : repli sur la dernière mise à jour si absente", () => {
  assert.equal(
    toRecipeDetail(baseRow()).publishedAt,
    "2026-12-01T10:00:00.000Z",
  );
  const row = {
    ...baseRow(),
    publishedAt: new Date("2026-11-20T08:30:00.000Z"),
  };
  assert.equal(toRecipeDetail(row).publishedAt, "2026-11-20T08:30:00.000Z");
});

test("image principale : premier média déjà filtré sur les droits vérifiés", () => {
  const row = {
    ...baseRow(),
    media: [{ id: "m1", url: "https://exemple.test/a.jpg", caption: null }],
  };
  const detail = toRecipeDetail(row);
  assert.equal(detail.imageUrl, "https://exemple.test/a.jpg");
  assert.deepEqual(detail.media, [
    { id: "m1", url: "https://exemple.test/a.jpg", caption: undefined },
  ]);
});

test("ingrédients, variantes distinctes et sources reliées", () => {
  const row: RecipeDetailRow = {
    ...baseRow(),
    steps: ["Étape 1", "Étape 2"],
    ingredients: [
      { quantity: "2", unit: "tasses", ingredient: { name: "Haricots" } },
      { quantity: null, unit: null, ingredient: { name: "Oignon" } },
    ],
    variants: [
      {
        id: "v1",
        name: "Variante familiale",
        context: "À préciser par la source",
        servings: null,
        steps: ["Étape A"],
        ingredients: [
          { quantity: null, unit: null, ingredient: { name: "Huile" } },
        ],
        sources: [{ id: "s1" }],
      },
      {
        id: "v2",
        name: "Autre variante",
        context: null,
        servings: 4,
        steps: [],
        ingredients: [],
        sources: [],
      },
    ],
    sources: [
      {
        id: "s1",
        type: "TEMOIGNAGE",
        title: "Entretien codé T-004",
        reference: null,
      },
    ],
  };
  const detail = toRecipeDetail(row);
  assert.deepEqual(detail.steps, ["Étape 1", "Étape 2"]);
  assert.deepEqual(detail.ingredients, [
    { name: "Haricots", quantity: "2", unit: "tasses" },
    { name: "Oignon", quantity: undefined, unit: undefined },
  ]);
  assert.equal(detail.variants.length, 2); // RG03 : jamais fusionnées
  assert.deepEqual(detail.variants[0].sourceIds, ["s1"]);
  assert.equal(detail.variants[0].servings, undefined);
  assert.equal(detail.variants[1].servings, 4);
  assert.deepEqual(detail.sources, [
    {
      id: "s1",
      type: "TEMOIGNAGE",
      title: "Entretien codé T-004",
      reference: undefined,
    },
  ]);
});

test("appellations, territoires justifiés et témoignages datés", () => {
  const row: RecipeDetailRow = {
    ...baseRow(),
    appellations: [
      { label: "Mwambe", language: "Lingala", locality: null, sourceId: "s1" },
    ],
    territories: [
      {
        precision: null,
        sourceId: "s1",
        territory: {
          id: "t1",
          type: "DEPARTEMENT",
          name: "Pool",
          parentId: null,
        },
      },
    ],
    testimonies: [
      {
        id: "te1",
        content: "Récit.",
        authorCode: "T-004",
        date: new Date("2026-10-02T00:00:00.000Z"),
      },
    ],
  };
  const detail = toRecipeDetail(row);
  assert.deepEqual(detail.localNames, [
    {
      label: "Mwambe",
      language: "Lingala",
      locality: undefined,
      sourceId: "s1",
    },
  ]);
  assert.equal(detail.territories[0].sourceId, "s1"); // RG04
  assert.equal(detail.territories[0].precision, undefined);
  assert.deepEqual(detail.testimonials, [
    {
      id: "te1",
      content: "Récit.",
      authorCode: "T-004",
      date: "2026-10-02T00:00:00.000Z",
    },
  ]);
});
