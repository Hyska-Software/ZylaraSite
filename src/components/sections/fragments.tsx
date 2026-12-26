'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/cn';

/**
 * Fragmentos de UI do app usados como evidência na landing e nas páginas de
 * conteúdo. Cada fragmento é markup real — nada de imagem — e usa apenas os
 * tokens/helpers do DESIGN.md §3: `.ui-mockup`, `.ui-well`, `.ui-pill`,
 * `.ui-btn-primary`/`.ui-btn-capsule` e a escala 2xs/12px dos mockups.
 *
 * `decorative` marca o fragmento como `aria-hidden`: os textos são curtos e
 * repetem o que o card já diz em voz alta.
 */

type FragmentProps = {
  decorative?: boolean;
  className?: string;
};

const frame = 'ui-mockup';
const accentPill =
  'inline-flex items-center rounded-full bg-accent-soft px-2 py-0.5 text-2xs font-medium text-accent-ink ring-1 ring-inset ring-accent/25';
const warningPill =
  'inline-flex items-center rounded-full bg-warning-soft px-2 py-0.5 text-2xs font-medium text-warning-ink ring-1 ring-inset ring-warning/30';
const dangerPill =
  'inline-flex items-center rounded-full bg-danger-soft px-2 py-0.5 text-2xs font-medium text-danger-ink ring-1 ring-inset ring-danger/30';
const neutralPill =
  'inline-flex items-center rounded-full bg-surface-hover px-2 py-0.5 text-2xs font-medium text-foreground-muted ring-1 ring-inset ring-border';
const mockPrimary = 'ui-btn-primary pointer-events-none inline-flex items-center rounded-xl px-2 py-1 text-2xs font-medium';
const mockCapsule = 'ui-btn-capsule pointer-events-none inline-flex items-center rounded-xl px-2 py-1 text-2xs font-medium';

export function PlanFragment({ decorative, className }: FragmentProps) {
  const t = useTranslations('Preview');
  const steps = t.raw('planSteps') as string[];

  return (
    <div className={cn(frame, className)} aria-hidden={decorative || undefined}>
      <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
        <span className="inline-flex items-center gap-1.5 text-2xs font-medium text-foreground">
          <PlanIcon />
          {t('planTitle')}
        </span>
        <span className={accentPill}>{t('planBadge')}</span>
      </div>
      <ol className="flex flex-col gap-1.5 px-3 py-2.5">
        {steps.map((step, index) => (
          <li key={step} className="flex items-start gap-2 text-2xs text-foreground-muted">
            <span className="mt-px inline-flex size-4 shrink-0 items-center justify-center rounded-full bg-accent-soft font-mono text-2xs leading-none text-accent-ink">
              {index + 1}
            </span>
            <span className="min-w-0 truncate font-mono">{step}</span>
          </li>
        ))}
      </ol>
      <div className="flex items-center justify-between gap-2 border-t border-border px-3 py-2 text-2xs">
        <span className="truncate text-foreground-muted">{t('planLocked')}</span>
        <span className={cn(mockPrimary, 'shrink-0')}>{t('planApprove')}</span>
      </div>
    </div>
  );
}

export function DiffFragment({ decorative, className }: FragmentProps) {
  const t = useTranslations('Preview');

  return (
    <div
      className={cn(frame, 'font-mono text-2xs leading-relaxed', className)}
      aria-hidden={decorative || undefined}
    >
      <div className="flex items-center justify-between gap-2 border-b border-border px-2.5 py-1.5">
        <span className="min-w-0 truncate text-foreground-muted">{t('diffFile')}</span>
        <span className="flex shrink-0 gap-1.5">
          <span className="text-success-ink">{t('diffAdded')}</span>
          <span className="text-danger-ink">{t('diffRemoved')}</span>
        </span>
      </div>
      <div className="bg-code-bg px-2.5 py-1.5">
        <span className="block text-foreground-muted">@@ -12,4 +12,6 @@</span>
        <span className="block text-foreground-muted"> const ip = request.ip</span>
        <span className="block bg-success-soft/60 text-success-ink">
          +const bucket = await limiter.take(ip)
        </span>
        <span className="block bg-success-soft/60 text-success-ink">
          +if (!bucket.ok) return tooMany()
        </span>
        <span className="block text-foreground-muted"> return authenticate(body)</span>
      </div>
    </div>
  );
}

export function PermissionFragment({ decorative, className }: FragmentProps) {
  const t = useTranslations('Preview');
  const risks = [
    { label: t('riskRead'), tone: neutralPill },
    { label: t('riskCommand'), tone: warningPill },
    { label: t('riskSecret'), tone: dangerPill },
    { label: t('riskOutside'), tone: dangerPill },
  ];

  return (
    <div className={cn(frame, className)} aria-hidden={decorative || undefined}>
      <div className="flex flex-col gap-2 px-3 py-3">
        <div className="flex flex-wrap gap-1.5">
          {risks.map((risk) => (
            <span key={risk.label} className={cn(risk.tone, 'font-mono')}>
              {risk.label}
            </span>
          ))}
        </div>
        <p className="flex items-start gap-1.5 font-mono text-2xs text-foreground-muted">
          <span aria-hidden="true" className="text-foreground-muted">
            $
          </span>
          <span className="min-w-0 break-all">python relatorio_semanal.py</span>
        </p>
      </div>
      <div className="flex items-center gap-2 border-t border-border px-3 py-2 text-2xs">
        <span className={mockCapsule}>{t('deny')}</span>
        <span className={mockPrimary}>{t('allow')}</span>
        <span className="ml-auto text-foreground-muted">{t('review')}</span>
      </div>
    </div>
  );
}

export function SkillsFragment({ decorative, className }: FragmentProps) {
  const t = useTranslations('Preview');
  const skills = t.raw('skills') as { name: string; hint: string }[];

  return (
    <div
      className={cn('flex flex-col gap-1.5', className)}
      aria-hidden={decorative || undefined}
    >
      {skills.map((skill) => (
        <span
          key={skill.name}
          className="ui-well flex items-center gap-2 px-2.5 py-1.5 font-mono text-2xs"
        >
          <span className="size-1 shrink-0 rounded-full bg-accent" aria-hidden="true" />
          <span className="shrink-0 text-foreground">{skill.name}</span>
          <span className="min-w-0 truncate text-foreground-muted">{skill.hint}</span>
        </span>
      ))}
    </div>
  );
}

export function LibraryFragment({ decorative, className }: FragmentProps) {
  const t = useTranslations('Preview');
  const filters = t.raw('libraryFilters') as string[];
  const files = t.raw('libraryFiles') as { name: string; kind: string }[];

  return (
    <div className={cn(frame, className)} aria-hidden={decorative || undefined}>
      <div className="flex flex-wrap items-center gap-1.5 border-b border-border px-3 py-2">
        {filters.map((filter, index) => (
          <span
            key={filter}
            className={cn(
              'rounded-full px-2 py-0.5 text-2xs',
              index === 0 ? 'ui-pill font-medium text-foreground' : 'text-foreground-muted',
            )}
          >
            {filter}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-1.5 p-3">
        {files.map((file) => (
          <span key={file.name} className="ui-well flex flex-col gap-2 p-2.5">
            <span className="ui-pill w-fit px-1.5 py-0.5 font-mono text-2xs text-foreground-muted">
              {file.kind}
            </span>
            <span className="min-w-0 truncate font-mono text-2xs text-foreground">
              {file.name}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

export function ModesFragment({ decorative, className }: FragmentProps) {
  const t = useTranslations('Preview');

  return (
    <div
      className={cn('ui-pill w-fit gap-1 p-1 text-2xs', className)}
      aria-hidden={decorative || undefined}
    >
      <span className="rounded-xl bg-surface-raised px-2.5 py-1 text-foreground ring-1 ring-border ring-inset">
        {t('modeChat')}
      </span>
      <span className="px-2.5 py-1 text-foreground-muted">{t('modeCode')}</span>
      <span className="px-2.5 py-1 text-foreground-muted">{t('modeAgents')}</span>
    </div>
  );
}

export function FolderFragment({ decorative, className }: FragmentProps) {
  const entries = ['conversations/', 'artifacts/', 'skills/', 'settings.json'];

  return (
    <div className={cn(frame, className)} aria-hidden={decorative || undefined}>
      <p className="border-b border-border px-3 py-2 font-mono text-2xs text-foreground-muted">
        ~/.zylara
      </p>
      <ul className="grid grid-cols-2 gap-1.5 p-3 font-mono text-2xs text-foreground-muted">
        {entries.map((entry) => (
          <li key={entry} className="ui-well truncate px-2 py-1">
            {entry}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Matriz de permissões: o que cada modo libera sem perguntar.
 *
 * As três colunas são ler, editar e comandos — o eixo que muda entre os modos.
 * Caminhos fora do workspace ficam de fora da matriz de propósito: em qualquer
 * modo eles continuam pedindo aprovação, e o rodapé diz isso.
 */
export function PermissionMatrixFragment({ decorative, className }: FragmentProps) {
  const t = useTranslations('Preview');
  const rows: { mode: string; states: ('on' | 'ask' | 'off')[] }[] = [
    { mode: t('matrixRead'), states: ['on', 'off', 'off'] },
    { mode: t('matrixReview'), states: ['on', 'ask', 'ask'] },
    { mode: t('matrixEdit'), states: ['on', 'on', 'ask'] },
    { mode: t('matrixAutopilot'), states: ['on', 'on', 'on'] },
  ];

  return (
    <div className={cn(frame, className)} aria-hidden={decorative || undefined}>
      <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
        <span className="text-2xs font-medium text-foreground">{t('matrixTitle')}</span>
        <span className="truncate font-mono text-2xs text-foreground-muted">
          {t('matrixAxis')}
        </span>
      </div>

      <ul className="flex flex-col gap-1.5 px-3 py-3">
        {rows.map((row) => (
          <li key={row.mode} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <span className="truncate text-2xs text-foreground-muted">{row.mode}</span>
            <span className="flex shrink-0 gap-1.5">
              {row.states.map((state, index) => (
                <span
                  key={`${row.mode}-${index}`}
                  className={cn(
                    'inline-flex size-4 items-center justify-center rounded-full text-2xs leading-none ring-1 ring-inset',
                    state === 'on' && 'bg-accent-soft text-accent-ink ring-accent/30',
                    state === 'ask' && 'bg-warning-soft text-warning-ink ring-warning/30',
                    state === 'off' && 'bg-surface-hover text-foreground-muted ring-border',
                  )}
                >
                  {state === 'on' ? '✓' : state === 'ask' ? '?' : '–'}
                </span>
              ))}
            </span>
          </li>
        ))}
      </ul>

      <p className="border-t border-border px-3 py-2 text-2xs text-foreground-muted">
        {t('matrixFooter')}
      </p>
    </div>
  );
}

/** Um turno de Code com o rastro que a página `/how-it-works` descreve. */
export function TranscriptFragment({ decorative, className }: FragmentProps) {
  const t = useTranslations('Preview');

  return (
    <div
      className={cn(frame, 'text-2xs', className)}
      aria-hidden={decorative || undefined}
    >
      <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
        <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
          <PlanIcon />
          {t('transcriptTitle')}
        </span>
        <span className="font-mono text-2xs text-foreground-muted">claude-sonnet</span>
      </div>

      <ul className="flex flex-col gap-2 px-3 py-3">
        <li className="ml-8 rounded-2xl rounded-br-md bg-user-bubble px-2.5 py-1.5 text-foreground ring-1 ring-border ring-inset">
          {t('transcriptPrompt')}
        </li>
        <li className="ui-well flex items-center gap-2 px-2.5 py-1.5">
          <span className={cn(accentPill, 'shrink-0 font-mono')}>
            {t('transcriptPlanApproved')}
          </span>
          <span className="min-w-0 truncate text-foreground-muted">
            {t('transcriptPlanSummary')}
          </span>
        </li>
        <li className="flex items-start gap-1.5 px-1 font-mono text-foreground-muted">
          <span aria-hidden="true" className="text-foreground-muted">
            $
          </span>
          <span className="min-w-0 break-all">python relatorio_semanal.py</span>
          <span className={cn(warningPill, 'ml-auto shrink-0')}>{t('transcriptCommand')}</span>
        </li>
        <li className="ui-well flex items-center gap-2 px-2.5 py-1.5 font-mono">
          <span className="min-w-0 truncate text-foreground">relatorios/semana-42.md</span>
          <span className="ml-auto shrink-0 text-success-ink">+24</span>
          <span className="shrink-0 text-danger-ink">−3</span>
        </li>
      </ul>

      <div className="flex items-center justify-between gap-2 border-t border-border px-3 py-2 text-foreground-muted">
        <span className="font-mono text-2xs">{t('transcriptTokens')}</span>
        <span className="inline-flex items-center gap-1.5">
          <span className={mockCapsule}>{t('transcriptStop')}</span>
          <span className={mockPrimary}>{t('transcriptCommit')}</span>
        </span>
      </div>
    </div>
  );
}

/** Painel de fontes citadas por uma resposta. */
export function SourcesFragment({ decorative, className }: FragmentProps) {
  const t = useTranslations('Preview');
  const sources = t.raw('sources') as { domain: string; title: string }[];

  return (
    <div className={cn(frame, className)} aria-hidden={decorative || undefined}>
      <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
        <span className="text-2xs font-medium text-foreground">{t('sourcesTitle')}</span>
        <span className="font-mono text-2xs text-foreground-muted">{t('sourcesCaption')}</span>
      </div>

      <ul className="flex flex-col gap-1.5 px-3 py-3">
        {sources.map((source) => (
          <li key={source.domain} className="ui-well flex items-center gap-2 px-2.5 py-1.5">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-surface-hover font-mono text-2xs text-foreground-muted">
              {source.domain.charAt(0).toUpperCase()}
            </span>
            <span className="min-w-0">
              <span className="block truncate font-mono text-2xs text-foreground-muted">
                {source.domain}
              </span>
              <span className="block truncate text-2xs text-foreground">{source.title}</span>
            </span>
          </li>
        ))}
      </ul>

      <p className="border-t border-border px-3 py-2 font-mono text-2xs text-foreground-muted">
        {t('sourcesFooter')}
      </p>
    </div>
  );
}

/** Lista do painel de artefatos: tipo, nome e tamanho. */
export function ArtifactsFragment({ decorative, className }: FragmentProps) {
  const t = useTranslations('Preview');
  const artifacts = t.raw('artifacts') as { kind: string; name: string; size: string }[];

  return (
    <div className={cn(frame, className)} aria-hidden={decorative || undefined}>
      <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
        <span className="text-2xs font-medium text-foreground">{t('artifactsTitle')}</span>
        <span className="ui-pill px-2 py-0.5 font-mono text-2xs text-foreground-muted">
          {t('artifactsBadge')}
        </span>
      </div>

      <ul className="flex flex-col gap-1.5 px-3 py-3">
        {artifacts.map((artifact) => (
          <li key={artifact.name} className="ui-well flex items-center gap-2 px-2.5 py-1.5">
            <span className="inline-flex w-10 shrink-0 justify-center rounded-lg bg-surface-hover px-1 py-0.5 font-mono text-2xs text-foreground-muted">
              {artifact.kind}
            </span>
            <span className="min-w-0 flex-1 truncate font-mono text-2xs text-foreground">
              {artifact.name}
            </span>
            <span className="shrink-0 font-mono text-2xs text-foreground-muted">
              {artifact.size}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Chrome de janela para o tour e para a página "Como funciona".
 *
 * `variant="mockup"` (padrão) desenha a moldura `.ui-mockup`; use
 * `variant="plain"` quando o WindowFrame já vive dentro de um `.ui-card`
 * (ProductTour) para não empilhar molduras. Fragmentos internos perdem a
 * própria moldura pela regra `.ui-window .ui-mockup`.
 */
export function WindowFrame({
  children,
  variant = 'mockup',
  className,
}: {
  children: ReactNode;
  variant?: 'mockup' | 'plain';
  className?: string;
}) {
  const t = useTranslations('Preview');

  return (
    <div
      className={cn(
        'ui-window overflow-hidden rounded-2xl',
        variant === 'mockup' ? 'ui-mockup' : 'bg-background',
        className,
      )}
    >
      <div className="flex h-9 items-center gap-2 border-b border-border px-3">
        <span className="flex gap-1.5" aria-hidden="true">
          <span className="size-2 rounded-full bg-border-strong" />
          <span className="size-2 rounded-full bg-border-strong" />
          <span className="size-2 rounded-full bg-border-strong" />
        </span>
        <span className="ui-pill mx-auto items-center gap-0.5 p-0.5 text-2xs">
          <span className="rounded-xl bg-surface-raised px-2 py-0.5 text-foreground ring-1 ring-border ring-inset">
            {t('modeChat')}
          </span>
          <span className="px-2 py-0.5 text-foreground-muted">{t('modeCode')}</span>
          <span className="px-2 py-0.5 text-foreground-muted">{t('modeAgents')}</span>
        </span>
        <span className="w-10" aria-hidden="true" />
      </div>
      <div className="bg-background p-4 sm:p-5">{children}</div>
    </div>
  );
}

function PlanIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path
        d="M2.5 1.5h7v9l-3.5-2-3.5 2v-9Z"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}
