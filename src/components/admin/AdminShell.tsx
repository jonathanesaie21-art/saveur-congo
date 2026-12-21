"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { SECTION_LABELS } from "../../lib/permissions";
import { Icon } from "../ui/Icon";
import { AdminSidebar, type AdminNavItem } from "./AdminSidebar";

/** Cadre de l'administration : menu filtré par rôle, fil d'Ariane, notifications, profil. */
export function AdminShell({
  items,
  userName,
  roleLabel,
  notificationCount,
  notificationHref,
  logoutAction,
  children,
}: {
  items: AdminNavItem[];
  userName: string;
  roleLabel: string;
  notificationCount?: number;
  notificationHref?: string;
  logoutAction: () => void | Promise<void>;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const current = pathname.split("/")[2] ?? "";
  const label = (SECTION_LABELS as Record<string, string>)[current];
  const initial = userName.trim().charAt(0).toUpperCase() || "?";

  return (
    <div className="min-h-screen bg-cream text-ink">
      <a
        href="#contenu"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3"
      >
        Aller au contenu
      </a>
      <AdminSidebar
        items={items}
        current={current}
        hrefFor={(slug) => `/admin/${slug}`}
        linkComponent={Link}
        logoutAction={logoutAction}
        onNavigate={() => setOpen(false)}
        open={open}
      />
      {open && (
        <button
          type="button"
          aria-label="Fermer le menu"
          className="fixed inset-0 z-30 bg-ink/40 lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}
      <div className="lg:pl-[270px]">
        <header className="flex min-h-20 items-center justify-between gap-4 border-b border-forest/15 bg-paper px-4 lg:px-10">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              className="flex h-12 w-12 items-center justify-center rounded-sm border border-forest/30 lg:hidden"
              aria-label={
                open ? "Fermer la navigation" : "Ouvrir la navigation"
              }
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
            >
              <Icon name={open ? "close" : "menu"} />
            </button>
            <nav
              aria-label="Fil d'Ariane"
              className="min-w-0 truncate text-sm text-muted"
            >
              <span>Espace éditorial</span>
              {label && (
                <>
                  <span aria-hidden="true"> / </span>
                  <span className="font-medium text-ink" aria-current="page">
                    {label}
                  </span>
                </>
              )}
            </nav>
          </div>
          <div className="flex items-center gap-4">
            {notificationHref && (
              <Link
                href={notificationHref}
                className="flex min-h-12 items-center gap-2 rounded-sm border border-forest/15 bg-white px-4 text-sm focus-visible:ring-2 focus-visible:ring-clay"
                aria-label={
                  notificationCount
                    ? `${notificationCount} élément(s) en attente de traitement`
                    : "Aucun élément en attente"
                }
              >
                <Icon name="inbox" />
                <span>{notificationCount ?? 0}</span>
              </Link>
            )}
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-sage font-semibold text-forest"
              >
                {initial}
              </span>
              <div className="hidden text-sm leading-tight sm:block">
                <p className="font-semibold">{userName}</p>
                <p className="text-muted">{roleLabel}</p>
              </div>
            </div>
          </div>
        </header>
        <main id="contenu" tabIndex={-1} className="px-4 py-10 focus:outline-none lg:px-10">
          {children}
        </main>
      </div>
    </div>
  );
}
