import { cn } from '../../lib/cn';
import type { Category } from '../../lib/contracts';
import { Icon } from '../ui/Icon';
import { fieldClasses } from '../ui/Field';

/** Champ de recherche contrôlé. Le parent déclenche GET /recipes?query=… (avec anti-rebond côté parent). */
export function SearchBar({
  value,
  onChange,
  placeholder = 'Rechercher un plat…',
  label = 'Rechercher un plat',
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
}) {
  return (
    <div className="relative max-w-2xl">
      <span className="absolute left-4 top-4">
        <Icon name="search" />
      </span>
      <input
        type="search"
        aria-label={label}
        className={cn(fieldClasses, '!mt-0 !pl-12')}
        placeholder={placeholder}
        value={value}
        onChange={e => onChange(e.target.value)}
      />
    </div>
  );
}

/** Pastilles de catégories. `selected` = slug de la catégorie, ou '' pour « Tous les plats ». */
export function CategoryFilter({
  categories,
  selected,
  onSelect,
  allLabel = 'Tous les plats',
}: {
  categories: Pick<Category, 'slug' | 'name'>[];
  selected: string;
  onSelect: (slug: string) => void;
  allLabel?: string;
}) {
  const items = [{ slug: '', name: allLabel }, ...categories];
  return (
    <div className="my-7 flex flex-wrap gap-2" role="group" aria-label="Filtrer par catégorie">
      {items.map(c => (
        <button
          key={c.slug || 'all'}
          type="button"
          aria-pressed={selected === c.slug}
          onClick={() => onSelect(c.slug)}
          className={cn(
            'min-h-11 rounded-sm border px-4 text-sm',
            selected === c.slug ? 'border-forest bg-forest text-white' : 'border-forest/20 hover:bg-[#e5e5d8]',
          )}
        >
          {c.name}
        </button>
      ))}
    </div>
  );
}
