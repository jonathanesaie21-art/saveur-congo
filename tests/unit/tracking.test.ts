import assert from "node:assert/strict";
import { test } from "node:test";
import {
  applyRevision,
  canResubmit,
  MAX_REVISIONS,
  RESUBMITTED_STATUS,
  revisionCount,
  revisionSchema,
} from "../../src/features/contributions/revision";
import {
  parseTrackingCredentials,
  payloadName,
  readTrackingCredentials,
  toTrackView,
  verifyTracking,
  type TrackedRow,
} from "../../src/features/contributions/tracking";
import { hashSecret, verifySecret } from "../../src/server/tracking";

const SECRET = "ABCD-EFGH-JKLM-NPQR";

const request = (url: string, secret?: string) =>
  new Request(url, {
    headers: secret === undefined ? {} : { "x-tracking-secret": secret },
  });

test("identifiants : casse, espaces et tirets tolérés ; formats invalides refusés", () => {
  assert.deepEqual(
    parseTrackingCredentials(" sc-48jhgvha ", "abcd efgh-jklm npqr"),
    {
      publicId: "SC-48JHGVHA",
      secret: "ABCDEFGHJKLMNPQR",
    },
  );
  assert.equal(parseTrackingCredentials("SC-123", SECRET), null);
  assert.equal(parseTrackingCredentials("SC-48JHGVHA", "trop-court"), null);
  assert.equal(parseTrackingCredentials("SC-48JHGVHI", SECRET), null); // « I » n'existe pas dans l'alphabet
});

test("lecture de la requête : identifiant dans l'URL, secret dans l'en-tête, jamais dans l'URL", () => {
  assert.deepEqual(
    readTrackingCredentials(request("http://x/api?id=SC-48JHGVHA", SECRET)),
    {
      kind: "ok",
      publicId: "SC-48JHGVHA",
      secret: "ABCDEFGHJKLMNPQR",
    },
  );
  assert.equal(
    readTrackingCredentials(request("http://x/api?id=SC-48JHGVHA")).kind,
    "missing",
  );
  assert.equal(
    readTrackingCredentials(request("http://x/api", SECRET)).kind,
    "missing",
  );
  // Un secret placé dans l'URL est ignoré
  assert.equal(
    readTrackingCredentials(
      request("http://x/api?id=SC-48JHGVHA&secret=" + SECRET),
    ).kind,
    "missing",
  );
  assert.equal(
    readTrackingCredentials(request("http://x/api?id=n-importe-quoi", SECRET))
      .kind,
    "invalid",
  );
});

test("mauvais secret ou identifiant inconnu : même résultat, et la comparaison est faite dans les deux cas (CV06)", async () => {
  const stored = await hashSecret(SECRET);
  const dummy = await hashSecret("AAAAAAAAAAAAAAAA");
  const calls: string[] = [];
  const verify = async (secret: string, hash: string) => {
    calls.push(hash);
    return verifySecret(secret, hash);
  };

  assert.equal(await verifyTracking(stored, SECRET, verify, dummy), true);
  assert.equal(
    await verifyTracking(stored, "ZZZZZZZZZZZZZZZZ", verify, dummy),
    false,
  );
  assert.equal(await verifyTracking(null, SECRET, verify, dummy), false); // identifiant inconnu
  assert.equal(
    await verifyTracking(null, "AAAAAAAAAAAAAAAA", verify, dummy),
    false,
  ); // même le secret factice est refusé
  assert.equal(calls.length, 4); // aucune sortie anticipée : durée comparable
  assert.equal(calls[2], dummy);
});

const row = (): TrackedRow => ({
  id: "internal-id",
  publicId: "SC-48JHGVHA",
  type: "RECETTE",
  status: "A_CORRIGER",
  payload: {
    plat: { nom: "Saka-saka", description: "Texte" },
    ingredients: [{ nom: "Manioc" }],
  },
  moderatorComment: "Précisez la source.",
  updatedAt: new Date("2026-12-08T10:00:00.000Z"),
});

test("vue du suivi : uniquement les champs prévus, jamais l'identifiant interne ni le contenu complet", () => {
  const view = toTrackView(row());
  assert.deepEqual(view, {
    submissionId: "SC-48JHGVHA",
    type: "RECETTE",
    name: "Saka-saka",
    status: "A_CORRIGER",
    moderatorComment: "Précisez la source.",
    updatedAt: "2026-12-08T10:00:00.000Z",
  });
  assert.equal(JSON.stringify(view).includes("internal-id"), false);
  assert.equal(JSON.stringify(view).includes("Manioc"), false);
});

test("nom : repli sur « Contribution » si le contenu est absent ou invalide", () => {
  assert.equal(payloadName(null), "Contribution");
  assert.equal(payloadName({ plat: { nom: 12 } }), "Contribution");
  assert.equal(payloadName({ plat: { nom: "Madesu" } }), "Madesu");
});

test("réponse à une correction : seul le statut A_CORRIGER l'autorise, et la contribution repasse en modération", () => {
  assert.equal(canResubmit("A_CORRIGER"), true);
  for (const status of [
    "BROUILLON",
    "SOUMISE",
    "EN_REVISION",
    "ACCEPTEE",
    "REFUSEE",
    "PUBLIEE",
  ] as const) {
    assert.equal(canResubmit(status), false, status);
  }
  assert.equal(RESUBMITTED_STATUS, "SOUMISE");
});

test("formulaire de réponse : message obligatoire, champs vides ignorés", () => {
  assert.equal(revisionSchema.safeParse({ message: "   " }).success, false);
  assert.equal(revisionSchema.safeParse({}).success, false);
  assert.equal(
    revisionSchema.safeParse({ message: "x".repeat(2001) }).success,
    false,
  );
  const parsed = revisionSchema.parse({
    message: " Source ajoutée ",
    plat: { nom: "", description: "  " },
  });
  assert.equal(parsed.message, "Source ajoutée");
  assert.equal(parsed.plat?.nom, undefined);
  assert.equal(parsed.plat?.description, undefined);
});

test("nouvelle version : champs modifiés remplacés, anciens conservés dans l'historique, le reste intact", () => {
  const at = new Date("2026-12-09T08:00:00.000Z");
  const revision = revisionSchema.parse({
    message: "Voici la source",
    plat: { description: "Texte corrigé" },
  });
  const next = applyRevision(row().payload, revision, at);

  assert.deepEqual(next.plat, {
    nom: "Saka-saka",
    description: "Texte corrigé",
  });
  assert.deepEqual((next as Record<string, unknown>).ingredients, [
    { nom: "Manioc" },
  ]);
  assert.deepEqual(next.revisions, [
    {
      at: "2026-12-09T08:00:00.000Z",
      message: "Voici la source",
      previous: { description: "Texte" },
    },
  ]);
});

test("réponse sans modification du contenu : seul le message est consigné, les réponses s'ajoutent", () => {
  const first = applyRevision(
    row().payload,
    revisionSchema.parse({ message: "Un" }),
    new Date(0),
  );
  const second = applyRevision(
    first,
    revisionSchema.parse({ message: "Deux", plat: { nom: "Saka-saka" } }),
    new Date(1),
  );
  assert.equal(revisionCount(second), 2);
  assert.deepEqual(second.revisions[1], {
    at: "1970-01-01T00:00:00.001Z",
    message: "Deux",
  }); // nom identique : aucun changement
  assert.deepEqual(second.plat, { nom: "Saka-saka", description: "Texte" });
  assert.equal(revisionCount(null), 0);
  assert.ok(MAX_REVISIONS > 0);
});
