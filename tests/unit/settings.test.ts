import assert from "node:assert/strict";
import { test } from "node:test";
import {
  EMAIL_TOKEN_TTL_MS,
  SETTINGS_ACTIONS,
  buildEmailChangeMail,
  emailConfirmationUrl,
  hashToken,
  isExpired,
  isSessionRevoked,
  newEmailToken,
  parseEmailChange,
  parsePasswordChange,
  parseProfile,
  planProfileChange,
} from "../../src/features/settings/settings";
import { AUDIT_ACTIONS } from "../../src/features/audit/audit";
import { canAccessSection, SECTIONS } from "../../src/lib/permissions";
import { ROLES } from "../../src/lib/contracts";

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
};

test("paramètres : les trois rôles accèdent à la page Paramètres", () => {
  assert.ok(SECTIONS.includes("settings"));
  for (const role of ROLES) assert.equal(canAccessSection(role, "settings"), true, role);
});

test("paramètres : les actions de l'historique sont filtrables", () => {
  for (const action of Object.values(SETTINGS_ACTIONS)) assert.ok(AUDIT_ACTIONS.includes(action), action);
});

test("profil : prénom et nom valides, espaces retirés", () => {
  const parsed = parseProfile(form({ firstName: "  Marie-Claire ", lastName: "N'Goma" }));
  assert.ok(parsed.ok);
  if (parsed.ok) assert.deepEqual(parsed.data, { firstName: "Marie-Claire", lastName: "N'Goma" });
});

test("profil : erreurs par champ (vide, chiffres, trop long)", () => {
  const parsed = parseProfile(form({ firstName: "", lastName: "Dupont3" }));
  assert.ok(!parsed.ok);
  if (!parsed.ok) {
    assert.equal(parsed.errors.firstName, "Obligatoire");
    assert.match(parsed.errors.lastName, /Lettres/);
  }
  const long = parseProfile(form({ firstName: "a".repeat(61), lastName: "B" }));
  assert.ok(!long.ok && /60/.test(long.errors.firstName));
});

test("profil : rien ne change si le prénom et le nom sont identiques", () => {
  const current = { firstName: "Camille", lastName: "Démo", name: "Camille · Démo" };
  assert.deepEqual(planProfileChange(current, { firstName: "Camille", lastName: "Démo" }), { changed: false });
});

test("profil : historique « avant → après » et nom complet recalculé", () => {
  const current = { firstName: "Camille", lastName: "Démo", name: "Camille · Démo" };
  const plan = planProfileChange(current, { firstName: "Camille", lastName: "Mabiala" });
  assert.ok(plan.changed);
  if (plan.changed) {
    assert.deepEqual(plan.data, { firstName: "Camille", lastName: "Mabiala", name: "Camille Mabiala" });
    assert.deepEqual(plan.entry, {
      action: SETTINGS_ACTIONS.name,
      before: "Camille Démo",
      after: "Camille Mabiala",
    });
  }
});

test("profil : un compte sans prénom ni nom enregistrés garde son ancien nom dans « avant »", () => {
  const plan = planProfileChange({ firstName: "", lastName: "", name: "Ancien Nom" }, { firstName: "Jean", lastName: "Mvouama" });
  assert.ok(plan.changed);
  if (plan.changed) assert.equal(plan.entry.before, "Ancien Nom");
});

test("e-mail : adresse mise en minuscules, validée ; mot de passe obligatoire", () => {
  const ok = parseEmailChange(form({ newEmail: " Nouveau@Exemple.TEST ", currentPassword: "x" }));
  assert.ok(ok.ok);
  if (ok.ok) assert.equal(ok.data.newEmail, "nouveau@exemple.test");
  const bad = parseEmailChange(form({ newEmail: "pas-une-adresse", currentPassword: "" }));
  assert.ok(!bad.ok);
  if (!bad.ok) {
    assert.equal(bad.errors.newEmail, "Adresse e-mail invalide");
    assert.equal(bad.errors.currentPassword, "Obligatoire");
  }
});

test("mot de passe : règles (12 caractères, lettre + chiffre, confirmation, différent de l'actuel)", () => {
  const base = { currentPassword: "ancien-mot-de-passe1", newPassword: "nouveau-mot-de-passe2", confirmPassword: "nouveau-mot-de-passe2" };
  assert.ok(parsePasswordChange(form(base)).ok);

  const short = parsePasswordChange(form({ ...base, newPassword: "court1", confirmPassword: "court1" }));
  assert.ok(!short.ok && /12/.test(short.errors.newPassword));

  const noDigit = parsePasswordChange(form({ ...base, newPassword: "uniquement-des-lettres", confirmPassword: "uniquement-des-lettres" }));
  assert.ok(!noDigit.ok && /lettre et un chiffre/.test(noDigit.errors.newPassword));

  const mismatch = parsePasswordChange(form({ ...base, confirmPassword: "autre-chose-12345" }));
  assert.ok(!mismatch.ok && /différents/.test(mismatch.errors.confirmPassword));

  const same = parsePasswordChange(form({ ...base, newPassword: base.currentPassword, confirmPassword: base.currentPassword }));
  assert.ok(!same.ok && /différent de l'actuel/.test(same.errors.newPassword));
});

test("jeton : seule l'empreinte est conservée, durée d'une heure", () => {
  const now = Date.UTC(2026, 11, 15, 10, 0, 0);
  const { token, tokenHash, expiresAt } = newEmailToken(now);
  assert.notEqual(token, tokenHash);
  assert.equal(hashToken(token), tokenHash);
  assert.equal(expiresAt.getTime() - now, EMAIL_TOKEN_TTL_MS);
  assert.ok(token.length >= 40);
  assert.notEqual(newEmailToken(now).token, token);
  assert.equal(isExpired(expiresAt, now + EMAIL_TOKEN_TTL_MS - 1), false);
  assert.equal(isExpired(expiresAt, now + EMAIL_TOKEN_TTL_MS), true);
});

test("session : refusée si ouverte avant le changement de mot de passe", () => {
  const changedAt = new Date("2026-12-15T10:00:30.500Z");
  const at = (iso: string) => Math.floor(Date.parse(iso) / 1000);
  assert.equal(isSessionRevoked(at("2026-12-15T09:00:00Z"), changedAt), true);
  assert.equal(isSessionRevoked(at("2026-12-15T10:00:29Z"), changedAt), true);
  assert.equal(isSessionRevoked(at("2026-12-15T10:00:30Z"), changedAt), false); // même seconde : dans le doute, on ne coupe pas
  assert.equal(isSessionRevoked(at("2026-12-15T10:05:00Z"), changedAt), false);
  assert.equal(isSessionRevoked(undefined, changedAt), true); // ancien jeton sans date
  assert.equal(isSessionRevoked(undefined, null), false); // mot de passe jamais changé
  assert.equal(isSessionRevoked(at("2026-12-15T09:00:00Z"), null), false);
});

test("courrier : le lien de confirmation est complet et encodé", () => {
  const link = emailConfirmationUrl("http://localhost:3000/", "a+b/c=");
  assert.equal(link, "http://localhost:3000/admin/settings/confirmer?token=a%2Bb%2Fc%3D");
  const mail = buildEmailChangeMail({ firstName: "Camille", link });
  assert.match(mail.subject, /Confirmez/);
  assert.ok(mail.text.includes(link));
  assert.ok(mail.text.startsWith("Bonjour Camille,"));
  assert.match(mail.text, /60 minutes/);
});
