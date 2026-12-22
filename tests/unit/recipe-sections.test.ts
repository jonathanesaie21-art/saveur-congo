import assert from "node:assert/strict";
import { test } from "node:test";
import {
  EMPTY_MESSAGES,
  formatDate,
  formatIngredient,
  needsVerification,
  SECTIONS,
  SOURCE_TYPE_LABELS,
} from "../../src/features/recipes/recipe-sections";

const source = {
  id: "s1",
  type: "ECRITE" as const,
  title: "Livre",
  reference: undefined,
};

test("sections : 8 ancres uniques, un message « absent » pour chacune sauf la présentation", () => {
  assert.equal(SECTIONS.length, 8);
  assert.equal(new Set(SECTIONS.map((s) => s.id)).size, 8);
  for (const s of SECTIONS.filter((s) => s.id !== "presentation")) {
    assert.ok(
      EMPTY_MESSAGES[s.id as keyof typeof EMPTY_MESSAGES].length > 20,
      s.id,
    );
  }
});

test("« à vérifier » : fiche non vérifiée ou sans source", () => {
  assert.equal(
    needsVerification({ verification: "A_VERIFIER", sources: [source] }),
    true,
  );
  assert.equal(
    needsVerification({ verification: "EN_VERIFICATION", sources: [source] }),
    true,
  );
  assert.equal(
    needsVerification({ verification: "VERIFIE", sources: [] }),
    true,
  );
  assert.equal(
    needsVerification({ verification: "VERIFIE", sources: [source] }),
    false,
  );
});

test("ingrédient : quantité, unité et nom, sans trous", () => {
  assert.equal(
    formatIngredient({ name: "Haricots", quantity: "2", unit: "tasses" }),
    "2 tasses Haricots",
  );
  assert.equal(formatIngredient({ name: "Oignon" }), "Oignon");
  assert.equal(formatIngredient({ name: "Huile", unit: "cl" }), "cl Huile");
});

test("types de source et dates", () => {
  assert.equal(SOURCE_TYPE_LABELS.TEMOIGNAGE, "Témoignage");
  assert.equal(formatDate(undefined), undefined);
  assert.equal(formatDate("pas une date"), undefined);
  assert.match(formatDate("2026-10-02T00:00:00.000Z") ?? "", /2 octobre 2026/);
});
