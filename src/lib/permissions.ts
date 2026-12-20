import type { Role } from "./contracts";

/**
 * Matrice d'accès (cadrage §13). Même logique côté frontend (affichage)
 * ET côté backend (autorisation réelle : le serveur est la seule source de vérité).
 */
export const SECTIONS = [
  "dashboard",
  "contributions",
  "recipes",
  "reports",
  "history",
  "users",
  "settings",
] as const;
export type Section = (typeof SECTIONS)[number];

export const SECTION_LABELS: Record<Section, string> = {
  dashboard: "Tableau de bord",
  contributions: "Contributions",
  recipes: "Fiches culinaires",
  reports: "Corrections et signalements",
  history: "Historique",
  users: "Utilisateurs et rôles",
  settings: "Paramètres",
};

const SECTION_ACCESS: Record<Role, readonly Section[]> = {
  ADMINISTRATEUR: SECTIONS,
  MODERATEUR: ["contributions", "reports", "history", "settings"],
  REDACTEUR: ["recipes", "history", "settings"],
};

export const canAccessSection = (role: Role, section: string): boolean =>
  (SECTION_ACCESS[role] as readonly string[] | undefined)?.includes(section) ??
  false;

export const workspaceFor = (role: Role): Section =>
  role === "ADMINISTRATEUR"
    ? "dashboard"
    : role === "MODERATEUR"
      ? "contributions"
      : "recipes";

/** Décision du proxy pour une URL /admin/<section> (fonction pure, donc testable). */
export type AdminRouteDecision =
  | { type: "login" }
  | { type: "redirect"; to: string }
  | { type: "forbidden" }
  | { type: "allow" };

/** Segment de la page de connexion : /admin/login. */
export const ADMIN_LOGIN_SECTION = "login";

export const decideAdminRoute = (
  role: Role | undefined,
  section: string | undefined,
): AdminRouteDecision => {
  const known = !!role && Object.hasOwn(SECTION_ACCESS, role);

  // /admin/login est la seule page ouverte aux non connectés ;
  // un utilisateur déjà connecté est renvoyé vers son espace de travail.
  if (section === ADMIN_LOGIN_SECTION)
    return known
      ? { type: "redirect", to: `/admin/${workspaceFor(role)}` }
      : { type: "allow" };

  if (!known) return { type: "login" };
  if (!section) return { type: "redirect", to: `/admin/${workspaceFor(role)}` };
  return canAccessSection(role, section)
    ? { type: "allow" }
    : { type: "forbidden" };
};

/** Actions métier. Délégations (« selon délégation ») = false par défaut, à décider par le responsable du projet. */
export type Action =
  | "draft.write"
  | "contribution.review"
  | "moderation.decide"
  | "recipe.publish"
  | "recipe.delete"
  | "category.manage"
  | "users.manage"
  | "audit.read_all"
  | "audit.read_own";

const ACTIONS: Record<Role, readonly Action[]> = {
  ADMINISTRATEUR: [
    "draft.write",
    "contribution.review",
    "moderation.decide",
    "recipe.publish",
    "recipe.delete",
    "category.manage",
    "users.manage",
    "audit.read_all",
    "audit.read_own",
  ],
  MODERATEUR: ["contribution.review", "moderation.decide", "audit.read_own"],
  REDACTEUR: ["draft.write", "audit.read_own"],
};

export const can = (role: Role | undefined, action: Action): boolean =>
  !!role && ACTIONS[role].includes(action);
