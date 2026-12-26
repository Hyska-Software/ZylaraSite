import { cn } from '@/lib/cn';
import { Link } from '@/i18n/navigation';
import type { ComponentProps } from 'react';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'subtle'
  | 'ghost'
  | 'outline'
  | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

const layoutBase =
  'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-2xl font-medium ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ' +
  'disabled:pointer-events-none disabled:opacity-50 disabled:shadow-none ' +
  'aria-disabled:pointer-events-none aria-disabled:opacity-50';

const variants: Record<ButtonVariant, string> = {
  primary: 'ui-btn-primary',
  secondary: 'ui-btn-capsule ui-btn-motion',
  subtle: 'ui-btn-subtle ui-btn-motion',
  ghost: 'ui-btn-ghost ui-btn-capsule-hover ui-btn-motion',
  outline: 'ui-btn-outline ui-btn-capsule-hover ui-btn-motion',
  danger: 'ui-btn-danger ui-btn-motion',
};

// Alvos do DESIGN.md §3.1: 32/36/40px, todos com o mesmo raio 2xl.
const sizes: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs',
  md: 'h-9 px-4 text-sm',
  lg: 'h-10 px-5 text-sm',
};

const iconSizes: Record<ButtonSize, string> = {
  sm: 'size-8 px-0',
  md: 'size-9 px-0',
  lg: 'size-10 px-0',
};

type StyleOptions = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  iconOnly?: boolean;
  active?: boolean;
  className?: string;
};

/** Classe compartilhada por botões e âncoras (DownloadCta e CTAs customizados). */
export function buttonClassName({
  variant = 'primary',
  size = 'md',
  iconOnly = false,
  active = false,
  className,
}: StyleOptions = {}) {
  return cn(
    layoutBase,
    iconOnly ? iconSizes[size] : sizes[size],
    variants[variant],
    active && 'ui-btn-active',
    className,
  );
}

type CommonProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
};

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  type = 'button',
  ...props
}: CommonProps & Omit<ComponentProps<'button'>, 'className'>) {
  return (
    <button type={type} className={buttonClassName({ variant, size, className })} {...props} />
  );
}

export function IconButton({
  variant = 'secondary',
  size = 'md',
  active = false,
  className,
  type = 'button',
  ...props
}: Omit<CommonProps, 'className'> & {
  active?: boolean;
  className?: string;
  'aria-label': string;
} & Omit<ComponentProps<'button'>, 'className' | 'aria-label'>) {
  return (
    <button
      type={type}
      className={buttonClassName({ variant, size, iconOnly: true, active, className })}
      {...props}
    />
  );
}

export function ButtonLink({
  variant = 'primary',
  size = 'md',
  className,
  ...props
}: CommonProps & Omit<ComponentProps<typeof Link>, 'className'>) {
  return <Link className={buttonClassName({ variant, size, className })} {...props} />;
}

export function ExternalButtonLink({
  variant = 'primary',
  size = 'md',
  className,
  ...props
}: CommonProps & Omit<ComponentProps<'a'>, 'className'>) {
  return (
    <a
      className={buttonClassName({ variant, size, className })}
      target="_blank"
      rel="noreferrer noopener"
      {...props}
    />
  );
}
