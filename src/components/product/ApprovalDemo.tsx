'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { AgentIcon } from '@/components/agents/AgentIcon';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';

type Step = { action: string; detail: string };

/** Onde o cursor do agente aponta em cada passo, em % da tela simulada. */
const CURSOR = [
  { left: '48%', top: '44%' },
  { left: '30%', top: '12%' },
  { left: '82%', top: '34%' },
  { left: '40%', top: '80%' },
];

/**
 * Demonstração da aprovação por ação: quem visita aperta Permitir ou Negar e vê
 * o agente avançar ou parar. Nada é executado — é só estado local.
 */
export function ApprovalDemo() {
  const t = useTranslations('ProductPage.sections.computer.demo');
  const steps = t.raw('steps') as Step[];
  const [step, setStep] = useState(0);
  const [denied, setDenied] = useState(false);

  const done = step >= steps.length;
  const current = steps[Math.min(step, steps.length - 1)];
  const cursor = CURSOR[Math.min(step, CURSOR.length - 1)];

  function restart() {
    setStep(0);
    setDenied(false);
  }

  return (
    <div data-agent-collider className="ui-card overflow-hidden">
      <div className="border-border flex items-center justify-between gap-2 border-b px-4 py-3">
        <span className="flex items-center gap-2 text-sm font-medium">
          <AgentIcon id="ops" size={24} />
          {t('title')}
        </span>
        <Badge tone={denied ? 'danger' : done ? 'success' : 'warning'} dot>
          {denied ? t('statusDenied') : done ? t('statusDone') : t('statusWaiting')}
        </Badge>
      </div>

      {/* Tela simulada do desktop privado: decorativa, o texto abaixo conta o passo. */}
      <div aria-hidden="true" className="bg-background relative m-3 h-56 rounded-2xl sm:h-64">
        <div className="border-border flex items-center gap-2 border-b px-3 py-2">
          <span className="bg-border-strong size-2 rounded-full" />
          <span className="bg-border-strong size-2 rounded-full" />
          <span
            className={cn(
              'ui-well text-2xs text-foreground-muted ml-2 min-w-0 flex-1 truncate px-2 py-1 font-mono transition-opacity',
              step === 0 && 'opacity-40',
            )}
          >
            intranet.example/relatorios
          </span>
        </div>
        <div className="flex flex-col gap-2.5 p-4">
          <div className="flex items-center justify-between gap-3">
            <span className="bg-surface-hover h-3 w-1/3 rounded-full" />
            <span
              className={cn(
                'rounded-xl px-3 py-1 text-xs ring-1 ring-inset',
                step >= 3
                  ? 'bg-success-soft text-success-ink ring-success/30'
                  : 'bg-accent-soft text-accent-ink ring-accent/30',
              )}
            >
              {t('export')}
            </span>
          </div>
          {['w-full', 'w-11/12', 'w-4/5'].map((width) => (
            <span key={width} className={cn('bg-surface-hover h-2 rounded-full', width)} />
          ))}
          <span className="ui-well text-foreground-muted mt-3 truncate px-3 py-2 font-mono text-xs">
            {done ? t('fileName') : t('fileLabel')}
          </span>
        </div>
        <svg
          width="18"
          height="18"
          viewBox="0 0 18 18"
          className="text-accent absolute transition-all duration-500"
          style={cursor}
        >
          <path d="M2 1.5 15 9l-6 1.5L6 16 2 1.5Z" fill="currentColor" />
        </svg>
      </div>

      <div className="border-border border-t px-4 py-4">
        <div aria-live="polite" className="min-h-14">
          {denied ? (
            <p className="text-danger-ink text-sm">{t('deniedText')}</p>
          ) : done ? (
            <p className="text-success-ink text-sm">{t('doneText')}</p>
          ) : (
            <>
              <p className="text-sm font-medium">
                <span className="text-foreground-muted mr-2 font-mono text-xs tabular-nums">
                  {step + 1}/{steps.length}
                </span>
                {current?.action}
              </p>
              <p className="text-foreground-muted mt-1 text-xs">{current?.detail}</p>
            </>
          )}
        </div>
        <div className="mt-3 flex gap-2">
          {done || denied ? (
            <Button variant="secondary" onClick={restart}>
              {t('restart')}
            </Button>
          ) : (
            <>
              <Button onClick={() => setStep(step + 1)}>{t('allow')}</Button>
              <Button variant="secondary" onClick={() => setDenied(true)}>
                {t('deny')}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
