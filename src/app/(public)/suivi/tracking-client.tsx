"use client";

import { useState } from "react";
import {
  RevisionDialog,
  type RevisionValues,
} from "@/components/domain/RevisionDialog";
import {
  TrackingForm,
  TrackingStatusCard,
} from "@/components/domain/TrackingForm";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Feedback";
import type { ContributionTrackView } from "@/lib/contracts";

const MESSAGES: Record<number, string> = {
  400: "Renseignez l'identifiant et le code secret.",
  404: "Identifiant ou code secret incorrect. Aucune information affichée.",
  409: "Le statut de la contribution vient de changer. Consultez à nouveau le suivi.",
  429: "Trop de tentatives. Réessayez dans quelques minutes.",
};
const messageFor = (status: number) =>
  MESSAGES[status] ?? "Une erreur est survenue. Réessayez plus tard.";
const NETWORK_ERROR =
  "Connexion impossible. Vérifiez votre réseau et réessayez.";

export function TrackingClient({ defaultId }: { defaultId?: string }) {
  const [view, setView] = useState<ContributionTrackView | null>(null);
  // Les identifiants restent uniquement en mémoire, le temps de la page : rien n'est stocké dans le navigateur.
  const [credentials, setCredentials] = useState<{
    id: string;
    secret: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [revisionError, setRevisionError] = useState<string | undefined>();
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");

  const lookup = async ({
    submissionId,
    secret,
  }: {
    submissionId: string;
    secret: string;
  }) => {
    setLoading(true);
    setError(undefined);
    setNotice("");
    setView(null);
    setCredentials(null);
    try {
      const res = await fetch(
        `/api/v1/contributions/track?id=${encodeURIComponent(submissionId)}`,
        {
          headers: { "X-Tracking-Secret": secret },
          cache: "no-store",
        },
      );
      if (res.ok) {
        setView((await res.json()) as ContributionTrackView);
        setCredentials({ id: submissionId, secret });
      } else {
        setError(messageFor(res.status));
      }
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setLoading(false);
    }
  };

  const respond = async (values: RevisionValues) => {
    if (!credentials) return;
    setPending(true);
    setRevisionError(undefined);
    try {
      const res = await fetch(
        `/api/v1/contributions/track/revision?id=${encodeURIComponent(credentials.id)}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Tracking-Secret": credentials.secret,
          },
          body: JSON.stringify({
            message: values.message,
            plat: { nom: values.nom, description: values.description },
          }),
        },
      );
      if (res.ok) {
        setView((await res.json()) as ContributionTrackView);
        setDialogOpen(false);
        setNotice(
          "Votre réponse a bien été envoyée. Votre contribution repasse en examen.",
        );
      } else {
        setRevisionError(messageFor(res.status));
      }
    } catch {
      setRevisionError(NETWORK_ERROR);
    } finally {
      setPending(false);
    }
  };

  const reset = () => {
    setView(null);
    setCredentials(null);
    setNotice("");
    setError(undefined);
  };

  return (
    <>
      <TrackingForm
        defaultSubmissionId={defaultId}
        loading={loading}
        error={error}
        onSubmit={lookup}
      />

      {notice && (
        <div className="mt-6">
          <Notice onDismiss={() => setNotice("")}>{notice}</Notice>
        </div>
      )}

      {view && (
        <>
          <TrackingStatusCard
            contribution={view}
            onRespond={() => {
              setRevisionError(undefined);
              setDialogOpen(true);
            }}
          />
          <Button variant="outline" className="mt-6" onClick={reset}>
            Effacer et faire une autre recherche
          </Button>
        </>
      )}

      {dialogOpen && view && (
        <RevisionDialog
          currentName={view.name}
          moderatorComment={view.moderatorComment}
          pending={pending}
          error={revisionError}
          onSubmit={respond}
          onClose={() => setDialogOpen(false)}
        />
      )}
    </>
  );
}
