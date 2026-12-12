import assert from "node:assert/strict";
import { test } from "node:test";
import { ROLES, type Role } from "../../src/lib/contracts";
import { can, type Action } from "../../src/lib/permissions";

const ACTIONS: Action[] = [
  "draft.write",
  "contribution.review",
  "moderation.decide",
  "recipe.publish",
  "category.manage",
  "users.manage",
  "audit.read_all",
  "audit.read_own",
];

// Matrice des rôles (cadrage), écrite à la main : lignes = actions, colonnes = rôles.
const MATRIX: Record<Role, Action[]> = {
  ADMINISTRATEUR: ACTIONS,
  MODERATEUR: ["contribution.review", "moderation.decide", "audit.read_own"],
  REDACTEUR: ["draft.write", "audit.read_own"],
};

test("permissions : les 24 couples rôle × action donnent le résultat attendu", () => {
  for (const role of ROLES)
    for (const action of ACTIONS)
      assert.equal(
        can(role, action),
        MATRIX[role].includes(action),
        `${role} / ${action}`,
      );
});

test("permissions : sans rôle, aucune action n'est permise", () => {
  for (const action of ACTIONS) assert.equal(can(undefined, action), false);
});

test("permissions : seul l'Administrateur lit tout le journal d'audit", () => {
  assert.deepEqual(
    ROLES.filter((r) => can(r, "audit.read_all")),
    ["ADMINISTRATEUR"],
  );
  for (const role of ROLES) assert.equal(can(role, "audit.read_own"), true);
});

test("permissions : la publication et la gestion des utilisateurs sont réservées à l'Administrateur", () => {
  for (const action of ["recipe.publish", "users.manage"] as const)
    assert.deepEqual(
      ROLES.filter((r) => can(r, action)),
      ["ADMINISTRATEUR"],
      action,
    );
});