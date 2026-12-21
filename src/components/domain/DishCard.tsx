import type { ElementType } from 'react';
import { cn } from '../../lib/cn';
import type { RecipeSummary } from '../../lib/contracts';
import { Photo } from '../ui/Photo';
import { Icon } from '../ui/Icon';

export interface DishCardProps {
  recipe: RecipeSummary;
  /** Position dans la liste (affiche « 01 », « 02 »...). */
  index?: number;
  /** Lien vers /plats/[slug]. Avec Next.js, passer linkComponent={Link}. */
  href?: string;
  linkComponent?: ElementType;
  /** Alternative au lien : callback au clic. */
  onOpen?: (recipe: RecipeSummary) => void;
}

/** Carte de plat du catalogue public (photo, catégorie, nom, description). */
export function DishCard({ recipe, index, href, linkComponent, onOpen }: DishCardProps) {
  const className = cn(
    'group block min-w-0 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-forest',
  );
  const body = (
    <>
      <div className="relative aspect-[1.25] overflow-hidden rounded-t-[3px] bg-[#e5dfd2] shadow-[0_8px_20px_-15px_#26332c]">
        <Photo
          src={recipe.imageUrl}
          alt={`Photographie illustrative — ${recipe.name}`}
          className="transition duration-500 group-hover:scale-105 motion-reduce:transform-none"
        />
        <span className="absolute left-4 top-4 rounded-sm bg-cream px-3 py-1.5 text-xs font-medium">
          {recipe.category.name}
        </span>
      </div>
      <div className="flex items-start justify-between gap-3 border-b border-forest/20 py-5">
        <div>
          <div className="mb-2 flex items-center gap-3">
            {index !== undefined && <span className="text-xs text-[#6c5942]">{String(index + 1).padStart(2, '0')}</span>}
            <h3 className="font-serif text-3xl">{recipe.name}</h3>
          </div>
          <p className="max-w-80 text-sm leading-relaxed text-muted">{recipe.description}</p>
        </div>
        <span className="mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-forest/25 transition group-hover:bg-forest group-hover:text-white">
          <Icon />
        </span>
      </div>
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
    <button type="button" className={className} onClick={() => onOpen?.(recipe)}>
      {body}
    </button>
  );
}
