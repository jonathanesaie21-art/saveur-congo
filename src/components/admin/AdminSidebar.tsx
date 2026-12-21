import type { ElementType } from "react";
import { cn } from "../../lib/cn";
import type { Role } from "../../lib/contracts";
import {
  SECTIONS,
  SECTION_LABELS,
  canAccessSection,
  type Section,
} from "../../lib/permissions";
import { Icon, type IconName } from "../ui/Icon";
import { AdminBrand } from "./AdminBrand";

const SECTION_ICONS: Record<Section, IconName> = {
  dashboard: "grid",
  contributions: "inbox",
  recipes: "book",
  reports: "flag",
  history: "clock",
  users: "users",
  settings: "settings",
};

export interface AdminNavItem {
  slug: Section;
  label: string;
  icon: IconName;
  badge?: number;
}

/** Entrées de menu autorisées pour un rôle. Même règle que le garde-fou serveur (permissions.ts). */
export const adminNavFor = (
  role: Role,
  badges: Partial<Record<Section, number>> = {},
): AdminNavItem[] =>
  SECTIONS.filter((s) => canAccessSection(role, s)).map((s) => ({
    slug: s,
    label: SECTION_LABELS[s],
    icon: SECTION_ICONS[s],
    badge: badges[s],
  }));

/** Menu latéral de l'administration. */
export function AdminSidebar({
  items,
  current,
  hrefFor,
  linkComponent,
  siteHref = "/",
  logoutAction,
  onNavigate,
  open = false,
}: {
  items: AdminNavItem[];
  current: string;
  hrefFor: (slug: Section) => string;
  linkComponent?: ElementType;
  siteHref?: string;
  /** Server Action de déconnexion : efface la session puis revient au site public. */
  logoutAction: () => void | Promise<void>;
  /** Appelé au clic sur un lien (ferme le menu mobile). */
  onNavigate?: () => void;
  /** Visible sur mobile (menu ouvert). Toujours visible à partir de lg. */
  open?: boolean;
}) {
  const Link = linkComponent ?? "a";
  return (
    <aside
      className={cn(
        open ? "block" : "hidden",
        "fixed inset-y-0 left-0 z-40 w-[270px] overflow-y-auto border-r border-forest/10 bg-forest px-5 py-7 text-cream lg:block",
      )}
    >
      <div className="px-2">
        <AdminBrand />
      </div>
      <p className="mb-5 mt-9 px-2 text-xs uppercase tracking-[.18em] text-[#e0e6d9]">
        Administration
      </p>
      <nav aria-label="Navigation administrative" className="space-y-2">
        {items.map((item) => (
          <Link
            key={item.slug}
            href={hrefFor(item.slug)}
            onClick={onNavigate}
            aria-current={current === item.slug ? "page" : undefined}
            className={cn(
              "flex min-h-12 w-full items-center gap-3 rounded-md px-4 py-3 text-left text-sm transition focus-visible:ring-2 focus-visible:ring-gold",
              current === item.slug
                ? "bg-cream font-semibold text-forest"
                : "text-[#e0e6d9] hover:bg-forest-soft",
            )}
          >
            <Icon name={item.icon} />
            <span className="min-w-0 flex-1">{item.label}</span>
            {!!item.badge && (
              <span
                className={cn(
                  "rounded px-2 py-0.5 text-xs",
                  current === item.slug ? "bg-[#e0e6d9]" : "bg-forest-soft",
                )}
              >
                {item.badge}
              </span>
            )}
          </Link>
        ))}
      </nav>
      <div className="mt-10 border-t border-[#e0e6d9]/25 pt-5">
        <Link
          href={siteHref}
          className="flex min-h-12 items-center gap-3 px-4 text-sm"
        >
          ← Voir le site
        </Link>
        <form action={logoutAction}>
          <button
            type="submit"
            className="flex min-h-12 w-full items-center gap-3 px-4 text-left text-sm hover:underline focus-visible:ring-2 focus-visible:ring-gold"
          >
            ↪ Déconnexion
          </button>
        </form>
      </div>
    </aside>
  );
}
