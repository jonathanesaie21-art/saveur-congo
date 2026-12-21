import assert from "node:assert/strict";
import { test } from "node:test";
import {
  AUDIT_ACTIONS,
  auditScope,
  buildWhere,
  displayValue,
  parseAuditQuery,
  toAuditEntry,
  type AuditRow,
} from "../../src/features/audit/audit";
import { can } from "../../src/lib/permissions";

const q = (s: string) => parseAuditQuery(new URLSearchParams(s));

test("filtres : valeurs inconnues ignorées, jamais d'erreur", () => {
  const query = q("action=Hack&from=pas-une-date&to=2026-02-31&page=-3&limit=999");
  assert.equal(query.action, undefined);
  assert.equal(query.from, undefined);
  assert.equal(query.to, undefined);
  assert.equal(query.page, 1);
  assert.equal(query.limit, 50);
});

test("filtres : action connue, dates valides, bornes inversées remises dans l'ordre", () => {
  const query = q("action=Publication&from=2026-12-10&to=2026-12-01");
  assert.equal(query.action, "Publication");
  assert.equal(query.from, "2026-12-01");
  assert.equal(query.to, "2026-12-10");
  assert.ok(AUDIT_ACTIONS.includes("Refus"));
});

test("visibilité : Administrateur voit tout, les autres rôles leurs actions", () => {
  assert.equal(can("ADMINISTRATEUR", "audit.read_all"), true);
  assert.equal(can("MODERATEUR", "audit.read_all"), false);
  assert.equal(can("REDACTEUR", "audit.read_all"), false);
  assert.deepEqual(auditScope({ id: "u1" }, true), { all: true });
  assert.deepEqual(auditScope({ id: "u1" }, false), { all: false, actorId: "u1" });
});

test("périmètre : un non-administrateur ne peut pas élargir ni changer le responsable", () => {
  const where = buildWhere(q("actor=autre-utilisateur"), { all: false, actorId: "u1" });
  assert.equal(where.actorId, "u1");
  assert.equal(buildWhere(q("actor=u2"), { all: true }).actorId, "u2");
  assert.equal(buildWhere(q(""), { all: true }).actorId, undefined);
});

test("période : du jour inclus au jour inclus (fuseau Brazzaville)", () => {
  const where = buildWhere(q("from=2026-12-01&to=2026-12-02"), { all: true });
  assert.equal(where.createdAt?.gte?.toISOString(), "2026-11-30T23:00:00.000Z");
  assert.equal(where.createdAt?.lt?.toISOString(), "2026-12-02T23:00:00.000Z");
  assert.equal(buildWhere(q(""), { all: true }).createdAt, undefined);
});

const row = (over: Partial<AuditRow> = {}): AuditRow => ({
  id: "a1",
  actorName: "Moderateur",
  actorRole: "MODERATEUR",
  action: "Refus",
  targetLabel: "Liboké · SC-48JHGVHA",
  before: "SOUMISE",
  after: "REFUSEE",
  comment: "Source insuffisante",
  createdAt: new Date("2026-12-01T10:00:00Z"),
  ...over,
});

test("entrée : statuts en français, commentaire et date ISO", () => {
  const entry = toAuditEntry(row());
  assert.equal(entry.before, "Contribution reçue");
  assert.equal(entry.actorRole, "MODERATEUR");
  assert.equal(entry.comment, "Source insuffisante");
  assert.equal(entry.date, "2026-12-01T10:00:00.000Z");
});

test("entrée : action sans rôle = SYSTEME, valeurs libres inchangées, pas de commentaire vide", () => {
  const entry = toAuditEntry(
    row({ actorRole: null, comment: null, before: "Ancien nom", after: null }),
  );
  assert.equal(entry.actorRole, "SYSTEME");
  assert.equal("comment" in entry, false);
  assert.equal(entry.before, "Ancien nom");
  assert.equal(displayValue(null), "");
});