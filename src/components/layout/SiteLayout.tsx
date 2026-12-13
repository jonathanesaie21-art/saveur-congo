"use client";

import { useEffect, useRef, useState, type ElementType, type ReactNode } from "react";
import { cn } from "../../lib/cn";
import { buttonClasses } from "../ui/Button";
import { Icon } from "../ui/Icon";

export interface SiteNavItem {
  label: string;
  href: string;
  active?: boolean;
}

export function BrandLogo({
  href = "/",
  linkComponent,
}: {
  href?: string;
  linkComponent?: ElementType;
}) {
  const Link = linkComponent ?? "a";
  return (
    <Link
      href={href}
      className="flex min-h-11 items-center gap-2.5"
      aria-label="SaveurCongo — Accueil"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-forest/30">
        <Icon name="bowl" className="!h-7 !w-7" />
      </span>
      <span className="font-serif text-[24px] tracking-[-1px] sm:text-[29px]">
        Saveur<span className="text-clay-text">Congo</span>
        <span className="mt-0.5 block text-left font-sans text-[10px] tracking-[.24em]">
          PATRIMOINE CULINAIRE
        </span>
      </span>
    </Link>
  );
}

/** En-tête public : logo, navigation, bouton « Partager un savoir », menu mobile. */
export function SiteHeader({
  items,
  ctaHref,
   ctaLabel = "Partager un savoir",
  linkComponent,
  account,
  accountMenu,
}: {
  items: SiteNavItem[];
  ctaHref: string;
  ctaLabel?: string;
  linkComponent?: ElementType;
  /** Zone compte de la barre (grands écrans). */
  account?: ReactNode;
  /** Zone compte du menu mobile. */
  accountMenu?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);
  const Link = linkComponent ?? "a";

  // Le menu mobile se referme : Échap (le focus revient au bouton) ou clic / toucher en dehors de l'en-tête.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      toggle.current?.focus();
    };
    const onPointer = (e: PointerEvent) => {
      if (!header.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  return (
    <>
      <header
        ref={header}
        className="relative z-20 mx-auto flex min-h-24 max-w-[1440px] items-center justify-between gap-3 border-b border-forest/15 px-4 sm:gap-8 sm:px-6 lg:px-16"
      >
        <BrandLogo linkComponent={linkComponent} />
        <nav
          aria-label="Navigation principale"
          className="hidden items-center gap-7 xl:flex"
        >
          {items.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={n.active ? "page" : undefined}
              className={cn(
                "flex min-h-12 items-center border-b-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-forest",
                n.active
                  ? "border-clay font-semibold"
                  : "border-transparent hover:border-clay",
              )}
            >
              {n.label}
            </Link>
          ))}
        </nav>
        {account && <div className="hidden items-center xl:flex">{account}</div>}
        <div className="ml-auto hidden md:block xl:ml-0">
          <Link href={ctaHref} className={buttonClasses("primary")}>
            {ctaLabel} <Icon name="plus" />
          </Link>
        </div>
        <button
          ref={toggle}
          type="button"
          className="inline-flex min-h-12 min-w-12 shrink-0 items-center justify-center rounded-sm border border-forest/30 hover:bg-forest/5 focus-visible:ring-2 focus-visible:ring-clay focus-visible:ring-offset-4 xl:hidden"
          aria-label={open ? "Fermer la navigation" : "Ouvrir la navigation"}
          aria-expanded={open}
          aria-controls="menu-mobile"
          onClick={() => setOpen((v) => !v)}
        >
          <Icon name={open ? "close" : "menu"} />
        </button>
        {open && (
          <nav
            id="menu-mobile"
            className="absolute left-0 right-0 top-full border-b bg-cream p-6 shadow-lg xl:hidden"
            aria-label="Navigation mobile"
          >  {accountMenu && <div className="mb-3 border-b border-forest/20 pb-3">{accountMenu}</div>}
            {items.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className="flex min-h-12 w-full items-center border-b border-forest/10 text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-forest"
                onClick={() => setOpen(false)}
              >
                {n.label}
              </Link>
            ))}
            <div className="mt-5 md:hidden">
              <Link
                href={ctaHref}
                className={cn(buttonClasses("primary"), "w-full")}
                onClick={() => setOpen(false)}
              >
                {ctaLabel} <Icon name="plus" />
              </Link>
            </div>
          </nav>
        )}
      </header>
    </>
  );
}

export function SiteFooter({
  explore,
  participate,
  linkComponent,
}: {
  explore: SiteNavItem[];
  participate: SiteNavItem[];
  linkComponent?: ElementType;
}) {
  const Link = linkComponent ?? "a";
  const linkClass = "block min-h-11 text-sm text-[#d9e2d5] hover:underline";
  return (
    <footer className="bg-forest-deep px-6 pb-6 pt-12 text-cream lg:px-16">
      <div className="mx-auto grid max-w-7xl gap-8 pb-10 md:grid-cols-[1.5fr_1fr_1fr]">
        <div>
          <p className="font-serif text-3xl">SaveurCongo</p>
          <p className="mt-3 text-sm text-[#d9e2d5]">
            La mémoire de notre patrimoine culinaire.
          </p>
          <p className="mt-5 text-xs text-[#d9e2d5]">
            République du Congo · Congo-Brazzaville
          </p>
        </div>
        <div>
          <h2 className="mb-3 text-sm font-semibold">Explorer</h2>
          {explore.map((n) => (
            <Link key={n.href} href={n.href} className={linkClass}>
              {n.label}
            </Link>
          ))}
        </div>
        <div>
          <h2 className="mb-3 text-sm font-semibold">Faire vivre la mémoire</h2>
          {participate.map((n) => (
            <Link key={n.href} href={n.href} className={linkClass}>
              {n.label}
            </Link>
          ))}
        </div>
      </div>
    </footer>
  );
}
