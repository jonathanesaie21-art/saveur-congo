import assert from "node:assert/strict";
import { test } from "node:test";
import {
  canEditRecipe,
  categoryInputSchema,
  duplicateIngredients,
  parseRecipeListQuery,
  publicationProblems,
  recipeInputSchema,
  slugify,
  toEditorView,
} from "../../src/features/recipes-admin/recipe-admin";
import { can } from "../../src/lib/permissions";

const complete = {
  name: "Poulet à la moambé",
  description: "Plat national.",
  categoryId: "cat1",
  sourceCount: 1,
  media: [{ rightsDeclared: true }],
};

test("slug : sans accents, minuscules, tirets", () => {
  assert.equal(slugify("Poulet à la moambé"), "poulet-a-la-moambe");
  assert.equal(slugify("  Saka-saka !! "), "saka-saka");
  assert.equal(slugify("???"), "fiche");
});

test("le Rédacteur modifie uniquement les brouillons", () => {
  assert.equal(canEditRecipe("REDACTEUR", "BROUILLON"), true);
  assert.equal(canEditRecipe("REDACTEUR", "A_VALIDER"), false);
  assert.equal(canEditRecipe("REDACTEUR", "PUBLIEE"), false);
});

test("l'Administrateur modifie brouillons et fiches à valider, jamais une fiche publiée ; le Modérateur aucune", () => {
  assert.equal(canEditRecipe("ADMINISTRATEUR", "BROUILLON"), true);
  assert.equal(canEditRecipe("ADMINISTRATEUR", "A_VALIDER"), true);
  assert.equal(canEditRecipe("ADMINISTRATEUR", "PUBLIEE"), false);
  assert.equal(canEditRecipe("MODERATEUR", "BROUILLON"), false);
  assert.equal(canEditRecipe(undefined, "BROUILLON"), false);
});

test("publication réservée à l'Administrateur, catégories aussi", () => {
  assert.equal(can("ADMINISTRATEUR", "recipe.publish"), true);
  assert.equal(can("REDACTEUR", "recipe.publish"), false);
  assert.equal(can("MODERATEUR", "recipe.publish"), false);
  assert.equal(can("ADMINISTRATEUR", "category.manage"), true);
  assert.equal(can("REDACTEUR", "category.manage"), false);
  assert.equal(can("MODERATEUR", "category.manage"), false);
});

test("contrôle avant publication : nom, description, catégorie, sources, droits photo", () => {
  assert.deepEqual(publicationProblems(complete), {});
  assert.deepEqual(
    Object.keys(
      publicationProblems({
        ...complete,
        name: " ",
        description: "",
        categoryId: null,
        sourceCount: 0,
        media: [{ rightsDeclared: false }],
      }),
    ).sort(),
    ["categoryId", "description", "media", "name", "sources"],
  );
  assert.deepEqual(
    Object.keys(publicationProblems({ ...complete, sourceCount: 0 })),
    ["sources"],
  );
  assert.deepEqual(
    Object.keys(
      publicationProblems({
        ...complete,
        media: [{ rightsDeclared: true }, { rightsDeclared: false }],
      }),
    ),
    ["media"],
  );
});

test("un brouillon peut être incomplet : seuls le nom et la catégorie sont requis", () => {
  const ok = recipeInputSchema.safeParse({ name: "Madesu", categoryId: "c1" });
  assert.equal(ok.success, true);
  if (ok.success) {
    assert.equal(ok.data.description, "");
    assert.deepEqual(ok.data.ingredients, []);
  }
  assert.equal(
    recipeInputSchema.safeParse({ categoryId: "c1" }).success,
    false,
  );
  assert.equal(recipeInputSchema.safeParse({ name: "x" }).success, false);
  assert.equal(
    recipeInputSchema.safeParse({
      name: "x",
      categoryId: "c",
      sources: [{ type: "AUTRE", title: "t" }],
    }).success,
    false,
  );
});

test("ingrédients en double refusés (sans accents ni casse)", () => {
  const input = recipeInputSchema.parse({
    name: "x",
    categoryId: "c",
    ingredients: [{ name: "Poivre" }, { name: "poivre" }],
  });
  assert.deepEqual(Object.keys(duplicateIngredients(input)), ["ingredients"]);
  assert.deepEqual(
    duplicateIngredients(
      recipeInputSchema.parse({
        name: "x",
        categoryId: "c",
        ingredients: [{ name: "Sel" }, { name: "Poivre" }],
      }),
    ),
    {},
  );
});

test("catégorie : nom obligatoire", () => {
  assert.equal(categoryInputSchema.safeParse({ name: "  " }).success, false);
  assert.equal(
    categoryInputSchema.safeParse({ name: "Poissons" }).success,
    true,
  );
});

test("liste : statut inconnu ignoré, page bornée", () => {
  const q = parseRecipeListQuery(
    new URLSearchParams("status=SUPPR&page=0&q= moambe "),
  );
  assert.equal(q.status, undefined);
  assert.equal(q.page, 1);
  assert.equal(q.q, "moambe");
  assert.equal(
    parseRecipeListQuery(new URLSearchParams("status=A_VALIDER")).status,
    "A_VALIDER",
  );
});

test("vue de l'éditeur : valeurs vides plutôt que null", () => {
  const view = toEditorView({
    id: "r1",
    slug: "madesu",
    name: "Madesu",
    description: "d",
    categoryId: "c1",
    history: null,
    status: "BROUILLON",
    publishedAt: null,
    updatedAt: new Date("2026-12-08T10:00:00Z"),
    steps: ["Cuire"],
    ingredients: [
      { quantity: null, unit: null, ingredient: { name: "Haricots" } },
    ],
    sources: [{ id: "s1", type: "ECRITE", title: "Livre", reference: null }],
  });
  assert.equal(view.history, "");
  assert.deepEqual(view.ingredients, [
    { name: "Haricots", quantity: "", unit: "" },
  ]);
  assert.deepEqual(view.sources[0], {
    id: "s1",
    type: "ECRITE",
    title: "Livre",
    reference: "",
  });
});
