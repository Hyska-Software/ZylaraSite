'use client';

import type { ReactNode } from 'react';

import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';

/** Peças visuais do console administrativo usando apenas tokens semânticos. */

export function AdminStatusBadge({
  status,
  label,
}: {
  status: string;
  label: string;
}) {
  const tone =
    status === 'active' || status === 'effective' || status === 'enabled'
      ? 'bg-success-soft text-success-ink ring-success/25'
      : status === 'suspended' || status === 'disabled-admin' || status === 'disabled-provider'
        ? 'bg-warning-soft text-warning-ink ring-warning/30'
        : status === 'deleted' || status === 'revoked' || status === 'disabled'
          ? 'bg-danger-soft text-danger-ink ring-danger/25'
          : 'bg-surface text-foreground-muted ring-border';
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-2xs font-medium ring-1 ring-inset',
        tone,
      )}
    >
      {label}
    </span>
  );
}

export function AdminSection({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="ui-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-medium text-foreground">{title}</h2>
          {description ? (
            <p className="mt-1 max-w-3xl text-xs leading-relaxed text-foreground-muted">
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

export function AdminPagination({
  page,
  perPage,
  total,
  onPage,
  labels,
}: {
  page: number;
  perPage: number;
  total: number;
  onPage: (page: number) => void;
  labels: { previous: string; next: string };
}) {
  const pages = Math.max(1, Math.ceil(total / Math.max(1, perPage)));
  if (pages <= 1) {
    return <p className="text-2xs text-foreground-subtle">{total} resultado(s)</p>;
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-2xs tabular-nums text-foreground-subtle">
        {page} / {pages} · {total}
      </p>
      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          {labels.previous}
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
        >
          {labels.next}
        </Button>
      </div>
    </div>
  );
}

export function AdminTableWrap({ children }: { children: ReactNode }) {
  return <div className="overflow-x-auto">{children}</div>;
}
