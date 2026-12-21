import assert from "node:assert/strict";
import { test } from "node:test";
import {
  can,
  canAccessSection,
  decideAdminRoute,
  SECTIONS,
  workspaceFor,
} from "../../src/lib/permissions";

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

// --- Matrice complète rôle × rubrique (cadrage §13), issue #6 ---

const MATRIX = {
  ADMINISTRATEUR: [
    "dashboard",
    "contributions",
    "recipes",
    "reports",
    "history",
    "users",
    "settings",
  ],
  MODERATEUR: ["contributions", "reports", "history", "settings"],
  REDACTEUR: ["recipes", "history", "settings"],
} as const;

test("matrice complète : chaque rôle n'accède qu'à ses rubriques", () => {
  for (const [role, allowed] of Object.entries(MATRIX)) {
    for (const section of SECTIONS) {
      assert.equal(
        canAccessSection(role as keyof typeof MATRIX, section),
        (allowed as readonly string[]).includes(section),
        `${role} → ${section}`,
      );
    }
    assert.equal(
      canAccessSection(role as keyof typeof MATRIX, "inconnue"),
      false,
    );
  }
});

test("matrice des actions : seul l'Administrateur publie et gère les rôles", () => {
  assert.equal(can("ADMINISTRATEUR", "recipe.publish"), true);
  assert.equal(can("ADMINISTRATEUR", "users.manage"), true);
  assert.equal(can("REDACTEUR", "recipe.publish"), false);
  assert.equal(can("REDACTEUR", "users.manage"), false);
  assert.equal(can("REDACTEUR", "moderation.decide"), false);
  assert.equal(can("MODERATEUR", "draft.write"), false);
});

test("proxy : visiteur non connecté → connexion", () => {
  assert.deepEqual(decideAdminRoute(undefined, "users"), { type: "login" });
  assert.deepEqual(decideAdminRoute("INCONNU" as never, "dashboard"), {
    type: "login",
  });
});

test("proxy : /admin seul → redirection vers l'espace du rôle", () => {
  assert.deepEqual(decideAdminRoute("REDACTEUR", undefined), {
    type: "redirect",
    to: "/admin/recipes",
  });
  assert.deepEqual(decideAdminRoute("MODERATEUR", undefined), {
    type: "redirect",
    to: "/admin/contributions",
  });
  assert.deepEqual(decideAdminRoute("ADMINISTRATEUR", undefined), {
    type: "redirect",
    to: "/admin/dashboard",
  });
});

test("proxy : Rédacteur sur /admin/users → 403, rubrique autorisée → accès", () => {
  assert.deepEqual(decideAdminRoute("REDACTEUR", "users"), {
    type: "forbidden",
  });
  assert.deepEqual(decideAdminRoute("MODERATEUR", "recipes"), {
    type: "forbidden",
  });
  assert.deepEqual(decideAdminRoute("REDACTEUR", "recipes"), { type: "allow" });
  assert.deepEqual(decideAdminRoute("ADMINISTRATEUR", "users"), {
    type: "allow",
  });
});
test("proxy : /admin/login est ouvert aux non connectés, sans boucle de redirection", () => {
  assert.deepEqual(decideAdminRoute(undefined, "login"), { type: "allow" });
  assert.deepEqual(decideAdminRoute("INCONNU" as never, "login"), {
    type: "allow",
  });
});

test("proxy : un utilisateur déjà connecté quitte /admin/login pour son espace", () => {
  assert.deepEqual(decideAdminRoute("REDACTEUR", "login"), {
    type: "redirect",
    to: "/admin/recipes",
  });
  assert.deepEqual(decideAdminRoute("ADMINISTRATEUR", "login"), {
    type: "redirect",
    to: "/admin/dashboard",
  });
});
