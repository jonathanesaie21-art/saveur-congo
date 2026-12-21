import {
  forwardRef,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { cn } from '../../lib/cn';
import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_BYTES } from '../../lib/contracts';

export const fieldClasses =
  'mt-2 min-h-12 w-full rounded-sm border border-forest/25 bg-white px-4 py-3 text-base outline-none focus:border-forest focus:ring-2 focus:ring-forest/20 disabled:opacity-60';

export interface FieldProps {
  label: string;
  required?: boolean;
  hint?: string;
  /** Message d'erreur (champ invalide). Affiché avec role="alert". */
  error?: string;
  children: ReactNode;
}

/** Enveloppe <label> + champ + aide + erreur. Le champ est passé en children (TextInput, TextArea, Select...). */
export function Field({ label, required, hint, error, children }: FieldProps) {
  return (
    <div>
      <label className="block text-sm font-medium">
        {label}
        {required && ' *'}
        {children}
      </label>
      {hint && <p className="mt-2 text-xs leading-5 text-muted">{hint}</p>}
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export const TextInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function TextInput(
  { className, ...rest },
  ref,
) {
  return <input ref={ref} className={cn(fieldClasses, className)} {...rest} />;
});

export const TextArea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function TextArea(
  { className, rows = 3, ...rest },
  ref,
) {
  return <textarea ref={ref} rows={rows} className={cn(fieldClasses, className)} {...rest} />;
});

export interface SelectOption {
  value: string;
  label: string;
}
export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  options: SelectOption[];
}
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { options, className, ...rest },
  ref,
) {
  return (
    <select ref={ref} className={cn(fieldClasses, className)} {...rest}>
      {options.map(o => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
});

export const Checkbox = forwardRef<HTMLInputElement, Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>>(function Checkbox(
  { children, className, ...rest },
  ref,
) {
  return (
    <label className={cn('flex items-start gap-3 text-sm leading-6', className)}>
      <input ref={ref} type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-forest" {...rest} />
      <span>{children}</span>
    </label>
  );
});

export interface FileInputProps {
  /** Appelé avec le fichier valide, ou null si rejeté. */
  onFile: (file: File | null) => void;
  /** Appelé avec un message lisible quand le fichier est refusé. */
  onError?: (message: string) => void;
  required?: boolean;
  disabled?: boolean;
  maxBytes?: number;
  accept?: readonly string[];
}

/**
 * Sélecteur d'image avec contrôle de type et de taille côté navigateur (confort UX uniquement).
 * Le backend DOIT revalider : type réel (signature du fichier), taille, nom, antivirus éventuel.
 */
export function FileInput({
  onFile,
  onError,
  required,
  disabled,
  maxBytes = MAX_IMAGE_BYTES,
  accept = ALLOWED_IMAGE_TYPES,
}: FileInputProps) {
  return (
    <input
      type="file"
      accept={accept.join(',')}
      required={required}
      disabled={disabled}
      className={cn(fieldClasses, 'text-sm')}
      onChange={e => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > maxBytes || !accept.includes(file.type)) {
          e.target.value = '';
          onFile(null);
          onError?.(`Choisissez une image JPEG, PNG ou WebP de moins de ${Math.round(maxBytes / 1048576)} Mo.`);
          return;
        }
        onFile(file);
      }}
    />
  );
}
