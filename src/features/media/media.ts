import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_BYTES } from "../../lib/contracts";

/**
 * Photographies envoyées par les contributeurs (M06, RG08, CV11).
 * Règle d'or : un fichier envoyé est PRIVÉ tant qu'un modérateur n'a pas validé ses droits.
 */

export type ImageMime = (typeof ALLOWED_IMAGE_TYPES)[number];

export const MAX_UPLOAD_BYTES = MAX_IMAGE_BYTES; // 2 Mo
/** Marge pour l'enveloppe multipart (champs texte, en-têtes) : au-delà, on refuse avant de lire le corps. */
export const MAX_REQUEST_BYTES = MAX_IMAGE_BYTES + 64 * 1024;
export const MAX_MEDIA_PER_CONTRIBUTION = 5;

export const EXTENSIONS: Record<ImageMime, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/** Identifiant généré par le serveur (24 caractères hexadécimaux). */
export const MEDIA_ID_PATTERN = /^[a-f0-9]{24}$/;

export const MEDIA_ACTIONS = {
  verified: "Validation des droits d'une photographie",
  unverified: "Retrait de la validation des droits d'une photographie",
  attached: "Rattachement d'une photographie à une fiche",
  detached: "Retrait d'une photographie d'une fiche",
} as const;

const startsWith = (bytes: Uint8Array, signature: number[], offset = 0) =>
  bytes.length >= offset + signature.length &&
  signature.every((value, i) => bytes[offset + i] === value);

/**
 * Type réel du fichier, lu dans ses premiers octets (jamais d'après le nom ni l'en-tête Content-Type,
 * qui sont fournis par le client). Renvoie null si ce n'est pas un JPEG, PNG ou WebP.
 */
export function detectImageType(bytes: Uint8Array): ImageMime | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
  return null;
}

export interface UploadMeta {
  caption?: string;
  author?: string;
  license?: string;
  sourceUrl?: string;
}

const LIMITS = { caption: 300, author: 120, license: 120, sourceUrl: 500 } as const;

const clean = (value: FormDataEntryValue | null | undefined) =>
  typeof value === "string" ? value.trim() : "";

/** Métadonnées du formulaire d'envoi. `rights` : la déclaration de droits est obligatoire (422 sinon). */
export function parseUploadMeta(input: {
  get(name: string): FormDataEntryValue | null;
}): { ok: true; meta: UploadMeta } | { ok: false; status: 400 | 422; fields: Record<string, string> } {
  const fields: Record<string, string> = {};
  const meta: UploadMeta = {};

  for (const key of ["caption", "author", "license", "sourceUrl"] as const) {
    const value = clean(input.get(key));
    if (!value) continue;
    if (value.length > LIMITS[key]) fields[key] = `${LIMITS[key]} caractères maximum`;
    else meta[key] = value;
  }
  if (meta.sourceUrl && !/^https?:\/\/\S+$/i.test(meta.sourceUrl)) fields.sourceUrl = "Adresse web invalide";
  if (Object.keys(fields).length) return { ok: false, status: 400, fields };

  if (clean(input.get("declarationDroits")) !== "true") {
    return {
      ok: false,
      status: 422,
      fields: { declarationDroits: "La déclaration de droits et d'autorisations est obligatoire." },
    };
  }
  return { ok: true, meta };
}