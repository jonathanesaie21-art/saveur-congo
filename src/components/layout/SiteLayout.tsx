'use client';

import { useState, type ElementType } from 'react';
import { cn } from '../../lib/cn';
import { buttonClasses } from '../ui/Button';
import { Icon } from '../ui/Icon';

export interface SiteNavItem {
  label: string;
  href: string;
  active?: boolean;
}

export function BrandLogo({ href = '/', linkComponent }: { href?: string; linkComponent?: ElementType }) {
  const Link = linkComponent ?? 'a';
  return (
    <Link href={href} className="flex min-h-11 items-center gap-2.5" aria-label="SaveurCongo — Accueil">
      <span className="flex h-11 w-11 items-center justify-center rounded-full border border-forest/30">
        <Icon name="bowl" className="!h-7 !w-7" />
      </span>
      <span className="font-serif text-[29px] tracking-[-1px]">
        Saveur<span className="text-clay-text">Congo</span>
        <span className="mt-0.5 block text-left font-sans text-[10px] tracking-[.24em]">PATRIMOINE CULINAIRE</span>
      </span>
    </Link>
  );
}

/** En-tête public : bandeau, logo, navigation, bouton « Partager un savoir », menu mobile. */
export function SiteHeader({
  items,
  ctaHref,
  ctaLabel = 'Partager un savoir',
  linkComponent,
}: {
  items: SiteNavItem[];
  ctaHref: string;
  ctaLabel?: string;
  linkComponent?: ElementType;
}) {
  const [open, setOpen] = useState(false);
  const Link = linkComponent ?? 'a';
  return (
    <>
      <div className="bg-forest px-4 py-2.5 text-center text-xs tracking-wide text-cream">
        Un patrimoine vivant. Une mémoire à partager.
        <span className="hidden sm:inline"> — République du Congo · Congo-Brazzaville</span>
      </div>
      <header className="relative z-20 mx-auto flex min-h-24 max-w-[1440px] items-center justify-between gap-8 border-b border-forest/15 px-6 lg:px-16">
        <BrandLogo linkComponent={linkComponent} />
        <nav aria-label="Navigation principale" className="hidden items-center gap-7 xl:flex">
          {items.map(n => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={n.active ? 'page' : undefined}
              className={cn(
                'flex min-h-12 items-center border-b-2 text-sm',
                n.active ? 'border-clay font-semibold' : 'border-transparent hover:border-clay',
              )}
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <Link href={ctaHref} className={cn(buttonClasses('primary'), 'hidden md:inline-flex')}>
          {ctaLabel} <Icon name="plus" />
        </Link>
        <button
          type="button"
          className={cn(buttonClasses('outline'), 'xl:hidden')}
          aria-label="Ouvrir la navigation"
          aria-expanded={open}
          onClick={() => setOpen(v => !v)}
        >
          <Icon name={open ? 'close' : 'menu'} />
        </button>
        {open && (
          <nav className="absolute left-0 right-0 top-full border-b bg-cream p-6 shadow-lg xl:hidden" aria-label="Navigation mobile">
            {items.map(n => (
              <Link
                key={n.href}
                href={n.href}
                className="flex min-h-12 w-full items-center border-b border-forest/10 text-left"
                onClick={() => setOpen(false)}
              >
                {n.label}
              </Link>
            ))}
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
  const Link = linkComponent ?? 'a';
  const linkClass = 'block min-h-11 text-sm text-[#d9e2d5] hover:underline';
  return (
    <footer className="bg-forest-deep px-6 pb-6 pt-12 text-cream lg:px-16">
      <div className="mx-auto grid max-w-7xl gap-8 pb-10 md:grid-cols-[1.5fr_1fr_1fr]">
        <div>
          <p className="font-serif text-3xl">SaveurCongo</p>
          <p className="mt-3 text-sm text-[#d9e2d5]">La mémoire de notre patrimoine culinaire.</p>
          <p className="mt-5 text-xs text-[#d9e2d5]">République du Congo · Congo-Brazzaville</p>
        </div>
        <div>
          <h2 className="mb-3 text-sm font-semibold">Explorer</h2>
          {explore.map(n => (
            <Link key={n.href} href={n.href} className={linkClass}>
              {n.label}
            </Link>
          ))}
        </div>
        <div>
          <h2 className="mb-3 text-sm font-semibold">Faire vivre la mémoire</h2>
          {participate.map(n => (
            <Link key={n.href} href={n.href} className={linkClass}>
              {n.label}
            </Link>
          ))}
        </div>
      </div>
    </footer>
  );
}
