import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cn } from '../../lib/cn';
import { Icon, type IconName } from './Icon';

export type ButtonVariant = 'primary' | 'outline';

const BASE =
  'inline-flex min-h-12 items-center justify-center gap-3 rounded-sm text-sm font-semibold transition active:translate-y-px focus-visible:ring-2 focus-visible:ring-clay focus-visible:ring-offset-4 disabled:opacity-60';
const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-forest px-6 py-3 text-white hover:bg-forest-dark',
  outline: 'border border-forest/30 px-5 py-3 hover:bg-forest/5',
};

/** Classes du bouton, utilisables aussi sur un <Link> Next.js : <Link className={buttonClasses('primary')}>. */
export const buttonClasses = (variant: ButtonVariant = 'primary', fullWidth = false, extra?: string) =>
  cn(BASE, VARIANTS[variant], fullWidth && 'w-full', extra);

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  /** Icône affichée après le libellé. */
  icon?: IconName;
  fullWidth?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', icon, fullWidth, className, children, type = 'button', ...rest },
  ref,
) {
  return (
    <button ref={ref} type={type} className={buttonClasses(variant, fullWidth, className)} {...rest}>
      {children}
      {icon && <Icon name={icon} />}
    </button>
  );
});
