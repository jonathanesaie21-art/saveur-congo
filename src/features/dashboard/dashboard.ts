import type { IconName } from "../../components/ui/Icon";
import { SECTIONS, SECTION_LABELS, canAccessSection } from "../../lib/permissions";
import type { Role } from "../../lib/contracts";

/** Chiffres du tableau de bord (comptés par le serveur, jamais par l'interface). */
export interface DashboardCounts {
  contributionsTotal: number; // hors brouillons
  contributionsPending: number; // reçues + en cours d'examen
  contributionsToCorrect: number; // correction demandée au contributeur
  recipesPublished: number;
  recipesDraft: number;
  recipesToValidate: number;
  reportsPending: number; // corrections et signalements en attente
}

export const EMPTY_COUNTS: DashboardCounts = {
  contributionsTotal: 0,
  contributionsPending: 0,
  contributionsToCorrect: 0,
  recipesPublished: 0,
  recipesDraft: 0,
  recipesToValidate: 0,
  reportsPending: 0,
};

export interface StatTile {
  label: string;
  value: number;
  icon: IconName;
  href: string;
}

/** Tuiles de chiffres clés : seulement celles que le rôle a le droit de consulter. */
export function buildTiles(role: Role, c: DashboardCounts): StatTile[] {
  const tiles: StatTile[] = [];
  if (canAccessSection(role, "contributions")) {
    tiles.push(
      { label: "Contributions reçues", value: c.contributionsTotal, icon: "inbox", href: "/admin/contributions" },
      { label: "Contributions en attente", value: c.contributionsPending, icon: "clock", href: "/admin/contributions?status=SOUMISE" },
      { label: "Corrections demandées", value: c.contributionsToCorrect, icon: "flag", href: "/admin/contributions?status=A_CORRIGER" },
    );
  }
  if (canAccessSection(role, "recipes")) {
    if (role === "REDACTEUR")
      tiles.push(
        { label: "Brouillons en cours", value: c.recipesDraft, icon: "inbox", href: "/admin/recipes?status=BROUILLON" },
        { label: "Fiches à valider", value: c.recipesToValidate, icon: "clock", href: "/admin/recipes?status=A_VALIDER" },
      );
    tiles.push({ label: "Fiches publiées", value: c.recipesPublished, icon: "book", href: "/admin/recipes?status=PUBLIEE" });
  }
  // L'Administrateur voit les retours dans « Actions à effectuer » ; le Modérateur n'a pas d'accès aux fiches.
  if (canAccessSection(role, "reports") && !canAccessSection(role, "recipes"))
    tiles.push({ label: "Retours à traiter", value: c.reportsPending, icon: "flag", href: "/admin/reports?status=SIGNALEMENT_EN_ATTENTE" });
  return tiles;
}

export interface TodoItem {
  title: string;
  hint: string;
  href: string;
  count: number;
}

/** « Actions à effectuer » : une ligne par file d'attente accessible au rôle. */
export function buildTodos(role: Role, c: DashboardCounts): TodoItem[] {
  const todos: TodoItem[] = [];
  if (canAccessSection(role, "contributions"))
    todos.push({
      count: c.contributionsPending,
      title: `${c.contributionsPending} contribution(s) à examiner`,
      hint: "Vérifier les sources et les droits",
      href: "/admin/contributions?status=SOUMISE",
    });
  if (canAccessSection(role, "reports"))
    todos.push({
      count: c.reportsPending,
      title: `${c.reportsPending} retour(s) à traiter`,
      hint: "Corrections et signalements des visiteurs",
      href: "/admin/reports?status=SIGNALEMENT_EN_ATTENTE",
    });
  if (canAccessSection(role, "recipes")) {
    if (role === "ADMINISTRATEUR")
      todos.push({
        count: c.recipesToValidate,
        title: `${c.recipesToValidate} fiche(s) à valider`,
        hint: "Poursuivre le circuit éditorial",
        href: "/admin/recipes?status=A_VALIDER",
      });
    else
      todos.push({
        count: c.recipesDraft,
        title: `${c.recipesDraft} brouillon(s) à terminer`,
        hint: "Compléter les sources puis transmettre pour validation",
        href: "/admin/recipes?status=BROUILLON",
      });
  }
  return todos;
}

export interface QuickLink {
  label: string;
  href: string;
  icon: IconName;
}

const QUICK_ICONS: Partial<Record<(typeof SECTIONS)[number], IconName>> = {
  contributions: "inbox",
  recipes: "book",
  reports: "flag",
  history: "clock",
};

/** Raccourcis du bas de page : rubriques accessibles, sans le tableau de bord ni les utilisateurs. */
export function buildQuickLinks(role: Role): QuickLink[] {
  return SECTIONS.filter((s) => QUICK_ICONS[s] && canAccessSection(role, s)).map((s) => ({
    label: SECTION_LABELS[s],
    href: `/admin/${s}`,
    icon: QUICK_ICONS[s] as IconName,
  }));
}