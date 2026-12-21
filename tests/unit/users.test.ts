import assert from "node:assert/strict";
import { test } from "node:test";
import { AUDIT_ACTIONS } from "../../src/features/audit/audit";
import {
  planUserChange,
  userPatchSchema,
  USER_ACTIONS,
} from "../../src/features/users/users";
import { can } from "../../src/lib/permissions";

const redacteur = { role: "REDACTEUR", enabled: true } as const;
const admin = { role: "ADMINISTRATEUR", enabled: true } as const;

test("changement de rôle Rédacteur → Modérateur : un enregistrement d'historique", () => {
  const plan = planUserChange(redacteur, { role: "MODERATEUR" });
  assert.ok(plan.ok);
  assert.deepEqual(plan.data, { role: "MODERATEUR" });
  assert.deepEqual(plan.entries, [
    { action: USER_ACTIONS.role, before: "Rédacteur", after: "Modérateur" },
  ]);
});

test("suspension puis réactivation", () => {
  const off = planUserChange(redacteur, { enabled: false });
  assert.ok(off.ok);
  assert.equal(off.entries[0].action, USER_ACTIONS.suspend);
  const on = planUserChange(
    { role: "MODERATEUR", enabled: false },
    { enabled: true },
  );
  assert.ok(on.ok);
  assert.equal(on.entries[0].action, USER_ACTIONS.reactivate);
});

test("rôle et accès changés ensemble : deux lignes d'historique", () => {
  const plan = planUserChange(redacteur, {
    role: "MODERATEUR",
    enabled: false,
  });
  assert.ok(plan.ok);
  assert.equal(plan.entries.length, 2);
});

test("valeur identique : rien à changer, rien à historiser", () => {
  const plan = planUserChange(redacteur, { role: "REDACTEUR", enabled: true });
  assert.ok(plan.ok);
  assert.equal(plan.entries.length, 0);
});

test("RG12 : le rôle Administrateur ne peut pas être attribué", () => {
  const plan = planUserChange(redacteur, { role: "ADMINISTRATEUR" });
  assert.ok(!plan.ok);
  assert.equal(plan.reason, "admin_unique");
});

test("l'Administrateur ne peut être ni réattribué ni suspendu", () => {
  for (const patch of [
    { role: "REDACTEUR" },
    { enabled: false },
    { role: "ADMINISTRATEUR" },
  ] as const) {
    const plan = planUserChange(admin, patch);
    assert.ok(!plan.ok);
    assert.equal(plan.reason, "admin_protected");
  }
});

test("modification vide refusée", () => {
  const plan = planUserChange(redacteur, {});
  assert.ok(!plan.ok);
  assert.equal(plan.reason, "empty");
});

test("corps de requête : champs inconnus et types faux refusés", () => {
  assert.ok(!userPatchSchema.safeParse({ role: "ROOT" }).success);
  assert.ok(!userPatchSchema.safeParse({ enabled: "oui" }).success);
  assert.ok(!userPatchSchema.safeParse({ passwordHash: "x" }).success);
  assert.ok(userPatchSchema.safeParse({ role: "MODERATEUR" }).success);
});

test("seul l'Administrateur gère les utilisateurs ; les actions sont filtrables dans l'historique", () => {
  assert.equal(can("ADMINISTRATEUR", "users.manage"), true);
  assert.equal(can("MODERATEUR", "users.manage"), false);
  assert.equal(can("REDACTEUR", "users.manage"), false);
  for (const action of Object.values(USER_ACTIONS))
    assert.ok(AUDIT_ACTIONS.includes(action));
});
