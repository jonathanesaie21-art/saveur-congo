import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Stockage des fichiers envoyés. Choix du MVP (à valider par le responsable du projet) : dossier PRIVÉ
 * sur le serveur, jamais servi tel quel (le dossier n'est pas dans /public ; les fichiers ne sortent que par
 * GET /api/v1/media/{id}, qui contrôle la validation des droits).
 *
 * Limite : le disque d'un hébergement serverless (Vercel) est éphémère. Avant la mise en ligne, remplacer
 * ces trois fonctions par un stockage objet (S3, Cloudflare R2, Vercel Blob...) : le reste du code ne change pas.
 */
const root = () => path.resolve(process.env.UPLOAD_DIR || ".data/uploads");

/** Clé = identifiant généré par le serveur + extension : aucun nom de fichier du client n'est utilisé. */
const SAFE_KEY = /^[a-f0-9]{24}\.(jpg|png|webp)$/;
const target = (key: string) => {
  if (!SAFE_KEY.test(key)) throw new Error("Clé de stockage invalide");
  return path.join(root(), key);
};

export async function saveFile(key: string, bytes: Uint8Array): Promise<void> {
  const file = target(key);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, bytes, { flag: "wx" }); // jamais d'écrasement
}

export async function readStoredFile(key: string): Promise<Buffer | null> {
  try {
    return await readFile(target(key));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

export async function removeFile(key: string): Promise<void> {
  await unlink(target(key)).catch(() => {});
}