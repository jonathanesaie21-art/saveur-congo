import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CONTRIBUTION_STATUSES,
  MODERATION_TRANSITIONS,
  canTransition,
  type ContributionStatus,
} from "../../src/lib/contracts";

// Table de référence écrite à la main : si le code change, ce test doit être modifié exprès.
const EXPECTED: Record<ContributionStatus, ContributionStatus[]> = {
  BROUILLON: [],
  SOUMISE: ["EN_REVISION", "ACCEPTEE", "A_CORRIGER", "REFUSEE"],
  EN_REVISION: ["ACCEPTEE", "A_CORRIGER", "REFUSEE"],
  A_CORRIGER: ["SOUMISE"],
  ACCEPTEE: ["PUBLIEE"],
  REFUSEE: [],
  PUBLIEE: [],
};

test("workflow : les 49 couples de statuts donnent le résultat attendu", () => {
  for (const from of CONTRIBUTION_STATUSES)
    for (const to of CONTRIBUTION_STATUSES)
      assert.equal(
        canTransition(from, to),
        EXPECTED[from].includes(to),
        `${from} -> ${to}`,
      );
});

test("workflow : chaque statut a une entrée, et ne mène qu'à des statuts connus", () => {
  assert.deepEqual(
    Object.keys(MODERATION_TRANSITIONS).sort(),
    [...CONTRIBUTION_STATUSES].sort(),
  );
  for (const targets of Object.values(MODERATION_TRANSITIONS))
    for (const t of targets) assert.ok(CONTRIBUTION_STATUSES.includes(t), t);
});

test("workflow : aucun saut — une contribution soumise ne peut pas être publiée directement (RG07)", () => {
  assert.equal(canTransition("SOUMISE", "PUBLIEE"), false);
  assert.equal(canTransition("EN_REVISION", "PUBLIEE"), false);
  assert.equal(canTransition("A_CORRIGER", "PUBLIEE"), false);
  assert.deepEqual(
    CONTRIBUTION_STATUSES.filter((s) => canTransition(s, "PUBLIEE")),
    ["ACCEPTEE"],
  );
});

test("workflow : refusée et publiée sont définitives", () => {
  for (const final of ["REFUSEE", "PUBLIEE"] as const)
    for (const to of CONTRIBUTION_STATUSES)
      assert.equal(canTransition(final, to), false, `${final} -> ${to}`);
});

test("workflow : jamais de retour au brouillon, jamais de transition vers soi-même", () => {
  for (const s of CONTRIBUTION_STATUSES) {
    assert.equal(canTransition(s, "BROUILLON"), false, `${s} -> BROUILLON`);
    assert.equal(canTransition(s, s), false, `${s} -> ${s}`);
  }
});

test("workflow : une correction demandée revient seulement en modération (SOUMISE)", () => {
  assert.deepEqual(MODERATION_TRANSITIONS.A_CORRIGER, ["SOUMISE"]);
});