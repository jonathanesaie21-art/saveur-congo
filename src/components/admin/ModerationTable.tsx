import type { ElementType } from 'react';
import { CONTRIBUTION_TYPE_LABELS, type ModerationItem } from '../../lib/contracts';
import { DataTable, type Column } from '../ui/DataTable';
import { StatusBadge } from '../ui/Badge';
import { EmptyState } from '../ui/Feedback';

const dateLabel = (iso: string) => new Date(iso).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });

const KIND_LABELS = { CONTRIBUTION: 'Contribution', CORRECTION: 'Correction', SIGNALEMENT: 'Signalement' } as const;

/** Liste de modération (contributions, corrections, signalements). Données : GET /admin/moderation. */
export function ModerationTable({
  items,
  getHref,
  linkComponent,
  onExamine,
}: {
  items: ModerationItem[];
  /** Lien vers le détail (ex. /admin/contributions/{id}). */
  getHref?: (item: ModerationItem) => string;
  linkComponent?: ElementType;
  onExamine?: (item: ModerationItem) => void;
}) {
  const Link = linkComponent ?? 'a';
  const actionClass = 'min-h-11 font-semibold text-forest underline underline-offset-4 focus-visible:ring-2';
  const columns: Column<ModerationItem>[] = [
    {
      key: 'name',
      header: 'Référence / contenu',
      render: i => (
        <>
          <span className="block font-semibold">{i.name}</span>
          <span className="mt-1 block text-xs text-muted">{i.id}</span>
        </>
      ),
    },
    { key: 'type', header: 'Type', render: i => (i.type ? CONTRIBUTION_TYPE_LABELS[i.type] : KIND_LABELS[i.kind]) },
    { key: 'date', header: 'Soumission', render: i => <span className="whitespace-nowrap">{dateLabel(i.submittedAt)}</span> },
    { key: 'status', header: 'Statut', render: i => <StatusBadge status={i.status} /> },
    {
      key: 'action',
      header: 'Action',
      render: i =>
        getHref ? (
          <Link href={getHref(i)} className={actionClass}>
            Examiner →
          </Link>
        ) : (
          <button type="button" className={actionClass} onClick={() => onExamine?.(i)}>
            Examiner →
          </button>
        ),
    },
  ];
  return (
    <DataTable
      rows={items}
      columns={columns}
      getRowId={i => i.id}
      empty={<EmptyState text="Aucun élément ne correspond aux critères." />}
    />
  );
}
