import { randomBytes } from "node:crypto";
import type { NextRequest } from "next/server";
import {
  EXTENSIONS,
  MAX_REQUEST_BYTES,
  MAX_UPLOAD_BYTES,
  detectImageType,
  parseUploadMeta,
} from "@/features/media/media";
import { createUploadedMedia } from "@/features/media/media-queries";
import { fail } from "@/server/http";
import { clientIp, rateLimit } from "@/server/rate-limit";
import { removeFile, saveFile } from "@/server/storage";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * POST /api/v1/media (multipart/form-data) : champs « file », « declarationDroits » (= "true"),
 * facultatifs « caption », « author », « license », « sourceUrl ».
 * 415 : format non autorisé ou corps non multipart ; 413 : plus de 2 Mo ; 422 : droits non déclarés.
 * Le fichier reste PRIVÉ tant que ses droits ne sont pas validés (RG08, CV11).
 */
export async function POST(request: NextRequest) {
  const limited = rateLimit(`media:${clientIp(request.headers)}`, { limit: 10, windowMs: 15 * 60_000 });
  if (!limited.ok) {
    return fail(
      429,
      { code: "RATE_LIMITED", message: "Trop d'envois. Réessayez dans quelques minutes." },
      { ...NO_STORE, "Retry-After": String(limited.retryAfterSeconds) },
    );
  }

  if (!request.headers.get("content-type")?.toLowerCase().startsWith("multipart/form-data")) {
    return fail(415, { code: "UNSUPPORTED_MEDIA_TYPE", message: "Envoyez le fichier en multipart/form-data." }, NO_STORE);
  }
  const tooLarge = () =>
    fail(413, { code: "PAYLOAD_TOO_LARGE", message: "La photographie dépasse 2 Mo." }, NO_STORE);
  // Refus avant lecture du corps quand la taille est annoncée.
  if (Number(request.headers.get("content-length") ?? 0) > MAX_REQUEST_BYTES) return tooLarge();

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail(400, { code: "VALIDATION_ERROR", message: "Corps de requête invalide." }, NO_STORE);
  }

  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return fail(
      400,
      { code: "VALIDATION_ERROR", message: "Fichier obligatoire.", fields: { file: "Obligatoire" } },
      NO_STORE,
    );
  }
  if (file.size > MAX_UPLOAD_BYTES) return tooLarge();

  const meta = parseUploadMeta(form);
  if (!meta.ok) {
    return fail(
      meta.status,
      {
        code: meta.status === 422 ? "BUSINESS_RULE" : "VALIDATION_ERROR",
        message: meta.status === 422 ? "La déclaration de droits est obligatoire." : "Certains champs sont invalides.",
        fields: meta.fields,
      },
      NO_STORE,
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = detectImageType(bytes);
  if (!mime) {
    return fail(
      415,
      { code: "UNSUPPORTED_MEDIA_TYPE", message: "Format non autorisé : envoyez une image JPEG, PNG ou WebP." },
      NO_STORE,
    );
  }

  const id = randomBytes(12).toString("hex");
  const key = `${id}.${EXTENSIONS[mime]}`;
  try {
    await saveFile(key, bytes);
    const media = await createUploadedMedia(id, mime, meta.meta);
    return Response.json(
      { mediaId: media.id, mimeType: media.mimeType, size: bytes.length, status: "EN_ATTENTE_DE_VALIDATION" },
      { status: 201, headers: NO_STORE },
    );
  } catch (error) {
    await removeFile(key);
    console.error(error);
    return fail(500, { code: "INTERNAL_ERROR", message: "Une erreur est survenue." }, NO_STORE);
  }
}