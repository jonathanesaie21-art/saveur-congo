'use client';

import { useState } from 'react';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';

/**
 * Confirmation d'envoi : identifiant + secret de suivi.
 * Le secret vient de la réponse 201 de POST /contributions et n'est affiché QUE ici (cadrage RG06 / M07).
 * Ne jamais le stocker (localStorage, logs, analytics).
 */
export function SubmissionReceipt({
  submissionId,
  trackingSecret,
  onTrack,
}: {
  submissionId: string;
  trackingSecret: string;
  onTrack: () => void;
}) {
  const [copied, setCopied] = useState('');
  const copy = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label);
    } catch {
      setCopied('');
    }
  };
  return (
    <div className="border border-forest/25 bg-[#e9ecdf] p-8">
      <Icon name="check" />
      <h2 className="my-4 font-serif text-4xl">Merci pour votre partage.</h2>
      <p className="leading-7">Votre contribution est enregistrée. Elle sera examinée avant toute publication.</p>
      <div className="my-6 space-y-3 border bg-cream p-5">
        <p className="flex flex-wrap items-center justify-between gap-3">
          <span>
            Identifiant : <strong>{submissionId}</strong>
          </span>
          <Button variant="outline" icon="copy" onClick={() => copy('id', submissionId)}>
            {copied === 'id' ? 'Copié' : 'Copier'}
          </Button>
        </p>
        <p className="flex flex-wrap items-center justify-between gap-3">
          <span className="break-all">
            Code secret : <strong>{trackingSecret}</strong>
          </span>
          <Button variant="outline" icon="copy" onClick={() => copy('secret', trackingSecret)}>
            {copied === 'secret' ? 'Copié' : 'Copier'}
          </Button>
        </p>
      </div>
      <p className="mb-5 text-sm">
        Conservez ces deux informations : le code secret ne sera plus jamais affiché. Sans eux, le suivi est impossible.
      </p>
      <Button icon="arrow" onClick={onTrack}>
        Suivre ma contribution
      </Button>
    </div>
  );
}
