import { z } from "zod";
import {
  REPORT_REASONS,
  REPORT_STATUSES,
  type AuditLogEntry,
  type ReportReason,
  type ReportStatus,
  type Role,
} from "../../lib/contracts";

z.config(z.locales.fr());

export const FEEDBACK_KINDS = ["CORRECTION", "SIGNALEMENT"] as const;
export type FeedbackKindValue = (typeof FEEDBACK_KINDS)[number];

export const FEEDBACK_KIND_LABELS: Record<FeedbackKindValue, string> = {
  CORRECTION: "Correction",
  SIGNALEMENT: "Signalement",
};

/** Libellés de l'historique (AuditLog) : à garder en phase avec AUDIT_ACTIONS. */
export const FEEDBACK_ACTIONS: Record<FeedbackKindValue, string> = {
  CORRECTION: "Traitement d'une correction",
  SIGNALEMENT: "Traitement d'un signalement",
};

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `${max} caractères maximum`)
    .optional()
    .transform((v) => (v ? v : undefined));

/** Corps de POST /api/v1/recipes/{slug}/corrections (public). */
export const correctionSchema = z.object({
  message: z
    .string({ error: "Obligatoire" })
    .trim()
    .min(10, "10 caractères minimum")
    .max(2000, "2000 caractères maximum"),
  source: optionalText(500),
  contact: z
    .object({
      email: optionalText(200).refine(
        (v) => v === undefined || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v),
        "Adresse e-mail invalide",
      ),
    })
    .optional(),
});
export type ParsedCorrection = z.output<typeof correctionSchema>;

/** Corps de POST /api/v1/recipes/{slug}/reports (public) : en plus, le motif. */
export const reportSchema = correctionSchema.extend({
  reason: z.enum(REPORT_REASONS, { error: "Motif inconnu" }),
});

/** Corps de PATCH /api/v1/admin/reports/{id} : le commentaire est obligatoire (RG09). */
export const treatSchema = z.object({
  comment: z
    .string({ error: "Obligatoire" })
    .trim()
    .min(1, "Obligatoire")
    .max(2000, "2000 caractères maximum"),
});
export type ParsedTreat = z.output<typeof treatSchema>;

/** Identifiant ou slug d'une fiche dans l'URL publique. */
export const RECIPE_REF_PATTERN = /^[A-Za-z0-9_-]{1,100}$/;

export interface ReportsQuery {
  kind?: FeedbackKindValue;
  status?: ReportStatus;
  page: number;
  limit: number;
}

/** Paramètres de la liste : valeurs inconnues ignorées, jamais d'erreur. */
export function parseReportsQuery(params: URLSearchParams): ReportsQuery {
  const kind = params.get("kind") ?? "";
  const status = params.get("status") ?? "";
  const page = Number.parseInt(params.get("page") ?? "1", 10);
  const limit = Number.parseInt(params.get("limit") ?? "20", 10);
  return {
    kind: (FEEDBACK_KINDS as readonly string[]).includes(kind)
      ? (kind as FeedbackKindValue)
      : undefined,
    status: (REPORT_STATUSES as readonly string[]).includes(status)
      ? (status as ReportStatus)
      : undefined,
    page: Number.isFinite(page) && page > 0 ? Math.min(page, 1000) : 1,
    limit: Number.isFinite(limit) && limit > 0 ? Math.min(limit, 50) : 20,
  };
}

export interface FeedbackRow {
  id: string;
  publicId: string;
  kind: FeedbackKindValue;
  status: ReportStatus;
  content: string;
  reason: ReportReason | null;
  reference: string | null;
  email: string | null;
  createdAt: Date;
  recipe: { name: string; slug: string };
}

export interface ReportItem {
  id: string;
  kind: FeedbackKindValue;
  status: ReportStatus;
  recipeName: string;
  recipeSlug: string;
  reason: ReportReason | null;
  excerpt: string;
  submittedAt: string;
}

export interface ReportDetail extends ReportItem {
  content: string;
  reference: string | null;
  email: string | null;
  history: AuditLogEntry[];
}

const excerpt = (text: string, max = 90) => {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
};

export const toReportItem = (row: FeedbackRow): ReportItem => ({
  id: row.publicId,
  kind: row.kind,
  status: row.status,
  recipeName: row.recipe.name,
  recipeSlug: row.recipe.slug,
  reason: row.reason,
  excerpt: excerpt(row.content),
  submittedAt: row.createdAt.toISOString(),
});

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

export const toReportDetail = (
  row: FeedbackRow,
  history: AuditRow[],
): ReportDetail => ({
  ...toReportItem(row),
  content: row.content,
  reference: row.reference,
  email: row.email,
  history: history.map((h) => ({
    id: h.id,
    action: h.action,
    actorName: h.actorName,
    actorRole: h.actorRole ?? "SYSTEME",
    target: h.targetLabel,
    before: h.before ?? "",
    after: h.after ?? "",
    comment: h.comment ?? undefined,
    date: h.createdAt.toISOString(),
  })),
});

/** Un signalement ou une correction ne se traite qu'une fois : EN_ATTENTE → TRAITE. */
export const canTreat = (status: ReportStatus) =>
  status === "SIGNALEMENT_EN_ATTENTE";

/** Accusé de réception public (même forme réelle ou factice). */
export const RECEIPT_MESSAGE =
  "Merci, votre retour sera examiné. La fiche ne change pas automatiquement.";