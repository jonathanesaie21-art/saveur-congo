import assert from "node:assert/strict";
import { test } from "node:test";
import { clientIp, createRateLimiter } from "../../src/server/rate-limit";

const OPTIONS = { limit: 3, windowMs: 60_000 };

test("la limite est appliquée : 3 requêtes passent, la 4e est bloquée avec un délai d'attente", () => {
  let now = 1_000_000;
  const check = createRateLimiter(() => now);
  for (let i = 0; i < 3; i++)
    assert.equal(check("track:ip1", OPTIONS).ok, true);
  const blocked = check("track:ip1", OPTIONS);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.retryAfterSeconds, 60);
  now += 20_000;
  assert.equal(check("track:ip1", OPTIONS).retryAfterSeconds, 40);
});

test("le compteur repart à zéro après la fenêtre", () => {
  let now = 0;
  const check = createRateLimiter(() => now);
  for (let i = 0; i < 4; i++) check("k", OPTIONS);
  assert.equal(check("k", OPTIONS).ok, false);
  now += 60_001;
  assert.equal(check("k", OPTIONS).ok, true);
});

test("chaque clé (adresse, route) a son propre compteur", () => {
  const check = createRateLimiter(() => 0);
  for (let i = 0; i < 4; i++) check("track:ip1", OPTIONS);
  assert.equal(check("track:ip1", OPTIONS).ok, false);
  assert.equal(check("track:ip2", OPTIONS).ok, true);
  assert.equal(check("revision:ip1", OPTIONS).ok, true);
});

test("adresse du client : premier élément de X-Forwarded-For, sinon X-Real-IP, sinon local", () => {
  assert.equal(
    clientIp(new Headers({ "x-forwarded-for": "41.1.1.1, 10.0.0.2" })),
    "41.1.1.1",
  );
  assert.equal(clientIp(new Headers({ "x-real-ip": "41.2.2.2" })), "41.2.2.2");
  assert.equal(clientIp(new Headers()), "local");
});
