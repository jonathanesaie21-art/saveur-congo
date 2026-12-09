import assert from "node:assert/strict";
import { test } from "node:test";
import {
  FOOTER_EXPLORE,
  FOOTER_PARTICIPATE,
  PUBLIC_NAV,
  isActive,
} from "../../src/components/layout/public-nav";

test("aucun lien public ne mène à l'administration", () => {
  for (const item of [...PUBLIC_NAV, ...FOOTER_EXPLORE, ...FOOTER_PARTICIPATE])
    assert.ok(!item.href.startsWith("/admin"), item.href);
});

test("page active : l'accueil seulement sur « / »", () => {
  assert.equal(isActive("/", "/"), true);
  assert.equal(isActive("/contribuer", "/"), false);
});

test("page active : sous-pages incluses, préfixes proches exclus", () => {
  assert.equal(isActive("/plats", "/plats"), true);
  assert.equal(isActive("/plats/madesu", "/plats"), true);
  assert.equal(isActive("/platsX", "/plats"), false);
  assert.equal(isActive("/suivi", "/contribuer"), false);
});
