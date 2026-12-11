import assert from "node:assert/strict";
import { test } from "node:test";
import {
  EXTENSIONS,
  MAX_REQUEST_BYTES,
  MAX_UPLOAD_BYTES,
  MEDIA_ID_PATTERN,
  detectImageType,
  parseUploadMeta,
} from "../../src/features/media/media";

const bytes = (...values: number[]) => new Uint8Array(values);
const ascii = (text: string) => [...text].map((c) => c.charCodeAt(0));
const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
};

test("type réel lu dans les premiers octets : JPEG, PNG, WebP", () => {
  assert.equal(detectImageType(bytes(0xff, 0xd8, 0xff, 0xe0, 0, 0x10)), "image/jpeg");
  assert.equal(detectImageType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0)), "image/png");
  assert.equal(detectImageType(bytes(...ascii("RIFF"), 1, 2, 3, 4, ...ascii("WEBPVP8 "))), "image/webp");
});

test("tout autre contenu est refusé, même avec une extension d'image", () => {
  assert.equal(detectImageType(bytes(...ascii("GIF89a"))), null);
  assert.equal(detectImageType(bytes(...ascii("<svg xmlns=\"http://www.w3.org/2000/svg\"></svg>"))), null);
  assert.equal(detectImageType(bytes(...ascii("<?php echo 1;"))), null);
  assert.equal(detectImageType(bytes(0x50, 0x4b, 0x03, 0x04)), null); // zip
  assert.equal(detectImageType(bytes(...ascii("RIFF"), 1, 2, 3, 4, ...ascii("WAVEfmt "))), null); // RIFF non WebP
  assert.equal(detectImageType(bytes()), null);
  assert.equal(detectImageType(bytes(0xff, 0xd8)), null); // tronqué
});

test("limites : 2 Mo pour le fichier, marge pour l'enveloppe multipart", () => {
  assert.equal(MAX_UPLOAD_BYTES, 2 * 1024 * 1024);
  assert.ok(MAX_REQUEST_BYTES > MAX_UPLOAD_BYTES);
  assert.deepEqual(Object.values(EXTENSIONS).sort(), ["jpg", "png", "webp"]);
});

test("identifiant de média : 24 caractères hexadécimaux seulement", () => {
  assert.equal(MEDIA_ID_PATTERN.test("a1b2c3d4e5f6a1b2c3d4e5f6"), true);
  assert.equal(MEDIA_ID_PATTERN.test("../../etc/passwd"), false);
  assert.equal(MEDIA_ID_PATTERN.test("A1B2C3D4E5F6A1B2C3D4E5F6"), false);
});

test("déclaration de droits obligatoire (422)", () => {
  const missing = parseUploadMeta(form({}));
  assert.equal(missing.ok, false);
  if (!missing.ok) {
    assert.equal(missing.status, 422);
    assert.ok(missing.fields.declarationDroits);
  }
  assert.equal(parseUploadMeta(form({ declarationDroits: "false" })).ok, false);
  assert.equal(parseUploadMeta(form({ declarationDroits: "true" })).ok, true);
});

test("métadonnées : nettoyées, limitées, adresse web contrôlée (400)", () => {
  const ok = parseUploadMeta(
    form({ declarationDroits: "true", caption: "  Liboké  ", author: "Mama Jeanne", sourceUrl: "https://exemple.org/photo" }),
  );
  assert.ok(ok.ok);
  if (ok.ok) assert.deepEqual(ok.meta, { caption: "Liboké", author: "Mama Jeanne", sourceUrl: "https://exemple.org/photo" });

  const tooLong = parseUploadMeta(form({ declarationDroits: "true", caption: "x".repeat(301) }));
  assert.equal(tooLong.ok, false);
  if (!tooLong.ok) assert.equal(tooLong.status, 400);

  const badUrl = parseUploadMeta(form({ declarationDroits: "true", sourceUrl: "javascript:alert(1)" }));
  assert.equal(badUrl.ok, false);
});