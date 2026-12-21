"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui";

type Photo = { id: string; url: string; caption: string | null; isPrimary: boolean };

const MAX = 2 * 1024 * 1024;

/** Réduit une image trop lourde (1600 px maximum, JPEG) pour respecter la limite de 2 Mo. */
async function shrink(file: File): Promise<Blob> {
  if (file.size <= MAX) return file;
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const context = canvas.getContext("2d");
  if (!context) return file;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob ?? file), "image/jpeg", 0.85));
}

async function call(url: string, init: RequestInit) {
  const response = await fetch(url, init);
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error?.message ?? "Une erreur est survenue.");
  return data;
}

const patch = (url: string, body: object) =>
  call(url, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

/** Photos d'une fiche, ajoutées par l'Administrateur avant ou après publication. */
export function RecipePhotos({ recipeId, photos }: { recipeId: string; photos: Photo[] }) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState("");
  const [author, setAuthor] = useState("");
  const [rights, setRights] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [inputKey, setInputKey] = useState(0);

  async function run(task: () => Promise<unknown>) {
    setBusy(true);
    setError(undefined);
    try {
      await task();
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Connexion impossible.");
    } finally {
      setBusy(false);
    }
  }

  const add = () =>
    run(async () => {
      if (!file) return;
      const form = new FormData();
      form.set("file", await shrink(file), file.name);
      form.set("declarationDroits", "true");
      form.set("caption", caption);
      form.set("author", author);
      const { mediaId } = await call("/api/v1/media", { method: "POST", body: form });
      await patch(`/api/v1/admin/media/${mediaId}`, { verified: true });
      await patch(`/api/v1/admin/media/${mediaId}/recipe`, {
        recipeId,
        primary: !photos.some((p) => p.isPrimary),
      });
      setFile(null);
      setCaption("");
      setAuthor("");
      setRights(false);
      setInputKey((k) => k + 1);
    });

  const field = "min-h-12 w-full rounded-sm border border-forest/25 bg-white px-3 text-base";

  return (
    <section className="mt-8 space-y-4 rounded-sm bg-white p-5">
      <h2 className="font-serif text-2xl">Photos de la fiche</h2>

      {photos.length === 0 && <p className="text-sm text-muted">Aucune photo pour le moment.</p>}
      <ul className="grid gap-4 sm:grid-cols-3">
        {photos.map((p) => (
          <li key={p.id} className="space-y-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.url} alt={p.caption ?? "Photo de la fiche"} className="aspect-4/3 w-full object-cover" />
            {p.isPrimary ? (
              <p className="text-sm font-medium">Photo principale</p>
            ) : (
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => run(() => patch(`/api/v1/admin/media/${p.id}/recipe`, { recipeId, primary: true }))}
              >
                Définir comme principale
              </Button>
            )}
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => run(() => patch(`/api/v1/admin/media/${p.id}/recipe`, { recipeId: null }))}
            >
              Retirer
            </Button>
          </li>
        ))}
      </ul>

      <label className="block text-sm">
        Image (JPEG, PNG ou WebP)
        <input
          key={inputKey}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="mt-1 block w-full"
        />
      </label>
      <label className="block text-sm">
        Légende
        <input value={caption} maxLength={300} onChange={(e) => setCaption(e.target.value)} className={field} />
      </label>
      <label className="block text-sm">
        Auteur ou source
        <input value={author} maxLength={120} onChange={(e) => setAuthor(e.target.value)} className={field} />
      </label>
      <label className="flex items-center gap-3 text-sm">
        <input type="checkbox" checked={rights} onChange={(e) => setRights(e.target.checked)} className="size-5" />
        Je confirme avoir le droit de publier cette photo
      </label>
      <Button disabled={busy || !file || !rights} onClick={add}>
        {busy ? "Envoi…" : "Ajouter la photo"}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
