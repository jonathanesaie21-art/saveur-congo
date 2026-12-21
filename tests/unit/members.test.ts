import assert from "node:assert/strict";
import { test } from "node:test";
import { readRolePasswords } from "../../prisma/seed-passwords";
import {
  checkGoogleProfile,
  parseRegistration,
  splitName,
} from "../../src/features/members/members";
import { authenticateAny } from "../../src/server/auth/authenticate-any";
import { hashPassword } from "../../src/server/password";

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
};
const valid = {
  firstName: "Marie-Claire",
  lastName: "N'Goma",
  email: " Marie@Exemple.TEST ",
  password: "motdepasse123",
  confirmPassword: "motdepasse123",
};

test("inscription valide : e-mail nettoyé, alertes décochées par défaut", () => {
  const r = parseRegistration(form(valid));
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.equal(r.data.email, "marie@exemple.test");
    assert.equal(r.data.notifyNewRecipes, false);
  }
  const withAlerts = parseRegistration(form({ ...valid, notifyNewRecipes: "on" }));
  assert.equal(withAlerts.ok && withAlerts.data.notifyNewRecipes, true);
});

test("inscription : erreurs champ par champ, sans renvoyer les mots de passe", () => {
  const r = parseRegistration(
    form({ firstName: "", lastName: "R2D2", email: "pas-un-mail", password: "court", confirmPassword: "autre" }),
  );
  assert.equal(r.ok, false);
  if (!r.ok) {
    for (const field of ["firstName", "lastName", "email", "password"]) assert.ok(r.errors[field], field);
    assert.ok(!("password" in r.values) && !("confirmPassword" in r.values));
  }
});

test("inscription : mot de passe sans chiffre ou sans lettre refusé, confirmation différente refusée", () => {
  const noDigit = parseRegistration(form({ ...valid, password: "uniquementdeslettres", confirmPassword: "uniquementdeslettres" }));
  assert.equal(noDigit.ok, false);
  const noLetter = parseRegistration(form({ ...valid, password: "1234567890123", confirmPassword: "1234567890123" }));
  assert.equal(noLetter.ok, false);
  const mismatch = parseRegistration(form({ ...valid, confirmPassword: "motdepasse124" }));
  assert.equal(!mismatch.ok && !!mismatch.errors.confirmPassword, true);
});

test("Google : adresse non vérifiée ou absente refusée ; prénom et nom lus ou déduits", () => {
  assert.deepEqual(checkGoogleProfile({ email: "a@b.cd", email_verified: false }), { ok: false, reason: "unverified" });
  assert.deepEqual(checkGoogleProfile({}), { ok: false, reason: "no_email" });
  const ok = checkGoogleProfile({ email: "A@B.cd", email_verified: true, given_name: "Ana", family_name: "Mbemba" });
  assert.deepEqual(ok, { ok: true, email: "a@b.cd", firstName: "Ana", lastName: "Mbemba" });
  assert.deepEqual(splitName({ name: "Jean Pierre Okemba" }), { firstName: "Jean", lastName: "Pierre Okemba" });
  assert.deepEqual(splitName({}), { firstName: "Membre", lastName: "" });
});

test("mots de passe du seed : 12 caractères, trois valeurs différentes", () => {
  const env = { SEED_PASSWORD_ADMIN: "a".repeat(12), SEED_PASSWORD_MODERATEUR: "b".repeat(12), SEED_PASSWORD_REDACTEUR: "c".repeat(12) };
  assert.equal(readRolePasswords(env).MODERATEUR, "b".repeat(12));
  assert.throws(() => readRolePasswords({ ...env, SEED_PASSWORD_REDACTEUR: "court" }), /SEED_PASSWORD_REDACTEUR/);
  assert.throws(() => readRolePasswords({ ...env, SEED_PASSWORD_REDACTEUR: env.SEED_PASSWORD_ADMIN }), /différents/);
});

async function finders() {
  const staffHash = await hashPassword("mot-de-passe-equipe-1");
  const memberHash = await hashPassword("mot-de-passe-membre-1");
  return {
    findStaff: async (email: string) =>
      email === "equipe@exemple.test"
        ? { id: "u1", name: "Modo", email, role: "MODERATEUR" as const, passwordHash: staffHash, enabled: true }
        : null,
    findMember: async (email: string) =>
      email === "membre@exemple.test"
        ? { id: "m1", firstName: "Ana", lastName: "Mbemba", email, passwordHash: memberHash, enabled: true }
        : email === "google@exemple.test"
          ? { id: "m2", firstName: "Gus", lastName: "", email, passwordHash: null, enabled: true }
          : email === "suspendu@exemple.test"
            ? { id: "m3", firstName: "Su", lastName: "Spendu", email, passwordHash: memberHash, enabled: false }
            : null,
  };
}

test("connexion : l'équipe reçoit son rôle, un membre n'en reçoit jamais", async () => {
  const f = await finders();
  const staff = await authenticateAny({ email: "equipe@exemple.test", password: "mot-de-passe-equipe-1" }, f);
  assert.deepEqual(staff.ok && staff.user, { id: "u1", name: "Modo", email: "equipe@exemple.test", role: "MODERATEUR", kind: "staff" });
  const member = await authenticateAny({ email: "membre@exemple.test", password: "mot-de-passe-membre-1" }, f);
  assert.equal(member.ok && member.user.role, undefined);
  assert.equal(member.ok && member.user.kind, "member");
  assert.equal(member.ok && member.user.name, "Ana Mbemba");
});

test("connexion : le mot de passe d'un membre n'ouvre jamais un compte de l'équipe, et inversement", async () => {
  const f = await finders();
  const r1 = await authenticateAny({ email: "equipe@exemple.test", password: "mot-de-passe-membre-1" }, f);
  assert.deepEqual(r1, { ok: false, reason: "wrong_password" });
  const r2 = await authenticateAny({ email: "membre@exemple.test", password: "mot-de-passe-equipe-1" }, f);
  assert.deepEqual(r2, { ok: false, reason: "wrong_password" });
});

test("connexion : adresse inconnue, compte Google sans mot de passe, compte suspendu", async () => {
  const f = await finders();
  assert.deepEqual(await authenticateAny({ email: "inconnu@exemple.test", password: "x" }, f), { ok: false, reason: "unknown_email" });
  assert.deepEqual(await authenticateAny({ email: "google@exemple.test", password: "peu-importe" }, f), { ok: false, reason: "google_only" });
  assert.deepEqual(await authenticateAny({ email: "suspendu@exemple.test", password: "mot-de-passe-membre-1" }, f), { ok: false, reason: "disabled" });
  assert.deepEqual(await authenticateAny({ email: "suspendu@exemple.test", password: "faux" }, f), { ok: false, reason: "wrong_password" });
});