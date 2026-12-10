import { cn } from '../../lib/cn';
import type { ContributionType } from '../../lib/contracts';
import { Icon, type IconName } from '../ui/Icon';

interface TypeCard {
  /** Types couverts par la carte (la carte « variante ou appellation » en regroupe deux). */
  types: ContributionType[];
  label: string;
  icon: IconName;
}

const CARDS: TypeCard[] = [
  { types: ['RECETTE'], label: 'Proposer un plat', icon: 'bowl' },
  { types: ['VARIANTE', 'APPELLATION'], label: 'Ajouter une variante ou une appellation', icon: 'leaf' },
  { types: ['PHOTO'], label: 'Partager une photographie', icon: 'plus' },
  { types: ['TEMOIGNAGE'], label: 'Raconter un témoignage culinaire', icon: 'book' },
];

/** Choix du type de contribution : 4 cartes en grille 2 × 2, au-dessus du formulaire de /contribuer. */
export function ContributionTypePicker({
  value,
  onChange,
  disabled = false,
}: {
  value: ContributionType;
  onChange: (type: ContributionType) => void;
  /** Verrouille le choix (une fois le formulaire avancé). */
  disabled?: boolean;
}) {
  return (
    <div className="mb-10 grid gap-4 md:grid-cols-2" role="group" aria-label="Type de contribution">
      {CARDS.map(card => {
        const selected = card.types.includes(value);
        return (
          <button
            key={card.label}
            type="button"
            aria-pressed={selected}
            disabled={disabled}
            onClick={() => onChange(selected ? value : card.types[0])}
            className={cn(
              'flex min-h-28 items-center border p-8 text-left text-lg transition-colors focus-visible:ring-2 focus-visible:ring-clay focus-visible:ring-offset-2',
              selected ? 'border-2 border-forest bg-sage' : 'border-forest/20 bg-paper',
              !selected && !disabled && 'hover:bg-sage/60',
              disabled && !selected && 'cursor-not-allowed opacity-50',
            )}
          >
            <span className="mr-5 text-forest">
              <Icon name={card.icon} className="h-6 w-6" />
            </span>
            {card.label}
          </button>
        );
      })}
    </div>
  );
}