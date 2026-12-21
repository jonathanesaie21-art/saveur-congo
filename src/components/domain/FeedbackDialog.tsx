'use client';

import { useState, type FormEvent } from 'react';
import { REPORT_REASONS, REPORT_REASON_LABELS, type ReportReason } from '../../lib/contracts';
import { Button } from '../ui/Button';
import { Field, Select, TextArea, TextInput } from '../ui/Field';
import { Modal } from '../ui/Modal';

export type FeedbackKind = 'correction' | 'signalement';

export interface FeedbackValues {
  message: string;
  source?: string;
  reason?: ReportReason; // seulement pour un signalement
}

/**
 * « Proposer une correction » (POST /recipes/{id}/corrections) et
 * « Signaler une information » (POST /recipes/{id}/reports). Ne modifie jamais la fiche (RG07, RG11).
 */
export function FeedbackDialog({
  kind,
  recipeName,
  pending,
  error,
  onSubmit,
  onClose,
}: {
  kind: FeedbackKind;
  recipeName: string;
  pending?: boolean;
  error?: string;
  onSubmit: (values: FeedbackValues) => void | Promise<void>;
  onClose: () => void;
}) {
  const [message, setMessage] = useState('');
  const [source, setSource] = useState('');
  const [reason, setReason] = useState<ReportReason>('INEXACTE');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void onSubmit({
      message,
      source: source || undefined,
      reason: kind === 'signalement' ? reason : undefined,
    });
  };
  return (
    <Modal title={kind === 'correction' ? 'Proposer une correction' : 'Signaler une information'} onClose={onClose}>
      <form className="space-y-5" onSubmit={submit}>
        <p className="text-sm leading-7">{recipeName} · Votre retour sera examiné. La fiche ne change pas automatiquement.</p>
        {kind === 'signalement' && (
          <Field label="Motif">
            <Select
              value={reason}
              onChange={e => setReason(e.target.value as ReportReason)}
              options={REPORT_REASONS.map(r => ({ value: r, label: REPORT_REASON_LABELS[r] }))}
            />
          </Field>
        )}
        <Field label="Votre message" required>
          <TextArea required rows={5} value={message} onChange={e => setMessage(e.target.value)} />
        </Field>
        <Field label="Source ou référence (facultatif)">
          <TextInput value={source} onChange={e => setSource(e.target.value)} />
        </Field>
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <Button type="submit" icon="check" disabled={pending}>
          {pending ? 'Envoi…' : 'Envoyer'}
        </Button>
      </form>
    </Modal>
  );
}
