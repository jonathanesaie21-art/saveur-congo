import { z } from "zod";
import { canTransition, type ContributionStatus } from "../../lib/contracts";
import { isRecord } from "./tracking";

z.config(z.locales.fr());

/** Statut qui autorise une réponse du contributeur. */
export const REVISABLE_STATUS: ContributionStatus = "A_CORRIGER";
/**
 * Statut après la réponse. Le contrat (MODERATION_TRANSITIONS) prévoit A_CORRIGER -> SOUMISE :
 * la nouvelle version attend une prise en charge. Pour la passer directement « En cours d'examen »,
 * mettre "EN_REVISION" ici ET dans MODERATION_TRANSITIONS.A_CORRIGER (src/lib/contracts.ts).
 */
export const RESUBMITTED_STATUS: ContributionStatus = "SOUMISE";
export const MAX_REVISIONS = 20;

export const canResubmit = (status: ContributionStatus): boolean =>
  status === REVISABLE_STATUS &&
  canTransition(REVISABLE_STATUS, RESUBMITTED_STATUS);

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `${max} caractères maximum`)
    .transform((v) => v || undefined)
    .optional();

/** Corps de POST /api/v1/contributions/track/revision (contrat ContributionRevision). */
export const revisionSchema = z.object({
  message: z
    .string({ error: "Obligatoire" })
    .trim()
    .min(1, "Obligatoire")
    .max(2000, "2000 caractères maximum"),
  plat: z
    .object({ nom: optionalText(120), description: optionalText(5000) })
    .optional(),
});
export type ParsedRevision = z.output<typeof revisionSchema>;

export function revisionCount(payload: unknown): number {
  return isRecord(payload) && Array.isArray(payload.revisions)
    ? payload.revisions.length
    : 0;
}

/**
 * Nouvelle version du contenu : les champs modifiés remplacent les anciens, et chaque réponse est
 * conservée dans `revisions` avec les anciennes valeurs, pour que la modération voie ce qui a changé.
 */
export function applyRevision(
  payload: unknown,
  revision: ParsedRevision,
  at: Date,
) {
  const base = isRecord(payload) ? payload : {};
  const plat = isRecord(base.plat) ? base.plat : {};
  const previous = Array.isArray(base.revisions) ? base.revisions : [];

  const nextPlat = { ...plat };
  const before: { nom?: unknown; description?: unknown } = {};
  if (revision.plat?.nom && revision.plat.nom !== plat.nom) {
    before.nom = plat.nom;
    nextPlat.nom = revision.plat.nom;
  }
  if (
    revision.plat?.description &&
    revision.plat.description !== plat.description
  ) {
    before.description = plat.description;
    nextPlat.description = revision.plat.description;
  }

  const entry: { at: string; message: string; previous?: typeof before } = {
    at: at.toISOString(),
    message: revision.message,
  };
  if (Object.keys(before).length) entry.previous = before;

  return { ...base, plat: nextPlat, revisions: [...previous, entry] };
}
