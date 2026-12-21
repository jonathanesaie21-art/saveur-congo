import assert from "node:assert/strict";
import { test } from "node:test";
import {
  allowedDecisions,
  decisionSchema,
  isVisibleToContributor,
  matchesQuery,
  parseListQuery,
  toModerationDetail,
  toModerationItem,
  type ModerationRow,
} from "../../src/features/moderation/moderation";

const row = (over: Partial<ModerationRow> = {}): ModerationRow => ({
  id: "c1",
  publicId: "SC-48JHGVHA",
  type: "RECETTE",
  status: "SOUMISE",
  payload: {
    plat: { nom: "Liboké de poisson", description: "Plat emballé." },
    ingredients: [
      { nom: "Poisson", quantite: "2", unite: "kg" },
      { nom: "Sel" },
    ],
    etapes: ["Emballer", "Cuire"],
    sources: [{ type: "TEMOIGNAGE", reference: "Mama Jeanne" }],
  },
  rights: true,
  moderatorComment: null,
  createdAt: new Date("2026-12-01T10:00:00Z"),
  ...over,
});

test("décision : le commentaire est obligatoire (RG09)", () => {
  assert.equal(
    decisionSchema.safeParse({ decision: "ACCEPTEE" }).success,
    false,
  );
  assert.equal(
    decisionSchema.safeParse({ decision: "ACCEPTEE", comment: "   " }).success,
    false,
  );
  assert.equal(
    decisionSchema.safeParse({ decision: "REFUSEE", comment: "Doublon" })
      .success,
    true,
  );
});

test("décision : TRAITE (signalements) et valeurs inconnues sont refusés pour une contribution", () => {
  for (const decision of ["TRAITE", "PUBLIEE", "SOUMISE", "x"])
    assert.equal(
      decisionSchema.safeParse({ decision, comment: "ok" }).success,
      false,
      decision,
    );
});

test("décisions proposées selon le statut", () => {
  assert.deepEqual(allowedDecisions("SOUMISE"), [
    "EN_REVISION",
    "ACCEPTEE",
    "A_CORRIGER",
    "REFUSEE",
  ]);
  assert.deepEqual(allowedDecisions("EN_REVISION"), [
    "ACCEPTEE",
    "A_CORRIGER",
    "REFUSEE",
  ]);
});

test("accepter ne publie jamais ; refusé, corrigé en attente et publié : aucune décision", () => {
  assert.deepEqual(allowedDecisions("ACCEPTEE"), []);
  for (const s of ["REFUSEE", "A_CORRIGER", "PUBLIEE", "BROUILLON"] as const)
    assert.deepEqual(allowedDecisions(s), [], s);
});

test("le commentaire n'est visible du contributeur que pour une correction ou un refus", () => {
  assert.equal(isVisibleToContributor("A_CORRIGER"), true);
  assert.equal(isVisibleToContributor("REFUSEE"), true);
  assert.equal(isVisibleToContributor("ACCEPTEE"), false);
  assert.equal(isVisibleToContributor("EN_REVISION"), false);
});

test("liste : paramètres invalides ignorés, limite plafonnée, brouillon non filtrable", () => {
  const q = parseListQuery(
    new URLSearchParams("status=BROUILLON&page=-3&limit=9999&q=  liboké "),
  );
  assert.equal(q.status, undefined);
  assert.equal(q.page, 1);
  assert.equal(q.limit, 50);
  assert.equal(q.q, "liboké");
  assert.equal(
    parseListQuery(new URLSearchParams("status=A_CORRIGER")).status,
    "A_CORRIGER",
  );
});

test("recherche par nom (sans accents ni casse) ou par identifiant", () => {
  assert.equal(matchesQuery(row(), "LIBOKE"), true);
  assert.equal(matchesQuery(row(), "sc-48jh"), true);
  assert.equal(matchesQuery(row(), "moambé"), false);
  assert.equal(matchesQuery(row(), ""), true);
});

test("l'élément de liste n'expose ni e-mail ni empreinte du secret", () => {
  const item = toModerationItem(row());
  assert.equal(item.id, "SC-48JHGVHA");
  assert.equal(item.kind, "CONTRIBUTION");
  assert.equal(item.rightsDeclared, true);
  assert.deepEqual(Object.keys(item).sort(), [
    "id",
    "kind",
    "name",
    "rightsDeclared",
    "status",
    "submittedAt",
    "type",
  ]);
});

test("détail : contenu mis en forme et historique converti", () => {
  const detail = toModerationDetail(row(), [
    {
      id: "a1",
      action: "Prise en examen",
      actorName: "Alex",
      actorRole: "MODERATEUR",
      targetLabel: "Liboké · SC-48JHGVHA",
      before: "SOUMISE",
      after: "EN_REVISION",
      comment: "Je regarde.",
      createdAt: new Date("2026-12-02T08:00:00Z"),
    },
    {
      id: "a2",
      action: "Réception",
      actorName: "Système",
      actorRole: null,
      targetLabel: "x",
      before: null,
      after: "SOUMISE",
      comment: null,
      createdAt: new Date("2026-12-01T10:00:00Z"),
    },
  ]);
  assert.equal(detail.ingredients, "2 kg Poisson\nSel");
  assert.equal(detail.preparation, "1. Emballer\n2. Cuire");
  assert.equal(detail.sources, "TEMOIGNAGE : Mama Jeanne");
  assert.equal(detail.history[0].actorRole, "MODERATEUR");
  assert.equal(detail.history[1].actorRole, "SYSTEME");
  assert.equal(detail.history[1].before, "");
});
