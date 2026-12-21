import type { ElementType } from 'react';
import { Icon, type IconName } from '../ui/Icon';

/** Tuile de chiffre clé du tableau de bord (cliquable vers la liste filtrée). */
export function StatCard({
  label,
  value,
  icon,
  href,
  linkComponent,
  onClick,
}: {
  label: string;
  value: number | string;
  icon: IconName;
  href?: string;
  linkComponent?: ElementType;
  onClick?: () => void;
}) {
  const className =
    'group block rounded-md border border-forest/15 bg-white p-5 text-left shadow-[0_3px_10px_-7px_#26332c40] transition hover:border-forest/50 focus-visible:ring-2 focus-visible:ring-forest md:p-6';
  const body = (
    <>
      <div className="mb-4 flex items-center justify-between text-clay-text">
        <Icon name={icon} />
        <Icon />
      </div>
      <p className="font-serif text-4xl">{value}</p>
      <p className="mt-3 text-sm leading-6 text-muted">{label}</p>
    </>
  );
  if (href) {
    const Link = linkComponent ?? 'a';
    return (
      <Link href={href} className={className}>
        {body}
      </Link>
    );
  }
  return (
    <button type="button" className={className} onClick={onClick}>
      {body}
    </button>
  );
}
