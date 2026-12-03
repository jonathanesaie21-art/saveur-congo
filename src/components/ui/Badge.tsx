import { cn } from '../../lib/cn';
import { STATUS_LABELS, type AnyStatus } from '../../lib/contracts';

type Tone = 'success' | 'danger' | 'warning' | 'neutral';

const TONE_BY_STATUS: Record<AnyStatus, Tone> = {
  BROUILLON: 'neutral',
  SOUMISE: 'neutral',
  EN_REVISION: 'neutral',
  A_CORRIGER: 'warning',
  ACCEPTEE: 'success',
  REFUSEE: 'danger',
  PUBLIEE: 'success',
  SIGNALEMENT_EN_ATTENTE: 'neutral',
  TRAITE: 'success',
  A_VALIDER: 'warning',
  A_VERIFIER: 'warning',
  EN_VERIFICATION: 'neutral',
  VERIFIE: 'success',
};

const TONES: Record<Tone, string> = {
  success: 'bg-success-bg text-forest',
  danger: 'bg-danger-bg text-danger',
  warning: 'bg-warning-bg text-warning-text',
  neutral: 'bg-neutral-bg text-ink/80',
};

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: React.ReactNode }) {
  return (
    <span className={cn('inline-flex rounded-full px-3 py-1.5 text-xs font-medium', TONES[tone])}>{children}</span>
  );
}

/** Badge de statut : reçoit le CODE du contrat (ex. "A_CORRIGER") et affiche le libellé français. */
export function StatusBadge({ status }: { status: AnyStatus }) {
  return <Badge tone={TONE_BY_STATUS[status]}>{STATUS_LABELS[status]}</Badge>;
}
