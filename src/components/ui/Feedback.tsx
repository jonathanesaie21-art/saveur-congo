import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { Icon } from './Icon';

/** Message de retour (succès/info) ou d'erreur. role="status" ou "alert" selon le ton. */
export function Notice({
  tone = 'info',
  onDismiss,
  children,
}: {
  tone?: 'info' | 'error';
  onDismiss?: () => void;
  children: ReactNode;
}) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex items-start justify-between gap-3 border-l-4 p-4 text-sm leading-6',
        tone === 'error' ? 'border-danger bg-danger-bg text-danger' : 'border-forest bg-success-bg',
      )}
    >
      <span>{children}</span>
      {onDismiss && (
        <button type="button" aria-label="Masquer le message" className="min-h-11 min-w-11" onClick={onDismiss}>
          ×
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, text, action }: { title?: string; text: string; action?: ReactNode }) {
  return (
    <div className="p-10 text-center">
      <Icon name="search" className="mx-auto mb-3" />
      {title && <h2 className="mb-2 font-serif text-3xl">{title}</h2>}
      <p className="text-sm text-muted">{text}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Surtitre à filet terracotta (« LE GOÛT DE LA DÉCOUVERTE »). */
export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="mb-5 flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.19em]">
      <span className="h-px w-7 bg-clay" />
      {children}
    </p>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  as: Tag = 'h2',
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  as?: 'h1' | 'h2';
}) {
  return (
    <div>
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <Tag className="font-serif text-4xl md:text-5xl">{title}</Tag>
      {description && <p className="mt-4 text-sm text-muted">{description}</p>}
    </div>
  );
}

/** Indicateur d'étapes d'un formulaire (« 1. Votre savoir · 2. Documentation · 3. Vérification »). */
export function Stepper({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="mb-8 flex gap-4" aria-label="Progression du formulaire">
      {steps.map((s, i) => (
        <li
          key={s}
          aria-current={current === i ? 'step' : undefined}
          className={cn('flex-1 border-t-2 pt-3 text-sm', current === i ? 'border-forest font-semibold' : 'border-[#b6b9aa]')}
        >
          {i + 1}. {s}
        </li>
      ))}
    </ol>
  );
}
