import Link from "next/link";
import { buttonClasses } from "@/components/ui/Button";

export const metadata = {
  title: "Accès refusé | SaveurCongo",
  robots: { index: false, follow: false },
};

// Affichée avec le statut HTTP 403 par src/proxy.ts quand un rôle demande une rubrique interdite.
export default function AccesRefusePage() {
  return (
    <main className="mx-auto w-full max-w-xl px-4 py-16">
      <p className="text-xs font-semibold uppercase tracking-widest">
        Accès refusé · 403
      </p>
      <h1 className="mt-3 text-2xl font-semibold">
        Cette rubrique est réservée.
      </h1>
      <p className="mt-3 text-sm text-muted">
        Votre rôle ne permet pas d&apos;accéder à cette page. Aucun contenu de
        cette rubrique n&apos;est affiché.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        {/* /admin est redirigé par le proxy vers l'espace de travail du rôle connecté */}
        <Link href="/admin" className={buttonClasses("primary")}>
          Mon espace de travail
        </Link>
        <Link href="/" className={buttonClasses("outline")}>
          Retour au site
        </Link>
      </div>
    </main>
  );
}
