"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui";
import type { ApiError } from "@/lib/contracts";

/** Statut des droits d'une photographie jointe, et bouton de validation pour qui peut décider (RG08, CV11). */
export function MediaRights({
  id,
  declared,
  verified,
  canDecide,
}: {
  id: string;
  declared: boolean;
  verified: boolean;
  canDecide: boolean;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  async function toggle() {
    setPending(true);
    setError(undefined);
    try {
      const response = await fetch(`/api/v1/admin/media/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ verified: !verified }),
      });
      if (response.ok) {
        router.refresh();
        return;
      }
      const body = (await response.json().catch(() => null)) as ApiError | null;
      setError(body?.error.message ?? "Une erreur est survenue. Réessayez.");
    } catch {
      setError("Connexion impossible. Réessayez.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mt-3 space-y-3">
      <p className="text-sm font-medium">
        {verified
          ? "Droits validés : la photographie peut être publiée."
          : declared
            ? "Droits déclarés, non validés : la photographie reste privée."
            : "Aucune déclaration de droits."}
      </p>
      {canDecide && (declared || verified) && (
        <Button variant="outline" disabled={pending} onClick={toggle}>
          {pending
            ? "Enregistrement…"
            : verified
              ? "Retirer la validation des droits"
              : "Valider les droits"}
        </Button>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}