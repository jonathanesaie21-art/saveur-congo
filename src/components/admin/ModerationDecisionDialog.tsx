'use client';

import { useState, type FormEvent } from 'react';
import type { ModerationDecisionValue, AnyStatus } from '../../lib/contracts';
import { STATUS_LABELS } from '../../lib/contracts';
import { Button } from '../ui/Button';
import { Field, TextArea } from '../ui/Field';
import { Modal } from '../ui/Modal';

export const DECISION_LABELS: Record<ModerationDecisionValue, string> = {
  EN_REVISION: 'Prendre en examen',
  ACCEPTEE: 'Accepter',
  A_CORRIGER: 'Demander une correction',
  REFUSEE: 'Refuser',
  TRAITE: 'Marquer comme traité',
};

const EXPLANATION: Record<ModerationDecisionValue, string> = {
  EN_REVISION: 'Cette action sera enregistrée dans l’historique. Elle ne modifie pas la fiche publique.',
  ACCEPTEE:
    'La proposition sera acceptée sur le fond. Elle devra encore être intégrée dans une fiche et autorisée à la publication par l’Administrateur.',
  A_CORRIGER: 'Expliquez les informations à compléter. Ce commentaire sera visible par le contributeur dans son suivi.',
  REFUSEE: 'Indiquez le motif du refus. Il sera conservé dans l’historique et visible par le contributeur.',
  TRAITE: 'Cette action sera enregistrée dans l’historique. Elle ne modifie pas la fiche publique.',
};

/**
 * Confirmation d'une décision de modération. Le commentaire est OBLIGATOIRE (RG09).
 * onConfirm appelle PATCH /admin/moderation/{id} { decision, comment }.
 */
export function ModerationDecisionDialog({
  itemName,
  currentStatus,
  decision,
  pending,
  error,
  onConfirm,
  onCancel,
}: {
  itemName: string;
  currentStatus: AnyStatus;
  decision: ModerationDecisionValue;
  pending?: boolean;
  error?: string;
  onConfirm: (comment: string) => void | Promise<void>;
  onCancel: () => void;
}) {
  const [comment, setComment] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) return;
    void onConfirm(comment.trim());
  };
  const target = decision as AnyStatus;
  return (
    <Modal title={decision === 'A_CORRIGER' ? 'Demander une correction' : `Confirmer : ${DECISION_LABELS[decision]}`} onClose={onCancel}>
      <form className="space-y-5" onSubmit={submit}>
        <p className="leading-7">
          <strong>{itemName}</strong> · {STATUS_LABELS[currentStatus]} → {STATUS_LABELS[target]}
        </p>
        <p className="text-sm leading-7">{EXPLANATION[decision]}</p>
        <Field label={decision === 'A_CORRIGER' ? 'Commentaire explicatif' : 'Motif de la décision'} required>
          <TextArea required rows={4} value={comment} onChange={e => setComment(e.target.value)} />
        </Field>
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="outline" onClick={onCancel}>
            Annuler
          </Button>
          <Button type="submit" disabled={pending || !comment.trim()}>
            {pending ? 'Enregistrement…' : 'Confirmer la décision'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
