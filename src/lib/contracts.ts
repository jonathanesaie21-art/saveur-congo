/**
 * Contrat partagé frontend / backend — SaveurCongo (cadrage V2).
 * Ce fichier est la source unique des enums, statuts, DTO et codes d'erreur.
 * Le backend (Route Handlers + Prisma) et le frontend importent les mêmes types.
 */

/* ------------------------------------------------------------------ */
/* Rôles                                                               */
/* ------------------------------------------------------------------ */
export const ROLES = ["ADMINISTRATEUR", "MODERATEUR", "REDACTEUR"] as const;
export type Role = (typeof ROLES)[number];
export const ROLE_LABELS: Record<Role, string> = {
  ADMINISTRATEUR: "Administrateur",
  MODERATEUR: "Modérateur",
  REDACTEUR: "Rédacteur",
};

/* ------------------------------------------------------------------ */
/* Contributions                                                       */
/* ------------------------------------------------------------------ */
export const CONTRIBUTION_TYPES = [
  "RECETTE",
  "VARIANTE",
  "APPELLATION",
  "PHOTO",
  "TEMOIGNAGE",
] as const;
export type ContributionType = (typeof CONTRIBUTION_TYPES)[number];
export const CONTRIBUTION_TYPE_LABELS: Record<ContributionType, string> = {
  RECETTE: "Proposer un plat",
  VARIANTE: "Proposer une variante",
  APPELLATION: "Ajouter une appellation",
  PHOTO: "Partager une photographie",
  TEMOIGNAGE: "Raconter un témoignage culinaire",
};

/** Workflow d'une contribution (cadrage §9). */
export const CONTRIBUTION_STATUSES = [
  "BROUILLON",
  "SOUMISE",
  "EN_REVISION",
  "A_CORRIGER",
  "ACCEPTEE",
  "REFUSEE",
  "PUBLIEE",
] as const;
export type ContributionStatus = (typeof CONTRIBUTION_STATUSES)[number];

/** Cycle distinct pour les corrections et signalements. */
export const REPORT_STATUSES = ["SIGNALEMENT_EN_ATTENTE", "TRAITE"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

/** Statut d'une fiche culinaire côté éditorial. */
export const RECIPE_STATUSES = ["BROUILLON", "A_VALIDER", "PUBLIEE"] as const;
export type RecipeStatus = (typeof RECIPE_STATUSES)[number];

/** État de vérification documentaire (cadrage §15). */
export const VERIFICATION_STATES = [
  "A_VERIFIER",
  "EN_VERIFICATION",
  "VERIFIE",
] as const;
export type VerificationState = (typeof VERIFICATION_STATES)[number];

export type AnyStatus =
  | ContributionStatus
  | ReportStatus
  | RecipeStatus
  | VerificationState;

export const STATUS_LABELS: Record<AnyStatus, string> = {
  BROUILLON: "Brouillon",
  SOUMISE: "Contribution reçue",
  EN_REVISION: "En cours d’examen",
  A_CORRIGER: "Correction demandée",
  ACCEPTEE: "Acceptée",
  REFUSEE: "Refusée",
  PUBLIEE: "Publiée",
  SIGNALEMENT_EN_ATTENTE: "En attente",
  TRAITE: "Traité",
  A_VALIDER: "À valider",
  A_VERIFIER: "À vérifier",
  EN_VERIFICATION: "En vérification",
  VERIFIE: "Vérifié",
};

/**
 * Transitions autorisées par la modération. Toute autre transition => 409.
 * Le contributeur fait repasser A_CORRIGER -> SOUMISE en renvoyant une version corrigée.
 */
export const MODERATION_TRANSITIONS: Record<
  ContributionStatus,
  readonly ContributionStatus[]
> = {
  BROUILLON: [],
  SOUMISE: ["EN_REVISION", "ACCEPTEE", "A_CORRIGER", "REFUSEE"],
  EN_REVISION: ["ACCEPTEE", "A_CORRIGER", "REFUSEE"],
  A_CORRIGER: ["SOUMISE"],
  ACCEPTEE: ["PUBLIEE"],
  REFUSEE: [],
  PUBLIEE: [],
};
export const canTransition = (
  from: ContributionStatus,
  to: ContributionStatus,
): boolean => MODERATION_TRANSITIONS[from].includes(to);

/** Décisions possibles via PATCH /admin/moderation/{id}. */
export type ModerationDecisionValue =
  | "EN_REVISION"
  | "ACCEPTEE"
  | "A_CORRIGER"
  | "REFUSEE"
  | "TRAITE";

/* ------------------------------------------------------------------ */
/* Médias (cadrage M06 — limites à confirmer, section 18)               */
/* ------------------------------------------------------------------ */
export const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 Mo

/* ------------------------------------------------------------------ */
/* Enveloppes API                                                      */
/* ------------------------------------------------------------------ */
export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
export interface Paginated<T> {
  data: T[];
  meta: PageMeta;
}

export const ERROR_CODES = [
  "VALIDATION_ERROR", // 400
  "UNAUTHENTICATED", // 401
  "FORBIDDEN", // 403
  "NOT_FOUND", // 404
  "STATUS_CONFLICT", // 409
  "PAYLOAD_TOO_LARGE", // 413
  "UNSUPPORTED_MEDIA_TYPE", // 415
  "BUSINESS_RULE", // 422
  "RATE_LIMITED", // 429
  "INTERNAL_ERROR", // 500
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

export interface ApiError {
  error: {
    code: ErrorCode;
    message: string;
    /** Erreurs par champ pour les 400/422, ex. { "plat.nom": "Obligatoire" }. */
    fields?: Record<string, string>;
  };
}

/* ------------------------------------------------------------------ */
/* Référentiels                                                        */
/* ------------------------------------------------------------------ */
export interface Category {
  id: string;
  slug: string;
  name: string;
  description?: string;
}
export interface Territory {
  id: string;
  type: "DEPARTEMENT" | "LOCALITE";
  name: string;
  parentId: string | null;
}

/* ------------------------------------------------------------------ */
/* Lecture publique                                                    */
/* ------------------------------------------------------------------ */
export interface RecipeSummary {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: Pick<Category, "id" | "slug" | "name">;
  imageUrl: string | null;
}
export interface Source {
  id: string;
  type: "ECRITE" | "TEMOIGNAGE" | "TERRAIN";
  title: string;
  reference?: string;
}
export interface RecipeVariant {
  id: string;
  name: string;
  context?: string;
  servings?: number;
  steps: string[];
  ingredients: { name: string; quantity?: string; unit?: string }[];
  sourceIds: string[];
}
export interface LocalName {
  label: string;
  language?: string;
  locality?: string;
  sourceId?: string;
}
export interface RecipeDetail extends RecipeSummary {
  verification: VerificationState;
  /** Préparation de la fiche (étapes), distincte des étapes propres à chaque variante. */
  steps: string[];
  ingredients: { name: string; quantity?: string; unit?: string }[];
  variants: RecipeVariant[];
  localNames: LocalName[];
  history?: string;
  territories: { territory: Territory; precision?: string; sourceId: string }[];
  testimonials: {
    id: string;
    content: string;
    authorCode?: string;
    date?: string;
  }[];
  sources: Source[];
  media: { id: string; url: string; caption?: string }[];
  publishedAt: string; // ISO 8601
}
export interface RecipeListQuery {
  query?: string;
  ingredient?: string; // Must (décision 04/12/2026, ex-S01)
  category?: string; // slug
  department?: string; // Must (ex-S02), identifiant de territoire
  locality?: string; // Must (ex-S02), identifiant de territoire
  page?: number;
  limit?: number;
}

/* ------------------------------------------------------------------ */
/* Contribution anonyme                                                */
/* ------------------------------------------------------------------ */
export interface ContributionCreate {
  type: ContributionType;
  /** Fiche existante concernée (variante, appellation, photo, témoignage). */
  recipeId?: string;
  plat: { nom: string; description: string; categorieId?: string };
  ingredients?: { nom: string; quantite?: string; unite?: string }[];
  etapes?: string[];
  territoires?: string[];
  sources?: { type: Source["type"]; reference: string }[];
  mediaIds?: string[];
  contact?: { email?: string };
  declarationDroits: boolean;
}
export interface ContributionCreated {
  submissionId: string;
  /** Affiché UNE seule fois. Le serveur ne conserve que son empreinte. */
  trackingSecret: string;
  status: "SOUMISE";
  message: string;
}
export interface ContributionTrackView {
  submissionId: string;
  type: ContributionType;
  name: string;
  status: ContributionStatus;
  /** Commentaire de la modération, visible par le contributeur. */
  moderatorComment: string | null;
  updatedAt: string;
}
export interface ContributionRevision {
  plat?: Partial<ContributionCreate["plat"]>;
  message: string;
}

/* ------------------------------------------------------------------ */
/* Corrections & signalements (publics)                                */
/* ------------------------------------------------------------------ */
export const REPORT_REASONS = [
  "INEXACTE",
  "SOURCE_MANQUANTE",
  "DROITS_IMAGE",
  "AUTRE",
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  INEXACTE: "Information inexacte",
  SOURCE_MANQUANTE: "Source manquante",
  DROITS_IMAGE: "Droits d’image",
  AUTRE: "Autre problème",
};
export interface CorrectionCreate {
  message: string;
  source?: string;
  contact?: { email?: string };
}
export interface ReportCreate extends CorrectionCreate {
  reason: ReportReason;
}

/* ------------------------------------------------------------------ */
/* Administration                                                      */
/* ------------------------------------------------------------------ */
export interface ModerationItem {
  id: string;
  kind: "CONTRIBUTION" | "CORRECTION" | "SIGNALEMENT";
  type: ContributionType | null;
  name: string;
  status: ContributionStatus | ReportStatus;
  submittedAt: string;
  rightsDeclared: boolean;
}
export interface ModerationDetail extends ModerationItem {
  description: string;
  ingredients?: string;
  preparation?: string;
  sources?: string;
  mediaUrl?: string;
  reason?: ReportReason;
  moderatorComment: string | null;
  history: AuditLogEntry[];
}
export interface ModerationDecision {
  decision: ModerationDecisionValue;
  /** Obligatoire (RG09 : motif conservé). */
  comment: string;
}
export interface AuditLogEntry {
  id: string;
  action: string;
  actorName: string;
  actorRole: Role | "SYSTEME";
  target: string;
  before: string;
  after: string;
  comment?: string;
  date: string; // ISO 8601
}
export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  enabled: boolean;
}
