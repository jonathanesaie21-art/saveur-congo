"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui";
import type { ApiError } from "@/lib/contracts";

/** Marque le retour « Traité » avec un commentaire obligatoire (RG09). */
export function TreatForm({ id }: { id: string }) {
  const router = useRouter();
  const [comment, setComment] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!comment.trim()) {
      setError("Le commentaire est obligatoire.");
      return;
    }
    setPending(true);
    setError(undefined);
    try {
      const response = await fetch(`/api/v1/admin/reports/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ comment }),
      });
      if (response.ok) {
        router.refresh();
        return;
      }
      const body = (await response.json().catch(() => null)) as ApiError | null;
      setError(body?.error.message ?? "Une erreur est survenue. Réessayez.");
      if (response.status === 409) router.refresh();
    } catch {
      setError(
        "Connexion impossible. Votre commentaire est conservé : réessayez.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-4 space-y-4">
      <label className="block text-sm font-medium" htmlFor="treat-comment">
        Commentaire (obligatoire)
      </label>
      <textarea
        id="treat-comment"
        rows={5}
        value={comment}
        maxLength={2000}
        onChange={(e) => setComment(e.target.value)}
        aria-invalid={error ? true : undefined}
        className="w-full rounded-sm border border-forest/25 bg-white p-3 text-base focus:border-forest focus:ring-2 focus:ring-forest/20"
      />
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? "Enregistrement…" : "Marquer comme traité"}
      </Button>
    </form>
  );
}