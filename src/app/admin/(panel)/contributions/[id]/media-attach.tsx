"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui";
import type { ApiError } from "@/lib/contracts";

/** Rattache une photographie (droits validés) à une fiche, comme photo principale ou non, ou l'en retire. */
export function MediaAttach({
  id,
  rightsVerified,
  recipeId,
  recipeName,
  isPrimary,
  recipes,
}: {
  id: string;
  rightsVerified: boolean;
  recipeId: string | null;
  recipeName: string | null;
  isPrimary: boolean;
  recipes: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [target, setTarget] = useState(recipeId ?? "");
  const [primary, setPrimary] = useState(isPrimary);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  async function send(body: { recipeId: string | null; primary?: boolean }) {
    setPending(true);
    setError(undefined);
    try {
      const response = await fetch(`/api/v1/admin/media/${id}/recipe`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (response.ok) {
        router.refresh();
        return;
      }
      const data = (await response.json().catch(() => null)) as ApiError | null;
      setError(data?.error.message ?? "Une erreur est survenue. Réessayez.");
    } catch {
      setError("Connexion impossible. Réessayez.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mt-4 space-y-3 border-t border-forest/10 pt-4">
      <p className="text-sm font-medium">
        {recipeName
          ? `Rattachée à la fiche « ${recipeName} »${isPrimary ? " (photo principale)" : ""}.`
          : "Non rattachée à une fiche."}
      </p>
      {!rightsVerified ? (
        <p className="text-sm text-muted">
          Validez d&apos;abord les droits pour pouvoir la rattacher à une fiche.
        </p>
      ) : (
        <>
          <label className="block text-sm" htmlFor={`attach-${id}`}>
            Fiche
          </label>
          <select
            id={`attach-${id}`}
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            className="min-h-12 w-full rounded-sm border border-forest/25 bg-white px-3 text-base focus:border-forest focus:ring-2 focus:ring-forest/20"
          >
            <option value="">Choisir une fiche…</option>
            {recipes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={primary}
              onChange={(e) => setPrimary(e.target.checked)}
              className="size-5"
            />
            Photo principale de la fiche (remplace l&apos;actuelle)
          </label>
          <div className="flex flex-wrap gap-3">
            <Button
              disabled={pending || !target}
              onClick={() => send({ recipeId: target, primary })}
            >
              {pending ? "Enregistrement…" : "Rattacher à la fiche"}
            </Button>
            {recipeId && (
              <Button
                variant="outline"
                disabled={pending}
                onClick={() => send({ recipeId: null })}
              >
                Retirer de la fiche
              </Button>
            )}
          </div>
        </>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}