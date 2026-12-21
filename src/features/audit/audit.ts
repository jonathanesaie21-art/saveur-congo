import {
  ROLES,
  STATUS_LABELS,
  type AnyStatus,
  type AuditLogEntry,
  type Role,
} from "../../lib/contracts";
import { RECIPE_DELETE_ACTION } from "../recipes-admin/recipe-delete";
import { DECISION_ACTIONS } from "../moderation/moderation";
import { RECIPE_ACTIONS } from "../recipes-admin/recipe-admin";
import { USER_ACTIONS } from "../users/users";
import { FEEDBACK_ACTIONS } from "../reports/reports";
import { MEDIA_ACTIONS } from "../media/media";
import { SETTINGS_ACTIONS } from "../settings/settings";
/**
 * Historique et journal d'audit (M11, CV10).
 * Visibilité : Administrateur = tout ; Modérateur et Rédacteur = leurs propres actions.
 * La règle est appliquée par le serveur (auditScope), jamais par l'interface.
 */

/** Actions que l'on peut filtrer (liste fermée : une valeur inconnue est ignorée). */
export const AUDIT_ACTIONS: readonly string[] = [
  ...Object.values(RECIPE_ACTIONS),
  RECIPE_DELETE_ACTION,
  "Création de catégorie",
  "Modification de catégorie",
  "Suppression de catégorie",
  ...Object.values(DECISION_ACTIONS),
  ...Object.values(MEDIA_ACTIONS),
  ...Object.values(USER_ACTIONS),
  ...Object.values(FEEDBACK_ACTIONS),
  ...Object.values(SETTINGS_ACTIONS),
  "Réponse à une correction",
];

export type AuditScope = { all: true } | { all: false; actorId: string };

export const auditScope = (
  user: { id: string },
  canReadAll: boolean,
): AuditScope =>
  canReadAll ? { all: true } : { all: false, actorId: user.id };

export interface AuditQuery {
  action?: string;
  /** Identifiant du responsable (utile seulement à l'Administrateur). */
  actorId?: string;
  from?: string; // AAAA-MM-JJ
  to?: string; // AAAA-MM-JJ
  page: number;
  limit: number;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const validDay = (value: string): string | undefined =>
  DAY.test(value) &&
  !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
  new Date(`${value}T00:00:00Z`).toISOString().startsWith(value)
    ? value
    : undefined;

/** Paramètres de la liste : valeurs inconnues ignorées, jamais d'erreur. */
export function parseAuditQuery(params: URLSearchParams): AuditQuery {
  const action = params.get("action") ?? "";
  const page = Number.parseInt(params.get("page") ?? "1", 10);
  const limit = Number.parseInt(params.get("limit") ?? "20", 10);
  let from = validDay(params.get("from") ?? "");
  let to = validDay(params.get("to") ?? "");
  if (from && to && from > to) [from, to] = [to, from];
  const actorId = (params.get("actor") ?? "").trim().slice(0, 40);
  return {
    action: AUDIT_ACTIONS.includes(action) ? action : undefined,
    actorId: actorId || undefined,
    from,
    to,
    page: Number.isFinite(page) && page > 0 ? Math.min(page, 1000) : 1,
    limit: Number.isFinite(limit) && limit > 0 ? Math.min(limit, 50) : 20,
  };
}

/** Fuseau de référence de l'équipe : les jours « du … au … » sont des jours de Brazzaville (UTC+1). */
const dayStart = (day: string) => new Date(`${day}T00:00:00+01:00`);
const nextDayStart = (day: string) =>
  new Date(dayStart(day).getTime() + 24 * 60 * 60 * 1000);

/** Critère de recherche Prisma. Le périmètre de l'utilisateur l'emporte TOUJOURS sur le filtre « responsable ». */
export function buildWhere(query: AuditQuery, scope: AuditScope) {
  const where: {
    actorId?: string;
    action?: string;
    createdAt?: { gte?: Date; lt?: Date };
  } = {};
  if (!scope.all) where.actorId = scope.actorId;
  else if (query.actorId) where.actorId = query.actorId;
  if (query.action) where.action = query.action;
  if (query.from || query.to) {
    where.createdAt = {};
    if (query.from) where.createdAt.gte = dayStart(query.from);
    if (query.to) where.createdAt.lt = nextDayStart(query.to);
  }
  return where;
}

export interface AuditRow {
  id: string;
  actorName: string;
  actorRole: Role | null;
  action: string;
  targetLabel: string;
  before: string | null;
  after: string | null;
  comment: string | null;
  createdAt: Date;
}

/** Les statuts enregistrés (SOUMISE…) sont affichés en français ; le reste (noms de catégorie) tel quel. */
export const displayValue = (value: string | null): string =>
  value ? (STATUS_LABELS[value as AnyStatus] ?? value) : "";

export const toAuditEntry = (row: AuditRow): AuditLogEntry => ({
  id: row.id,
  action: row.action,
  actorName: row.actorName,
  actorRole:
    row.actorRole && ROLES.includes(row.actorRole) ? row.actorRole : "SYSTEME",
  target: row.targetLabel,
  before: displayValue(row.before),
  after: displayValue(row.after),
  ...(row.comment ? { comment: row.comment } : {}),
  date: row.createdAt.toISOString(),
});
