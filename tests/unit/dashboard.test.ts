import assert from "node:assert/strict";
import { test } from "node:test";
import {
  EMPTY_COUNTS,
  buildQuickLinks,
  buildTiles,
  buildTodos,
  type DashboardCounts,
} from "../../src/features/dashboard/dashboard";

const counts: DashboardCounts = {
  contributionsTotal: 9,
  contributionsPending: 3,
  contributionsToCorrect: 1,
  recipesPublished: 4,
  recipesDraft: 2,
  recipesToValidate: 5,
  reportsPending: 6,
};

test("Administrateur : 4 tuiles (contributions, corrections, fiches publiées)", () => {
  const tiles = buildTiles("ADMINISTRATEUR", counts);
  assert.deepEqual(
    tiles.map((t) => [t.label, t.value]),
    [
      ["Contributions reçues", 9],
      ["Contributions en attente", 3],
      ["Corrections demandées", 1],
      ["Fiches publiées", 4],
    ],
  );
});

test("Modérateur : contributions et retours, aucune fiche", () => {
  const labels = buildTiles("MODERATEUR", counts).map((t) => t.label);
  assert.deepEqual(labels, [
    "Contributions reçues",
    "Contributions en attente",
    "Corrections demandées",
    "Retours à traiter",
  ]);
});

test("Rédacteur : seulement les fiches", () => {
  const labels = buildTiles("REDACTEUR", counts).map((t) => t.label);
  assert.deepEqual(labels, ["Brouillons en cours", "Fiches à valider", "Fiches publiées"]);
});

test("actions à effectuer : une ligne par file accessible, avec le bon lien", () => {
  const admin = buildTodos("ADMINISTRATEUR", counts);
  assert.deepEqual(admin.map((t) => t.title), [
    "3 contribution(s) à examiner",
    "6 retour(s) à traiter",
    "5 fiche(s) à valider",
  ]);
  assert.equal(admin[1].href, "/admin/reports?status=SIGNALEMENT_EN_ATTENTE");
  assert.deepEqual(buildTodos("MODERATEUR", counts).map((t) => t.count), [3, 6]);
  assert.deepEqual(buildTodos("REDACTEUR", counts).map((t) => t.title), [
    "2 brouillon(s) à terminer",
  ]);
});

test("raccourcis : seulement les rubriques autorisées, jamais les utilisateurs", () => {
  assert.deepEqual(
    buildQuickLinks("ADMINISTRATEUR").map((l) => l.href),
    ["/admin/contributions", "/admin/recipes", "/admin/reports", "/admin/history"],
  );
  assert.deepEqual(
    buildQuickLinks("REDACTEUR").map((l) => l.href),
    ["/admin/recipes", "/admin/history"],
  );
  assert.ok(!buildQuickLinks("ADMINISTRATEUR").some((l) => l.href.includes("users")));
});

test("aucune donnée : tout est à zéro, rien ne plante", () => {
  for (const role of ["ADMINISTRATEUR", "MODERATEUR", "REDACTEUR"] as const) {
    assert.ok(buildTiles(role, EMPTY_COUNTS).every((t) => t.value === 0));
    assert.ok(buildTodos(role, EMPTY_COUNTS).every((t) => t.count === 0));
  }
});