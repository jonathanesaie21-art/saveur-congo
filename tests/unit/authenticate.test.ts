import assert from "node:assert/strict";
import { test } from "node:test";
import {
  authenticate,
  type FindUserByEmail,
} from "../../src/server/auth/authenticate";
import { hashPassword } from "../../src/server/password";

const PASSWORD = "mot-de-passe-de-test-123";
const EMAIL = "moderateur@example.com";

async function makeFinder(
  overrides: { enabled?: boolean } = {},
): Promise<FindUserByEmail> {
  const passwordHash = await hashPassword(PASSWORD);
  return async (email) =>
    email === EMAIL
      ? {
          id: "u1",
          name: "Modo",
          email,
          role: "MODERATEUR",
          passwordHash,
          enabled: overrides.enabled ?? true,
        }
      : null;
}

test("connexion réussie : retourne le rôle, jamais le hash", async () => {
  const result = await authenticate(
    { email: EMAIL, password: PASSWORD },
    await makeFinder(),
  );
  assert.deepEqual(result, {
    ok: true,
    user: { id: "u1", name: "Modo", email: EMAIL, role: "MODERATEUR" },
  });
});

test("l'e-mail est normalisé (casse et espaces)", async () => {
  const result = await authenticate(
    { email: "  Moderateur@Example.com ", password: PASSWORD },
    await makeFinder(),
  );
  assert.equal(result.ok, true);
});

test("e-mail inconnu : erreur sur le champ e-mail", async () => {
  const result = await authenticate(
    { email: "inconnu@example.com", password: PASSWORD },
    await makeFinder(),
  );
  assert.deepEqual(result, { ok: false, reason: "unknown_email" });
});

test("mauvais mot de passe : erreur sur le champ mot de passe", async () => {
  const result = await authenticate(
    { email: EMAIL, password: "faux" },
    await makeFinder(),
  );
  assert.deepEqual(result, { ok: false, reason: "wrong_password" });
});

test("e-mail mal formé : erreur e-mail, sans interroger la base", async () => {
  const finder: FindUserByEmail = async () =>
    assert.fail("la base ne doit pas être interrogée");
  for (const email of ["", "pas-un-email", "a@b", "a b@c.d", 42, undefined]) {
    assert.deepEqual(
      await authenticate({ email, password: PASSWORD }, finder),
      { ok: false, reason: "invalid_email" },
    );
  }
});

test("mot de passe vide : erreur sur le champ mot de passe, sans interroger la base", async () => {
  const finder: FindUserByEmail = async () =>
    assert.fail("la base ne doit pas être interrogée");
  assert.deepEqual(await authenticate({ email: EMAIL, password: "" }, finder), {
    ok: false,
    reason: "missing_password",
  });
  assert.deepEqual(await authenticate(undefined, finder), {
    ok: false,
    reason: "invalid_email",
  });
});

test("mot de passe démesuré : refusé comme incorrect", async () => {
  const result = await authenticate(
    { email: EMAIL, password: "x".repeat(201) },
    await makeFinder(),
  );
  assert.deepEqual(result, { ok: false, reason: "wrong_password" });
});

test("compte désactivé : signalé seulement avec le BON mot de passe", async () => {
  const finder = await makeFinder({ enabled: false });
  assert.deepEqual(
    await authenticate({ email: EMAIL, password: PASSWORD }, finder),
    { ok: false, reason: "disabled" },
  );
  assert.deepEqual(
    await authenticate({ email: EMAIL, password: "faux" }, finder),
    { ok: false, reason: "wrong_password" },
  );
});
