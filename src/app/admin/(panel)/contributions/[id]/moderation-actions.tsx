"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  DECISION_LABELS,
  ModerationDecisionDialog,
} from "@/components/admin/ModerationDecisionDialog";
import { Button } from "@/components/ui";
import type {
  ApiError,
  ContributionStatus,
  ModerationDecisionValue,
} from "@/lib/contracts";

export function ModerationActions({
  id,
  name,
  status,
  decisions,
}: {
  id: string;
  name: string;
  status: ContributionStatus;
  decisions: ModerationDecisionValue[];
}) {
  const router = useRouter();
  const [decision, setDecision] = useState<ModerationDecisionValue | null>(
    null,
  );
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  if (decisions.length === 0)
    return (
      <p className="mt-3 text-sm text-muted">
        Aucune décision n&apos;est possible pour ce statut.
      </p>
    );

  async function confirm(comment: string) {
    if (!decision) return;
    setPending(true);
    setError(undefined);
    try {
      const response = await fetch(`/api/v1/admin/moderation/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, comment }),
      });
      if (response.ok) {
        setDecision(null);
        router.refresh();
        return;
      }
      const body = (await response.json().catch(() => null)) as ApiError | null;
      setError(body?.error.message ?? "Une erreur est survenue. Réessayez.");
      if (response.status === 409) router.refresh(); // affiche le nouveau statut
    } catch {
      setError(
        "Connexion impossible. Vos saisies sont conservées : réessayez.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <div className="mt-4 flex flex-col gap-3">
        {decisions.map((d) => (
          <Button
            key={d}
            variant={
              d === "ACCEPTEE" || d === "EN_REVISION" ? "primary" : "outline"
            }
            onClick={() => {
              setError(undefined);
              setDecision(d);
            }}
          >
            {DECISION_LABELS[d]}
          </Button>
        ))}
      </div>
      {decision && (
        <ModerationDecisionDialog
          itemName={name}
          currentStatus={status}
          decision={decision}
          pending={pending}
          error={error}
          onConfirm={confirm}
          onCancel={() => setDecision(null)}
        />
      )}
    </>
  );
}
