import type { ReactNode } from 'react';

import { AgentIcon } from '@/components/agents/AgentIcon';
import { Spinner } from '@/components/ui/Spinner';
import type { AgentIconId } from '@/lib/agentIcons';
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
  split = false,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Formulários: título à esquerda e campos à direita em telas largas. */
  split?: boolean;
}) {
  return (
    <section
      className={cn(
        'ui-card p-5 sm:p-6',
        split && 'xl:grid xl:grid-cols-[14rem_minmax(0,1fr)] xl:gap-8',
        className,
      )}
    >
      <div
        className={cn(
          'flex flex-wrap items-start justify-between gap-3',
          split && 'xl:flex-col xl:justify-start',
        )}
      >
        <div className="min-w-0">
          <h2 className="flex items-center gap-2.5 text-base font-semibold text-foreground">
            <span aria-hidden="true" className="pixel-mark" />
            {title}
          </h2>
          {description ? (
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-foreground-muted">
              {description}
            </p>
          ) : null}
        </div>
        {action ? <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div> : null}
      </div>
      <div className={cn('mt-5', split && 'xl:mt-0')}>{children}</div>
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
    <div className="ui-well flex min-w-0 flex-col gap-1 px-4 py-3.5">
      <p className="text-2xs font-medium text-foreground-muted">{label}</p>
      <p className="text-xl font-semibold tracking-tight break-words tabular-nums text-foreground">
        {value}
      </p>
      {hint ? <p className="text-2xs leading-relaxed text-foreground-subtle">{hint}</p> : null}
    </div>
  );
}

/** Medidor em blocos, como a barra de vida de um jogo. */
export function ConsoleMeter({ percent, label }: { percent: number; label: string }) {
  const value = Math.min(100, Math.max(0, Math.round(percent)));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      className="pixel-meter"
    >
      <div
        className={cn('pixel-meter__fill', value >= 90 && 'pixel-meter__fill--warning')}
        style={{ width: `${value}%` }}
      />
    </div>
  );
}

export function ConsoleLoading({ label }: { label: string }) {
  return (
    <div role="status" className="flex flex-col items-center gap-3 py-8 text-center">
      <span className="agent-float">
        <AgentIcon id="scout" size={36} />
      </span>
      <p className="flex items-center gap-2 text-xs text-foreground-muted">
        <Spinner />
        {label}
      </p>
    </div>
  );
}

export function ConsoleEmpty({
  children,
  agent = 'companion',
}: {
  children: ReactNode;
  agent?: AgentIconId;
}) {
  return (
    <div className="ui-well flex flex-col items-center gap-3 px-4 py-8 text-center">
      <AgentIcon id={agent} size={48} />
      <p className="max-w-sm text-xs leading-relaxed text-foreground-muted">{children}</p>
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
