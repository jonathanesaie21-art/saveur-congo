import assert from "node:assert/strict";
import { test } from "node:test";
import {
  catalogHref,
  hasFilters,
  parseCatalogParams,
} from "../../src/features/recipes/catalog-query";

test("requête vide ou espaces : aucun filtre, jamais d'erreur", () => {
  assert.deepEqual(parseCatalogParams({}), {
    query: "",
    category: "",
    page: 1,
  });
  assert.deepEqual(parseCatalogParams({ query: "   " }), {
    query: "",
    category: "",
    page: 1,
  });
  assert.equal(hasFilters(parseCatalogParams({ query: "   " })), false);
});

test("requête invalide : caractères de contrôle retirés, longueur limitée, espaces réduits", () => {
  assert.equal(
    parseCatalogParams({ query: "  sa\u0000ka \n  saka  " }).query,
    "sa ka saka",
  );
  assert.equal(
    parseCatalogParams({ query: "x".repeat(500) }).query.length,
    100,
  );
  assert.equal(
    parseCatalogParams({ query: ["madesu", "autre"] }).query,
    "madesu",
  );
});

test("la requête garde ses accents et sa casse (la normalisation se fait dans la recherche)", () => {
  assert.equal(parseCatalogParams({ query: "Liboké" }).query, "Liboké");
});

test("catégorie : slug valide seulement, et connu si une liste est fournie", () => {
  assert.equal(
    parseCatalogParams({ category: "Poissons" }).category,
    "poissons",
  );
  assert.equal(parseCatalogParams({ category: "../etc" }).category, "");
  assert.equal(parseCatalogParams({ category: "x".repeat(80) }).category, "");
  assert.equal(
    parseCatalogParams({ category: "inconnue" }, ["poissons"]).category,
    "",
  );
  assert.equal(
    parseCatalogParams({ category: "poissons" }, ["poissons"]).category,
    "poissons",
  );
});

test("page : entier positif, sinon 1 ; plafonnée", () => {
  for (const bad of ["0", "-3", "abc", ""])
    assert.equal(parseCatalogParams({ page: bad }).page, 1);
  assert.equal(parseCatalogParams({ page: "3" }).page, 3);
  assert.equal(parseCatalogParams({ page: "999999" }).page, 10_000);
});

test("adresse du catalogue : paramètres vides et page 1 omis, texte encodé", () => {
  assert.equal(catalogHref({}), "/plats");
  assert.equal(catalogHref({ query: "", category: "", page: 1 }), "/plats");
  assert.equal(
    catalogHref({ query: "Liboké", category: "poissons", page: 2 }),
    "/plats?query=Libok%C3%A9&category=poissons&page=2",
  );
});
