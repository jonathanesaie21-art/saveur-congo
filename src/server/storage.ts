import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { del, get, put } from "@vercel/blob";

/**
 * Stockage PRIVÉ des fichiers envoyés : ils ne sortent que par GET /api/v1/media/{id},
 * qui contrôle la validation des droits.
 * En ligne (Vercel Blob connecté au projet) : magasin Blob privé. Sinon : dossier local .data/uploads.
 */
const useBlob = () => Boolean(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);
const root = () => path.resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR || ".data/uploads");

/** Clé = identifiant généré par le serveur + extension : aucun nom de fichier du client n'est utilisé. */
const SAFE_KEY = /^[a-f0-9]{24}\.(jpg|png|webp)$/;
const target = (key: string) => {
  if (!SAFE_KEY.test(key)) throw new Error("Clé de stockage invalide");
  return path.join(/*turbopackIgnore: true*/ root(), key);
};

export async function saveFile(key: string, bytes: Uint8Array): Promise<void> {
  const file = target(key);
  if (useBlob()) {
    await put(key, Buffer.from(bytes), { access: "private" }); // jamais d'écrasement par défaut
    return;
  }
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, bytes, { flag: "wx" }); // jamais d'écrasement
}

export async function readStoredFile(key: string): Promise<Buffer | null> {
  const file = target(key);
  if (useBlob()) {
    const result = await get(key, { access: "private" });
    if (result?.statusCode !== 200) return null;
    return Buffer.from(await new Response(result.stream).arrayBuffer());
  }
  try {
    return await readFile(/*turbopackIgnore: true*/ file);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

export async function removeFile(key: string): Promise<void> {
  const file = target(key);
  await (useBlob() ? del(key) : unlink(file)).catch(() => {});
}