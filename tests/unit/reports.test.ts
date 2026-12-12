import assert from "node:assert/strict";
import { test } from "node:test";
import {
  FEEDBACK_ACTIONS,
  canTreat,
  correctionSchema,
  parseReportsQuery,
  reportSchema,
  toReportDetail,
  toReportItem,
  treatSchema,
  type FeedbackRow,
} from "../../src/features/reports/reports";
import { AUDIT_ACTIONS } from "../../src/features/audit/audit";

const row = (over: Partial<FeedbackRow> = {}): FeedbackRow => ({
  id: "f1",
  publicId: "SC-48JHGVHA",
  kind: "SIGNALEMENT",
  status: "SIGNALEMENT_EN_ATTENTE",
  content: "Le  temps de cuisson\nindiqué est inexact.",
  reason: "INEXACTE",
  reference: null,
  email: null,
  createdAt: new Date("2026-12-10T09:00:00Z"),
  recipe: { name: "Liboké de poisson", slug: "liboke-de-poisson" },
  ...over,
});

test("correction valide : texte nettoyé, source vide ignorée", () => {
  const r = correctionSchema.parse({ message: "  Il manque la banane.  ", source: "  " });
  assert.equal(r.message, "Il manque la banane.");
  assert.equal(r.source, undefined);
});

test("correction : message trop court, trop long ou absent refusé", () => {
  assert.equal(correctionSchema.safeParse({ message: "court" }).success, false);
  assert.equal(correctionSchema.safeParse({ message: "x".repeat(2001) }).success, false);
  assert.equal(correctionSchema.safeParse({}).success, false);
});

test("correction : e-mail invalide refusé, vide accepté", () => {
  assert.equal(
    correctionSchema.safeParse({ message: "Un message assez long", contact: { email: "pas-un-mail" } }).success,
    false,
  );
  assert.equal(
    correctionSchema.safeParse({ message: "Un message assez long", contact: { email: "" } }).success,
    true,
  );
  assert.equal(
    correctionSchema.safeParse({ message: "Un message assez long", contact: { email: "a@b.cg" } }).success,
    true,
  );
});

test("signalement : motif obligatoire et connu", () => {
  const base = { message: "Un message assez long" };
  assert.equal(reportSchema.safeParse(base).success, false);
  assert.equal(reportSchema.safeParse({ ...base, reason: "INVENTE" }).success, false);
  assert.equal(reportSchema.safeParse({ ...base, reason: "DROITS_IMAGE" }).success, true);
});

test("traitement : commentaire obligatoire (RG09)", () => {
  assert.equal(treatSchema.safeParse({ comment: "   " }).success, false);
  assert.equal(treatSchema.safeParse({}).success, false);
  assert.equal(treatSchema.safeParse({ comment: "Vérifié auprès de la source." }).success, true);
});

test("liste : paramètres inconnus ignorés, bornes respectées", () => {
  const q = parseReportsQuery(new URLSearchParams("kind=X&status=Y&page=-3&limit=999"));
  assert.deepEqual(q, { kind: undefined, status: undefined, page: 1, limit: 50 });
  const ok = parseReportsQuery(new URLSearchParams("kind=CORRECTION&status=TRAITE&page=2"));
  assert.equal(ok.kind, "CORRECTION");
  assert.equal(ok.status, "TRAITE");
  assert.equal(ok.page, 2);
});

test("item et détail : extrait sur une ligne, historique converti", () => {
  const item = toReportItem(row());
  assert.equal(item.id, "SC-48JHGVHA");
  assert.equal(item.excerpt, "Le temps de cuisson indiqué est inexact.");
  const detail = toReportDetail(row(), [
    {
      id: "a1",
      action: FEEDBACK_ACTIONS.SIGNALEMENT,
      actorName: "Modérateur",
      actorRole: null,
      targetLabel: "x",
      before: null,
      after: "TRAITE",
      comment: null,
      createdAt: new Date("2026-12-11T09:00:00Z"),
    },
  ]);
  assert.equal(detail.history[0].actorRole, "SYSTEME");
  assert.equal(detail.history[0].comment, undefined);
});

test("un retour ne se traite qu'une fois", () => {
  assert.equal(canTreat("SIGNALEMENT_EN_ATTENTE"), true);
  assert.equal(canTreat("TRAITE"), false);
});

test("les actions de traitement sont filtrables dans l'historique", () => {
  for (const action of Object.values(FEEDBACK_ACTIONS))
    assert.ok(AUDIT_ACTIONS.includes(action));
});