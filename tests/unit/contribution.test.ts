import assert from "node:assert/strict";
import { test } from "node:test";
import {
  checkBusinessRules,
  contributionSchema,
  toFieldErrors,
  toPayload,
} from "../../src/features/contributions/contribution-schema";
import {
  generatePublicId,
  generateSecret,
  hashSecret,
  normalizeSecret,
  verifySecret,
} from "../../src/server/tracking";

// Exemple du cadrage §11, avec « media » (champ inconnu, ignoré)
const cadrage = () => ({
  type: "RECETTE",
  plat: { nom: "Nom du plat", description: "Description", categorieId: "cat_123" },
  ingredients: [{ nom: "Ingrédient", quantite: "2", unite: "pièces" }],
  etapes: ["Étape 1", "Étape 2"],
  territoires: ["territory_01"],
  sources: [{ type: "TEMOIGNAGE", reference: "Entretien codé T-004" }],
  media: [],
  contact: { email: "facultatif" },
  declarationDroits: true,
});

const valid = () => ({ ...cadrage(), contact: { email: "Visiteur@Exemple.test " } });

test("contribution valide : champs nettoyés, e-mail en minuscules, champ inconnu ignoré", () => {
  const result = contributionSchema.safeParse(valid());
  assert.equal(result.success, true);
  if (!result.success) return;
  assert.equal(result.data.contact?.email, "visiteur@exemple.test");
  assert.equal(Object.hasOwn(result.data, "media"), false);
});

test("l'e-mail est facultatif : absent ou vide accepté, mal formé refusé (400)", () => {
  assert.equal(contributionSchema.safeParse({ ...valid(), contact: undefined }).success, true);
  assert.equal(contributionSchema.safeParse({ ...valid(), contact: { email: "" } }).success, true);
  const bad = contributionSchema.safeParse(cadrage()); // « facultatif » n'est pas une adresse
  assert.equal(bad.success, false);
  if (!bad.success) assert.equal(toFieldErrors(bad.error)["contact.email"], "Adresse e-mail invalide");
});

test("champs obligatoires et limites : erreurs par champ", () => {
  const result = contributionSchema.safeParse({ ...valid(), plat: { nom: "   ", description: "x".repeat(5001) } });
  assert.equal(result.success, false);
  if (result.success) return;
  const fields = toFieldErrors(result.error);
  assert.equal(fields["plat.nom"], "Obligatoire");
  assert.equal(fields["plat.description"], "5000 caractères maximum");
});

test("type inconnu, droits non booléens et photos non disponibles : refusés", () => {
  assert.equal(contributionSchema.safeParse({ ...valid(), type: "AUTRE" }).success, false);
  assert.equal(contributionSchema.safeParse({ ...valid(), declarationDroits: "oui" }).success, false);
  const withoutRights: Record<string, unknown> = { ...valid() };
  delete withoutRights.declarationDroits;
  assert.equal(contributionSchema.safeParse(withoutRights).success, false);
  assert.equal(contributionSchema.safeParse({ ...valid(), mediaIds: ["m1"] }).success, true);
  assert.equal(contributionSchema.safeParse({ ...valid(), mediaIds: ["a", "b", "c", "d", "e", "f"] }).success,
    false,
  );
  assert.equal(contributionSchema.safeParse({ ...valid(), mediaIds: [] }).success, true);
});

test("règles métier : droits non déclarés et plat sans ingrédient ni étape (422)", () => {
  const parsed = contributionSchema.parse(valid());
  assert.deepEqual(checkBusinessRules(parsed), {});
  assert.ok(checkBusinessRules({ ...parsed, declarationDroits: false }).declarationDroits);
  const bare = checkBusinessRules({ ...parsed, ingredients: undefined, etapes: [] });
  assert.ok(bare.ingredients);
  assert.ok(bare.etapes);
  // Les autres types n'exigent ni ingrédients ni étapes
  assert.deepEqual(checkBusinessRules({ ...parsed, type: "TEMOIGNAGE", ingredients: undefined, etapes: undefined }), {});
});

test("payload stocké : ni e-mail, ni secret, ni droits", () => {
  const payload = toPayload(contributionSchema.parse(valid()));
  assert.deepEqual(Object.keys(payload).sort(), ["etapes", "ingredients", "plat", "sources", "territoires"]);
  assert.equal(JSON.stringify(payload).includes("exemple.test"), false);
});

test("identifiant public et secret : formats et unicité", () => {
  const ids = new Set(Array.from({ length: 2000 }, generatePublicId));
  assert.equal(ids.size, 2000);
  for (const id of ids) assert.match(id, /^SC-[A-HJ-NP-Z2-9]{8}$/);
  assert.match(generateSecret(), /^[A-HJ-NP-Z2-9]{4}(-[A-HJ-NP-Z2-9]{4}){3}$/);
  assert.notEqual(generateSecret(), generateSecret());
});

test("secret : stocké sous forme d'empreinte, vérifié sans tenir compte de la casse ni des tirets", async () => {
  const secret = generateSecret();
  const hash = await hashSecret(secret);
  assert.equal(hash.includes(normalizeSecret(secret)), false); // jamais en clair (RG06)
  assert.match(hash, /^scrypt\$/);
  assert.equal(await verifySecret(secret, hash), true);
  assert.equal(await verifySecret(secret.toLowerCase().replaceAll("-", " "), hash), true);
  assert.equal(await verifySecret("AAAA-AAAA-AAAA-AAAA", hash), false);
  assert.notEqual(await hashSecret(secret), hash); // sel aléatoire
});

test("une contribution de type photo exige au moins une photographie (422)", () => {
  const parsed = contributionSchema.parse({ ...valid(), type: "PHOTO" });
  assert.ok(checkBusinessRules(parsed).mediaIds);
  const withMedia = contributionSchema.parse({ ...valid(), type: "PHOTO", mediaIds: ["a1b2c3d4e5f6a1b2c3d4e5f6"] });
  assert.equal(checkBusinessRules(withMedia).mediaIds, undefined);
});