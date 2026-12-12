import { Suspense, type ReactNode } from "react";
import {
  PublicFooter,
  PublicHeader,
  PublicHeaderFallback,
} from "@/components/layout/PublicChrome";

/** Cadre du site public : en-tête, contenu, pied de page. L'administration a son propre layout (/admin). */
export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-cream text-ink">
      <a
        href="#contenu"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-white focus:p-3 focus:underline"
      >
        Aller au contenu
      </a>
      <Suspense fallback={<PublicHeaderFallback />}>
        <PublicHeader />
      </Suspense>
      <div id="contenu" tabIndex={-1} className="flex-1 focus:outline-none">
        {children}
      </div>
      <PublicFooter />
    </div>
  );
}
