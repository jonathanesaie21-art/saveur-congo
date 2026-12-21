import assert from "node:assert/strict";
import { test } from "node:test";
import {
  confirmationMatches,
  deletionComment,
  type DeletionCounts,
} from "../../src/features/recipes-admin/recipe-delete";

const none: DeletionCounts = {
  ingredients: 0,
  variants: 0,
  appellations: 0,
  territories: 0,
  sources: 0,
  testimonies: 0,
  feedbacks: 0,
  media: 0,
  contributions: 0,
};

test("confirmation : le nom exact est exigé, sans tenir compte des espaces autour", () => {
  assert.equal(confirmationMatches("Saka-saka", "Saka-saka"), true);
  assert.equal(confirmationMatches("Saka-saka", "  Saka-saka "), true);
  assert.equal(confirmationMatches("Saka-saka", "saka-saka"), false);
  assert.equal(confirmationMatches("Saka-saka", "Saka"), false);
  assert.equal(confirmationMatches("Saka-saka", ""), false);
});

test("historique : motif, éléments supprimés et éléments détachés", () => {
  assert.equal(
    deletionComment("  Doublon de la fiche Mpondu ", {
      ...none,
      ingredients: 3,
      sources: 1,
      feedbacks: 2,
      media: 1,
      contributions: 4,
    }),
    "Motif : Doublon de la fiche Mpondu. Supprimé avec la fiche : 3 ingrédient(s), 1 source(s), 2 retour(s) de visiteurs. " +
      "Conservé, détaché de la fiche : 1 photographie(s), 4 contribution(s).",
  );
});

test("historique : une fiche sans élément lié est dite telle quelle", () => {
  assert.equal(
    deletionComment("Fiche créée par erreur", none),
    "Motif : Fiche créée par erreur. Supprimé avec la fiche : aucun élément lié. Conservé, détaché de la fiche : aucun élément.",
  );
});
