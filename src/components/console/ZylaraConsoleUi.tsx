import type { ReactNode } from 'react';

import { cn } from '@/lib/cn';

/**
 * Peças visuais do console ZylaraAI. Só tokens semânticos do DESIGN.md:
 * superfícies tonais, hairlines inset e texto em sentence case.
 */

export function ConsoleCard({
  title,
  description,
  action,
  children,
  className,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('ui-card p-5', className)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-medium text-foreground">{title}</h2>
          {description ? (
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-foreground-muted">
              {description}
            </p>
          ) : null}
        </div>
        {action ? <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div> : null}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function ConsoleStat({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="ui-well flex flex-col gap-1 px-4 py-3">
      <p className="text-2xs font-medium text-foreground-muted">{label}</p>
      <p className="text-lg font-semibold tracking-tight tabular-nums text-foreground">{value}</p>
      {hint ? <p className="text-2xs leading-relaxed text-foreground-subtle">{hint}</p> : null}
    </div>
  );
}

type NoticeTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';

const noticeTones: Record<NoticeTone, string> = {
  neutral: 'bg-surface text-foreground-muted ring-border',
  accent: 'bg-accent-soft text-accent-ink ring-accent/25',
  success: 'bg-success-soft text-success-ink ring-success/25',
  warning: 'bg-warning-soft text-warning-ink ring-warning/30',
  danger: 'bg-danger-soft text-danger-ink ring-danger/30',
};

export function ConsoleNotice({
  tone = 'neutral',
  title,
  children,
  action,
  role,
}: {
  tone?: NoticeTone;
  title?: string;
  children: ReactNode;
  action?: ReactNode;
  role?: 'alert' | 'status';
}) {
  return (
    <div
      role={role}
      className={cn('rounded-2xl px-4 py-3 text-xs leading-relaxed ring-1 ring-inset', noticeTones[tone])}
    >
      {title ? <p className="text-sm font-medium">{title}</p> : null}
      <div className={title ? 'mt-1' : undefined}>{children}</div>
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}

/** Rótulo de formulário consistente com os campos `.ui-input`. */
export function ConsoleLabel({
  htmlFor,
  children,
  hint,
}: {
  htmlFor: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label htmlFor={htmlFor} className="block">
      <span className="text-xs font-medium text-foreground-muted">{children}</span>
      {hint ? <span className="mt-0.5 block text-2xs text-foreground-subtle">{hint}</span> : null}
    </label>
  );
}
