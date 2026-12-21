import assert from "node:assert/strict";
import { test } from "node:test";
import { parsePasswordSet } from "../../src/features/account/password-set";

test("mot de passe Google : valide quand les règles sont respectées", () => {
  const parsed = parsePasswordSet({ next: "bonjour-congo-2026", confirm: "bonjour-congo-2026" });
  assert.ok(parsed.ok);
  if (parsed.ok) assert.equal(parsed.data.next, "bonjour-congo-2026");
});

test("mot de passe Google : trop court, sans chiffre, confirmation différente, champs vides", () => {
  const short = parsePasswordSet({ next: "court1", confirm: "court1" });
  assert.ok(!short.ok && /10/.test(short.errors.next));

  const noDigit = parsePasswordSet({ next: "uniquement-des-lettres", confirm: "uniquement-des-lettres" });
  assert.ok(!noDigit.ok && /lettre et un chiffre/.test(noDigit.errors.next));

  const mismatch = parsePasswordSet({ next: "bonjour-congo-2026", confirm: "bonjour-congo-2027" });
  assert.ok(!mismatch.ok && /différents/.test(mismatch.errors.confirm));

  const empty = parsePasswordSet({ next: null, confirm: null });
  assert.ok(!empty.ok);
});

test("mot de passe Google : les mots de passe ne sont jamais renvoyés dans les erreurs", () => {
  const bad = parsePasswordSet({ next: "court1", confirm: "autre" });
  assert.ok(!bad.ok);
  if (!bad.ok) assert.ok(!JSON.stringify(bad.errors).includes("court1"));
});
