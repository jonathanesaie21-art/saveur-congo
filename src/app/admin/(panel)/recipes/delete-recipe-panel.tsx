"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Field, Notice, TextArea, TextInput } from "@/components/ui";
import {
  MOTIF_MAX,
  MOTIF_MIN,
  confirmationMatches,
} from "@/features/recipes-admin/recipe-delete";
import type { ApiError } from "@/lib/contracts";

/** Zone dangereuse de la fiche : visible seulement pour l'Administrateur (décidé côté serveur). */
export function DeleteRecipePanel({
  id,
  name,
  published,
}: {
  id: string;
  name: string;
  published: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [motif, setMotif] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);

  const ready =
    confirmationMatches(name, confirmation) && motif.trim().length >= MOTIF_MIN;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || pending) return;
    setPending(true);
    setErrors({});
    try {
      const response = await fetch(
        `/api/v1/admin/recipes/${encodeURIComponent(id)}`,
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ confirmation, motif }),
        },
      );
      if (response.ok) {
        router.push("/admin/recipes");
        router.refresh();
        return;
      }
      const body = (await response.json().catch(() => null)) as ApiError | null;
      setErrors({
        ...(body?.error.fields ?? {}),
        form: body?.error.message ?? "La suppression a échoué. Réessayez.",
      });
    } catch {
      setErrors({
        form: "Connexion impossible. Vérifiez votre réseau puis réessayez.",
      });
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="mt-10 border border-danger/40 bg-white p-6 md:p-8">
      <h2 className="font-serif text-2xl text-danger">Zone dangereuse</h2>
      <p className="mt-3 text-sm leading-6">
        La suppression est <strong>définitive</strong> : la fiche ne pourra pas
        être restaurée. Seule une ligne dans l’historique en garde la trace,
        avec le motif. Les retours de visiteurs liés sont supprimés avec elle ;
        les photographies et les contributions liées sont conservées, simplement
        détachées.
        {published &&
          " Cette fiche est publiée : elle disparaîtra immédiatement du site public."}
      </p>

      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mt-5 inline-flex min-h-12 items-center justify-center rounded-sm border border-danger px-5 text-sm font-semibold text-danger hover:bg-danger/5 focus-visible:ring-2 focus-visible:ring-danger"
        >
          Supprimer définitivement cette fiche…
        </button>
      ) : (
        <form onSubmit={onSubmit} noValidate className="mt-6 space-y-5">
          {errors.form && <Notice tone="error">{errors.form}</Notice>}
          <Field
            label={`Pour confirmer, saisissez le nom exact de la fiche : « ${name} »`}
            required
            error={errors.confirmation}
          >
            <TextInput
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
              autoComplete="off"
              maxLength={200}
              aria-invalid={!!errors.confirmation}
            />
          </Field>
          <Field
            label="Motif de la suppression"
            required
            hint={`${MOTIF_MIN} à ${MOTIF_MAX} caractères. Il sera inscrit dans l’historique.`}
            error={errors.motif}
          >
            <TextArea
              rows={3}
              value={motif}
              onChange={(e) => setMotif(e.target.value)}
              maxLength={MOTIF_MAX}
              aria-invalid={!!errors.motif}
            />
          </Field>
          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={!ready || pending}
              className="inline-flex min-h-12 items-center justify-center rounded-sm bg-danger px-6 text-sm font-semibold text-white hover:opacity-90 focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-4 disabled:opacity-50"
            >
              {pending ? "Suppression…" : "Supprimer définitivement"}
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setConfirmation("");
                setMotif("");
                setErrors({});
              }}
              disabled={pending}
              className="inline-flex min-h-12 items-center justify-center rounded-sm border border-forest/30 px-5 text-sm font-semibold hover:bg-forest/5 focus-visible:ring-2 focus-visible:ring-clay disabled:opacity-60"
            >
              Annuler
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
