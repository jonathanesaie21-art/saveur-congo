import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { createRateLimiter } from "../../src/server/rate-limit";
import {
  enforceRateLimit,
  fakeContributionReceipt,
  isHoneypotTripped,
  RATE_LIMITS,
} from "../../src/server/public-guard";

const headers = (ip: string) => new Headers({ "x-forwarded-for": ip });

test("la 6e contribution d'une même adresse reçoit 429 RATE_LIMITED avec Retry-After", async () => {
  const check = createRateLimiter(() => 0);
  for (let i = 0; i < RATE_LIMITS.contribution.limit; i++)
    assert.equal(enforceRateLimit(headers("1.1.1.1"), "contribution", {}, check), null);
  const blocked = enforceRateLimit(headers("1.1.1.1"), "contribution", { "Cache-Control": "no-store" }, check);
  assert.ok(blocked);
  assert.equal(blocked.status, 429);
  assert.equal(blocked.headers.get("Retry-After"), "900");
  assert.equal(blocked.headers.get("Cache-Control"), "no-store");
  const body = (await blocked.json()) as { error: { code: string } };
  assert.equal(body.error.code, "RATE_LIMITED");
});

test("une autre adresse, ou une autre route, a son propre compteur", () => {
  const check = createRateLimiter(() => 0);
  for (let i = 0; i < 6; i++) enforceRateLimit(headers("1.1.1.1"), "contribution", {}, check);
  assert.equal(enforceRateLimit(headers("2.2.2.2"), "contribution", {}, check), null);
  assert.equal(enforceRateLimit(headers("1.1.1.1"), "report", {}, check), null);
});

test("le champ piège détecte un robot, pas une personne", () => {
  assert.equal(isHoneypotTripped({ website: "http://spam.example" }), true);
  assert.equal(isHoneypotTripped({ website: "   " }), false);
  assert.equal(isHoneypotTripped({ website: "" }), false);
  assert.equal(isHoneypotTripped({ plat: {} }), false);
  assert.equal(isHoneypotTripped(null), false);
  assert.equal(isHoneypotTripped("website"), false);
});

test("le faux accusé de réception a la forme d'un vrai", () => {
  const r = fakeContributionReceipt();
  assert.match(r.submissionId, /^SC-[A-Z2-9]{8}$/);
  assert.match(r.trackingSecret, /^([A-Z2-9]{4}-){3}[A-Z2-9]{4}$/);
  assert.equal(r.status, "SOUMISE");
});

test("échappement : aucun rendu de HTML brut dans le code de l'application", () => {
  const forbidden = /dangerouslySetInnerHTML|\.innerHTML\s*=|document\.write\(|\beval\(/;
  const hits: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.(ts|tsx)$/.test(name) && forbidden.test(readFileSync(path, "utf8"))) hits.push(path);
    }
  };
  walk("src");
  assert.deepEqual(hits, []);
});