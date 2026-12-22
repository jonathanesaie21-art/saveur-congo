"use client";

import { useState } from "react";
import {
  FeedbackDialog,
  type FeedbackKind,
  type FeedbackValues,
} from "@/components/domain/FeedbackDialog";
import { Modal } from "@/components/ui/Modal";
import { Notice } from "@/components/ui/Feedback";
import { Photo } from "@/components/ui/Photo";

/** Image de la fiche : un clic ouvre une modale accessible (Échap pour fermer, focus piégé par Modal). */
export function EnlargeableImage({
  src,
  alt,
  name,
}: {
  src: string | null;
  alt: string;
  name: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Agrandir la photographie : ${name}`}
        className="group relative block h-80 w-full overflow-hidden rounded-t-[35%] shadow-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-forest md:h-[26rem]"
      >
        <Photo src={src} alt={alt} />
        <span className="absolute bottom-4 right-4 bg-cream px-4 py-3 text-sm">
          Agrandir ↗
        </span>
      </button>
      {open && (
        <Modal title={name} onClose={() => setOpen(false)}>
          <Photo src={src} alt={alt} className="max-h-[65vh] object-contain" />
        </Modal>
      )}
    </>
  );
}

const MESSAGES: Record<number, string> = {
  400: "Vérifiez votre message et réessayez.",
  404: "Cette fonction n’est pas encore disponible. Merci de votre patience.",
  405: "Cette fonction n’est pas encore disponible. Merci de votre patience.",
  429: "Trop de tentatives. Réessayez dans quelques minutes.",
};

/** « Proposer une correction » et « Signaler une information » : ne modifient jamais la fiche (RG07, RG11). */
export function FeedbackActions({
  recipeId,
  recipeName,
}: {
  recipeId: string;
  recipeName: string;
}) {
  const [kind, setKind] = useState<FeedbackKind | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [notice, setNotice] = useState("");

  const open = (next: FeedbackKind) => {
    setError(undefined);
    setNotice("");
    setKind(next);
  };

  const submit = async (values: FeedbackValues) => {
    if (!kind) return;
    setPending(true);
    setError(undefined);
    try {
      const res = await fetch(
        `/api/v1/recipes/${encodeURIComponent(recipeId)}/${kind === "correction" ? "corrections" : "reports"}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(values),
        },
      );
      if (res.ok) {
        setKind(null);
        setNotice(
          "Merci, votre retour sera examiné. La fiche ne change pas automatiquement.",
        );
      } else {
        setError(
          MESSAGES[res.status] ??
            "Une erreur est survenue. Réessayez plus tard.",
        );
      }
    } catch {
      setError("Connexion impossible. Vérifiez votre réseau et réessayez.");
    } finally {
      setPending(false);
    }
  };

  const link =
    "flex min-h-11 items-center text-sm underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-forest";
  return (
    <>
      <button
        type="button"
        className={`mt-4 ${link}`}
        onClick={() => open("correction")}
      >
        Proposer une correction
      </button>
      <button
        type="button"
        className={link}
        onClick={() => open("signalement")}
      >
        Signaler une information
      </button>
      {notice && (
        <div className="mt-4">
          <Notice onDismiss={() => setNotice("")}>{notice}</Notice>
        </div>
      )}
      {kind && (
        <FeedbackDialog
          kind={kind}
          recipeName={recipeName}
          pending={pending}
          error={error}
          onSubmit={submit}
          onClose={() => setKind(null)}
        />
      )}
    </>
  );
}
