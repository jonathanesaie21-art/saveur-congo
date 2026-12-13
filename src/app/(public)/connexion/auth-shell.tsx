import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

const TABS = [
  { id: "connexion", label: "Se connecter", href: "/connexion" },
  { id: "inscription", label: "S'inscrire", href: "/inscription" },
] as const;

/** Page d'authentification : deux onglets (deux adresses) et une carte. */
export function AuthShell({
  active,
  notice,
  children,
}: {
  active: "connexion" | "inscription";
  notice?: { tone: "info" | "error"; message: string };
  children: ReactNode;
}) {
  return (
    <main className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 lg:px-16 lg:py-16">
      <div className="mx-auto max-w-xl">
        <p className="text-xs font-semibold uppercase tracking-[.22em] text-clay-text">
          Votre compte SaveurCongo
        </p>
        <h1 className="mt-3 font-serif text-4xl lg:text-5xl">
          {active === "connexion" ? "Content de vous revoir" : "Rejoignez la mémoire"}
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted">
          Un compte est facultatif : tout le site se parcourt sans connexion. Il sert à être prévenu des nouvelles
          recettes, donner votre avis et proposer des améliorations.
        </p>

        <nav aria-label="Connexion ou inscription" className="mt-8 grid grid-cols-2 border-b border-forest/20">
          {TABS.map((tab) => (
            <Link
              key={tab.id}
              href={tab.href}
              aria-current={tab.id === active ? "page" : undefined}
              className={cn(
                "flex min-h-12 items-center justify-center border-b-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-forest",
                tab.id === active ? "border-clay text-forest" : "border-transparent text-muted hover:text-forest",
              )}
            >
              {tab.label}
            </Link>
          ))}
        </nav>

        <div className="rounded-md border border-forest/15 bg-white p-6 shadow-[0_3px_10px_rgba(36,75,58,.06)] sm:p-8">
          {notice && (
            <p
              role={notice.tone === "error" ? "alert" : "status"}
              className={cn(
                "mb-6 border-l-4 p-4 text-sm leading-6",
                notice.tone === "error" ? "border-danger bg-danger-bg text-danger" : "border-forest bg-success-bg",
              )}
            >
              {notice.message}
            </p>
          )}
          {children}
        </div>
      </div>
    </main>
  );
}