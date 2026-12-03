import { cn } from '../../lib/cn';
import { CONTRIBUTION_TYPES, CONTRIBUTION_TYPE_LABELS, type ContributionType } from '../../lib/contracts';
import { Icon, type IconName } from '../ui/Icon';

const TYPE_ICONS: Record<ContributionType, IconName> = {
  RECETTE: 'bowl',
  VARIANTE: 'leaf',
  APPELLATION: 'leaf',
  PHOTO: 'plus',
  TEMOIGNAGE: 'book',
};

/** Choix du type de contribution (étape 0 de /contribuer). */
export function ContributionTypePicker({
  value,
  onChange,
}: {
  value: ContributionType;
  onChange: (type: ContributionType) => void;
}) {
  return (
    <div className="mb-9 grid gap-3 md:grid-cols-2" role="group" aria-label="Type de contribution">
      {CONTRIBUTION_TYPES.map(t => (
        <button
          key={t}
          type="button"
          aria-pressed={value === t}
          onClick={() => onChange(t)}
          className={cn(
            'flex min-h-24 items-center gap-4 border p-5 text-left text-sm',
            value === t ? 'border-forest bg-sage ring-1 ring-forest' : 'border-forest/20',
          )}
        >
          <Icon name={TYPE_ICONS[t]} />
          {CONTRIBUTION_TYPE_LABELS[t]}
        </button>
      ))}
    </div>
  );
}
