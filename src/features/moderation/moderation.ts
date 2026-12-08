import { z } from "zod";
import {
  CONTRIBUTION_STATUSES,
  canTransition,
  type AuditLogEntry,
  type ContributionStatus,
  type ContributionType,
  type ModerationDetail,
  type ModerationItem,
  type Role,
} from "../../lib/contracts";
import { normalize } from "../../lib/normalize";
import { isRecord, payloadName } from "../contributions/tracking";

z.config(z.locales.fr());

/** Décisions possibles sur une CONTRIBUTION (« TRAITE » concerne les signalements, issue #17). */
export const CONTRIBUTION_DECISIONS = [
  "EN_REVISION",
  "ACCEPTEE",
  "A_CORRIGER",
  "REFUSEE",
] as const;
export type ContributionDecision = (typeof CONTRIBUTION_DECISIONS)[number];

/** Corps de PATCH /api/v1/admin/moderation/{id}. Le commentaire est obligatoire (RG09). */
export const decisionSchema = z.object({
  decision: z.enum(CONTRIBUTION_DECISIONS, { error: "Décision inconnue" }),
  comment: z
    .string({ error: "Obligatoire" })
    .trim()
    .min(1, "Obligatoire")
    .max(2000, "2000 caractères maximum"),
});
export type ParsedDecision = z.output<typeof decisionSchema>;

/** Libellé de l'action enregistré dans l'historique. */
export const DECISION_ACTIONS: Record<ContributionDecision, string> = {
  EN_REVISION: "Prise en examen",
  ACCEPTEE: "Acceptation",
  A_CORRIGER: "Demande de correction",
  REFUSEE: "Refus",
};

/** Le commentaire n'est montré au contributeur (suivi) que pour une demande de correction ou un refus. */
export const isVisibleToContributor = (decision: ContributionDecision) =>
  decision === "A_CORRIGER" || decision === "REFUSEE";

/** Décisions proposées pour un statut donné (même règle que le serveur : MODERATION_TRANSITIONS). */
export const allowedDecisions = (
  status: ContributionStatus,
): ContributionDecision[] =>
  CONTRIBUTION_DECISIONS.filter((d) => canTransition(status, d));

/** Paramètres de la liste : valeurs inconnues ignorées, jamais d'erreur. */
export interface ModerationQuery {
  status?: ContributionStatus;
  q: string;
  page: number;
  limit: number;
}
export function parseListQuery(params: URLSearchParams): ModerationQuery {
  const status = params.get("status") ?? "";
  const page = Number.parseInt(params.get("page") ?? "1", 10);
  const limit = Number.parseInt(params.get("limit") ?? "20", 10);
  return {
    status:
      (CONTRIBUTION_STATUSES as readonly string[]).includes(status) &&
      status !== "BROUILLON"
        ? (status as ContributionStatus)
        : undefined,
    q: (params.get("q") ?? "").trim().slice(0, 100),
    page: Number.isFinite(page) && page > 0 ? Math.min(page, 1000) : 1,
    limit: Number.isFinite(limit) && limit > 0 ? Math.min(limit, 50) : 20,
  };
}

export interface ModerationRow {
  id: string;
  publicId: string;
  type: ContributionType;
  status: ContributionStatus;
  payload: unknown;
  rights: boolean;
  moderatorComment: string | null;
  createdAt: Date;
}

/** L'identifiant public (SC-XXXXXXXX) sert d'identifiant dans l'API et dans l'URL. */
export const toModerationItem = (row: ModerationRow): ModerationItem => ({
  id: row.publicId,
  kind: "CONTRIBUTION",
  type: row.type,
  name: payloadName(row.payload),
  status: row.status,
  submittedAt: row.createdAt.toISOString(),
  rightsDeclared: row.rights,
});

/** Recherche par nom ou identifiant, sans tenir compte des accents ni de la casse. */
export function matchesQuery(row: ModerationRow, q: string): boolean {
  const needle = normalize(q);
  if (!needle) return true;
  return (
    normalize(payloadName(row.payload)).includes(needle) ||
    normalize(row.publicId).includes(needle)
  );
}

const str = (value: unknown) => (typeof value === "string" ? value : "");

function payloadText(payload: unknown) {
  const p = isRecord(payload) ? payload : {};
  const ingredients = Array.isArray(p.ingredients)
    ? p.ingredients
        .filter(isRecord)
        .map((i) =>
          [str(i.quantite), str(i.unite), str(i.nom)].filter(Boolean).join(" "),
        )
        .filter(Boolean)
    : [];
  const steps = Array.isArray(p.etapes)
    ? p.etapes.map(str).filter(Boolean)
    : [];
  const sources = Array.isArray(p.sources)
    ? p.sources
        .filter(isRecord)
        .map((s) => `${str(s.type)} : ${str(s.reference)}`)
    : [];
  return {
    description: isRecord(p.plat) ? str(p.plat.description) : "",
    ingredients: ingredients.join("\n") || undefined,
    preparation: steps.map((s, i) => `${i + 1}. ${s}`).join("\n") || undefined,
    sources: sources.join("\n") || undefined,
  };
}

export interface AuditRow {
  id: string;
  action: string;
  actorName: string;
  actorRole: Role | null;
  targetLabel: string;
  before: string | null;
  after: string | null;
  comment: string | null;
  createdAt: Date;
}

export const toAuditEntry = (row: AuditRow): AuditLogEntry => ({
  id: row.id,
  action: row.action,
  actorName: row.actorName,
  actorRole: row.actorRole ?? "SYSTEME",
  target: row.targetLabel,
  before: row.before ?? "",
  after: row.after ?? "",
  comment: row.comment ?? undefined,
  date: row.createdAt.toISOString(),
});

export const toModerationDetail = (
  row: ModerationRow,
  history: AuditRow[],
): ModerationDetail => ({
  ...toModerationItem(row),
  ...payloadText(row.payload),
  moderatorComment: row.moderatorComment,
  history: history.map(toAuditEntry),
});
