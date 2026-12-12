import assert from "node:assert/strict";
import { test } from "node:test";
import { contributionSchema } from "../../src/features/contributions/contribution-schema";
import { revisionSchema } from "../../src/features/contributions/revision";
import { decisionSchema } from "../../src/features/moderation/moderation";
import {
  generatePublicId,
  generateSecret,
  hashSecret,
  normalizeSecret,
  verifySecret,
} from "../../src/server/tracking";

test("secret de suivi : 16 caractères sans I, O, 0, 1, par groupes de 4", () => {
  for (let i = 0; i < 200; i++) {
    const secret = generateSecret();
    assert.match(secret, /^([A-HJ-NP-Z2-9]{4}-){3}[A-HJ-NP-Z2-9]{4}$/);
  }
});

test("secrets et identifiants : 500 tirages, aucun doublon", () => {
  const secrets = new Set(Array.from({ length: 500 }, generateSecret));
  const ids = new Set(Array.from({ length: 500 }, generatePublicId));
  assert.equal(secrets.size, 500);
  assert.equal(ids.size, 500);
});

test("normalisation : casse, espaces et tirets ignorés", () => {
  assert.equal(normalizeSecret(" abcd-efgh 2345-6789 "), "ABCDEFGH23456789");
});

test("empreinte : jamais le secret en clair, et un sel différent à chaque calcul", async () => {
  const secret = generateSecret();
  const [a, b] = [await hashSecret(secret), await hashSecret(secret)];
  assert.notEqual(a, b);
  assert.ok(!a.includes(normalizeSecret(secret)));
  assert.ok(!a.includes(secret));
});

test("vérification : bon secret (même mal saisi) accepté, autre secret ou vide refusé", async () => {
  const secret = generateSecret();
  const hash = await hashSecret(secret);
  assert.equal(await verifySecret(secret.toLowerCase().replaceAll("-", " "), hash), true);
  assert.equal(await verifySecret(generateSecret(), hash), false);
  assert.equal(await verifySecret("", hash), false);
});

test("schémas Zod : un corps qui n'est pas un objet est refusé", () => {
  for (const schema of [contributionSchema, revisionSchema, decisionSchema])
    for (const body of [null, undefined, [], "texte", 42, true])
      assert.equal(schema.safeParse(body).success, false, JSON.stringify(body));
});

test("schémas Zod : un type erroné est refusé, sans exception", () => {
  assert.equal(decisionSchema.safeParse({ decision: ["ACCEPTEE"], comment: "ok" }).success, false);
  assert.equal(decisionSchema.safeParse({ decision: "ACCEPTEE", comment: { a: 1 } }).success, false);
  assert.equal(revisionSchema.safeParse({ message: 123 }).success, false);
});

test("schémas Zod : le HTML est conservé comme du texte, il sera échappé à l'affichage", () => {
  const r = revisionSchema.safeParse({ message: "<script>alert(1)</script>" });
  assert.equal(r.success, true);
  if (r.success) assert.equal(r.data.message, "<script>alert(1)</script>");
});

test("schémas Zod : les clés dangereuses (__proto__) n'atteignent pas les données validées", () => {
  const body = JSON.parse('{"message":"ok","__proto__":{"admin":true}}');
  const r = revisionSchema.safeParse(body);
  assert.equal(r.success, true);
  if (r.success) assert.equal(({} as Record<string, unknown>).admin, undefined);
});