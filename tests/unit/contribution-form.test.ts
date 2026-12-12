import assert from "node:assert/strict";
import { test } from "node:test";
import {
  checkBusinessRules,
  contributionSchema,
} from "../../src/features/contributions/contribution-schema";
import {
  initialState,
  remapFields,
  stepOfField,
  toRequest,
  validateStep,
  type FormState,
} from "../../src/features/contributions/form-model";

const valid = (over: Partial<FormState> = {}): FormState => ({
  ...initialState(),
  nom: "Poulet à la moambé",
  description: "Plat de poulet à la pâte de noix de palme.",
  ingredients: [
    { nom: "Poulet", quantite: "1", unite: "kg" },
    { nom: "", quantite: "", unite: "" },
  ],
  etapes: ["Découper le poulet.", ""],
  rights: true,
  ...over,
});

test("étape 1 : nom, description, ingrédient et étape obligatoires pour un plat", () => {
  assert.deepEqual(Object.keys(validateStep(0, initialState())).sort(), [
    "etapes",
    "ingredients",
    "plat.description",
    "plat.nom",
  ]);
  assert.deepEqual(validateStep(0, valid()), {});
});

test("étape 1 : ingrédients et étapes facultatifs pour une variante, absents pour un témoignage", () => {
  const base = {
    ingredients: [{ nom: "", quantite: "", unite: "" }],
    etapes: [""],
  };
  assert.deepEqual(validateStep(0, valid({ type: "VARIANTE", ...base })), {});
  assert.deepEqual(validateStep(0, valid({ type: "TEMOIGNAGE", ...base })), {});
});

test("étape 1 : une quantité sans nom d'ingrédient est signalée sur la bonne ligne", () => {
  const errors = validateStep(
    0,
    valid({
      ingredients: [
        { nom: "Poulet", quantite: "", unite: "" },
        { nom: "", quantite: "2", unite: "" },
      ],
    }),
  );
  assert.deepEqual(errors, { "ingredients.1.nom": "Obligatoire" });
});

test("étape 2 : e-mail facultatif mais contrôlé", () => {
  assert.deepEqual(validateStep(1, valid()), {});
  assert.deepEqual(validateStep(1, valid({ email: "abc" })), {
    "contact.email": "Adresse e-mail invalide",
  });
  assert.deepEqual(validateStep(1, valid({ email: "a@b.cd" })), {});
});

test("étape 3 : la déclaration de droits est obligatoire", () => {
  assert.ok(validateStep(2, valid({ rights: false })).declarationDroits);
  assert.deepEqual(validateStep(2, valid()), {});
});

test("le corps envoyé est accepté par le schéma et les règles du serveur", () => {
  for (const type of [
    "RECETTE",
    "VARIANTE",
    "APPELLATION",
    "PHOTO",
    "TEMOIGNAGE",
  ] as const) {
    const { body } = toRequest(
      valid({
        type,
        sources: [{ type: "TEMOIGNAGE", reference: "Entretien T-004" }],
        email: "A@B.cd",
        media: type === "PHOTO" ? [{ id: "a1b2c3d4e5f6a1b2c3d4e5f6", name: "photo.jpg" }] : [],
      }),
    );
    const parsed = contributionSchema.safeParse(body);
    assert.ok(parsed.success, type);
    assert.deepEqual(checkBusinessRules(parsed.data), {}, type);
  }
});

test("les lignes vides sont retirées et jamais envoyées", () => {
  const { body, rows } = toRequest(
    valid({ sources: [{ type: "ECRITE", reference: "  " }] }),
  );
  assert.deepEqual(body.ingredients, [
    { nom: "Poulet", quantite: "1", unite: "kg" },
  ]);
  assert.deepEqual(body.etapes, ["Découper le poulet."]);
  assert.equal(body.sources, undefined);
  assert.equal(body.contact, undefined);
  assert.equal(body.plat.categorieId, undefined);
  assert.deepEqual(rows.ingredients, [0]);
});

test("un témoignage n'envoie ni ingrédients ni étapes", () => {
  const { body } = toRequest(valid({ type: "TEMOIGNAGE" }));
  assert.equal(body.ingredients, undefined);
  assert.equal(body.etapes, undefined);
});

test("les photographies envoyées sont jointes seulement à une contribution de type photo", () => {
  const media = [{ id: "a1b2c3d4e5f6a1b2c3d4e5f6", name: "photo.jpg" }];
  assert.deepEqual(toRequest(valid({ type: "PHOTO", media })).body.mediaIds, [media[0].id]);
  assert.equal("mediaIds" in toRequest(valid({ type: "RECETTE", media })).body, false);
  assert.ok(validateStep(0, valid({ type: "PHOTO", media: [] })).mediaIds);
  assert.equal(validateStep(0, valid({ type: "PHOTO", media })).mediaIds, undefined);
});

test("les erreurs du serveur sont replacées sur les lignes affichées", () => {
  const { rows } = toRequest(
    valid({
      ingredients: [
        { nom: "", quantite: "", unite: "" },
        { nom: "Poulet", quantite: "", unite: "" },
      ],
    }),
  );
  assert.deepEqual(
    remapFields(
      { "ingredients.0.nom": "Trop long", "plat.nom": "Obligatoire" },
      rows,
    ),
    {
      "ingredients.1.nom": "Trop long",
      "plat.nom": "Obligatoire",
    },
  );
});

test("chaque champ en erreur renvoie à son étape", () => {
  assert.equal(stepOfField("plat.nom"), 0);
  assert.equal(stepOfField("etapes.2"), 0);
  assert.equal(stepOfField("sources.0.reference"), 1);
  assert.equal(stepOfField("contact.email"), 1);
  assert.equal(stepOfField("declarationDroits"), 2);
  assert.equal(stepOfField("type"), -1);
});
