'use client';

import { useState, type FormEvent } from 'react';
import type { ContributionTrackView } from '../../lib/contracts';
import { Button } from '../ui/Button';
import { Field, TextInput } from '../ui/Field';
import { StatusBadge } from '../ui/Badge';

/**
 * Formulaire de suivi sans compte. Contrôlé par le parent :
 * - `onSubmit` appelle l'API ; le parent renseigne `error` en cas d'échec.
 * - Message d'erreur UNIQUE recommandé quel que soit l'échec (id inconnu ou secret faux) : ne rien révéler (CV06).
 */
export function TrackingForm({
  defaultSubmissionId = '',
  loading,
  error,
  onSubmit,
}: {
  defaultSubmissionId?: string;
  loading?: boolean;
  error?: string;
  onSubmit: (values: { submissionId: string; secret: string }) => void | Promise<void>;
}) {
  const [submissionId, setSubmissionId] = useState(defaultSubmissionId);
  const [secret, setSecret] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void onSubmit({ submissionId: submissionId.trim(), secret });
  };
  return (
    <form className="space-y-5 border border-forest/20 p-6" onSubmit={submit}>
      <Field label="Identifiant de suivi" required>
        <TextInput required value={submissionId} onChange={e => setSubmissionId(e.target.value)} placeholder="SC-…" autoComplete="off" />
      </Field>
      <Field label="Code secret de suivi" required>
        <TextInput required type="password" value={secret} onChange={e => setSecret(e.target.value)} autoComplete="off" />
      </Field>
      <Button type="submit" fullWidth icon="arrow" disabled={loading}>
        {loading ? 'Vérification…' : 'Consulter le statut'}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </form>
  );
}

/** Résultat du suivi. `onRespond` n'apparaît que pour le statut A_CORRIGER. */
export function TrackingStatusCard({
  contribution,
  onRespond,
}: {
  contribution: ContributionTrackView;
  onRespond?: () => void;
}) {
  return (
    <div className="mt-7 border-l-4 border-forest bg-[#e6e9dc] p-6">
      <p className="text-sm">Statut de votre contribution</p>
      <div className="my-3">
        <StatusBadge status={contribution.status} />
      </div>
      <p className="font-serif text-2xl">{contribution.name}</p>
      <p className="mt-4 text-sm">{contribution.moderatorComment || 'Votre contribution attend son examen.'}</p>
      {contribution.status === 'A_CORRIGER' && onRespond && (
        <Button variant="outline" className="mt-4" onClick={onRespond}>
          Répondre à la demande
        </Button>
      )}
    </div>
  );
}
