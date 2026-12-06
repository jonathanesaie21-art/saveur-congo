import assert from "node:assert/strict";
import { test } from "node:test";
import { can, canAccessSection, workspaceFor } from "../../src/lib/permissions";

test("le Modérateur ne gère pas les utilisateurs ni ne publie", () => {
  assert.equal(can("MODERATEUR", "users.manage"), false);
  assert.equal(can("MODERATEUR", "recipe.publish"), false);
  assert.equal(can("MODERATEUR", "moderation.decide"), true);
});

test("le Modérateur ne voit que son propre historique", () => {
  assert.equal(can("MODERATEUR", "audit.read_own"), true);
  assert.equal(can("MODERATEUR", "audit.read_all"), false);
});

test("le Rédacteur n'accède ni à la modération ni aux utilisateurs", () => {
  assert.equal(canAccessSection("REDACTEUR", "contributions"), false);
  assert.equal(canAccessSection("REDACTEUR", "users"), false);
  assert.equal(canAccessSection("REDACTEUR", "recipes"), true);
});

test("rôle absent ou inconnu : tout est refusé", () => {
  assert.equal(can(undefined, "draft.write"), false);
  assert.equal(canAccessSection("INCONNU" as never, "dashboard"), false);
});

test("espace de travail par défaut selon le rôle", () => {
  assert.equal(workspaceFor("ADMINISTRATEUR"), "dashboard");
  assert.equal(workspaceFor("MODERATEUR"), "contributions");
  assert.equal(workspaceFor("REDACTEUR"), "recipes");
});
