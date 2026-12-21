import type { SiteNavItem } from "./SiteLayout";

/** Navigation du site public. Aucun lien vers l'administration (issue #15). */
export const PUBLIC_NAV: SiteNavItem[] = [
  { label: "Accueil", href: "/" },
  { label: "Découvrir les plats", href: "/plats" },
  { label: "Contribuer", href: "/contribuer" },
  { label: "Suivre ma contribution", href: "/suivi" },
  { label: "À propos", href: "/a-propos" },
];

export const FOOTER_EXPLORE: SiteNavItem[] = [
  { label: "Découvrir les plats", href: "/plats" },
  { label: "À propos", href: "/a-propos" },
];

export const FOOTER_PARTICIPATE: SiteNavItem[] = [
  { label: "Contribuer", href: "/contribuer" },
  { label: "Suivre ma contribution", href: "/suivi" },
];

/** Page active : l'accueil seulement sur « / », les autres aussi sur leurs sous-pages (/plats/madesu). */
export const isActive = (pathname: string, href: string): boolean =>
  href === "/"
    ? pathname === "/"
    : pathname === href || pathname.startsWith(`${href}/`);
