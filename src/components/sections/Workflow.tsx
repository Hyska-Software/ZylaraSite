import { getTranslations } from 'next-intl/server';
import { AgentBadge } from '@/components/agents/AgentIcon';
import { ScrollAgent } from '@/components/agents/ScrollAgent';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { DiffFragment, PermissionFragment, PlanFragment } from '@/components/sections/fragments';
import type { AgentIconId } from '@/lib/agentIcons';

type Step = { number: string; title: string; description: string; detail: string };

const STEP_ICONS: readonly AgentIconId[] = ['architect', 'guardian', 'reviewer'];

/**
 * Workflow em linha do tempo: plano → permissão → diff.
 *
 * Cada passo carrega o artefato que ele produz, então a seção deixa de ser três
 * cartões soltos e passa a mostrar a mesma tarefa atravessando o app. O texto
 * auxiliar (`detail`) usa `foreground-muted`: é conteúdo, não legenda
 * decorativa.
 */
export async function Workflow() {
  const t = await getTranslations('Workflow');
  const steps = t.raw('steps') as Step[];

  return (
    <section
      id="workflow"
      aria-labelledby="workflow-title"
      className="scroll-mt-24 bg-surface py-20 md:py-28"
    >
      <div className="container-page relative">
        <ScrollAgent id="archivist" size={48} className="top-14 right-0 hidden xl:block" />

        <SectionHeading
          eyebrow={t('eyebrow')}
          title={t('title')}
          subtitle={t('subtitle')}
          id="workflow-title"
        />

        {/* Sem JS todas as etapas aparecem: é uma lista normal, não um carrossel. */}
        <ol className="mt-12 grid gap-3 md:grid-cols-3">
          {steps.map((step, index) => (
            <li key={step.number} className="relative flex">
              {index < steps.length - 1 ? (
                <span
                  aria-hidden="true"
                  className="absolute top-12 -right-3 hidden h-px w-3 bg-border-strong md:block"
                />
              ) : null}

              <article
                data-agent-collider={index === 1 ? undefined : true}
                className="ui-card group flex w-full flex-col gap-4 p-6"
              >
                <div className="flex items-center gap-3">
                  <span className="ui-well inline-flex size-8 shrink-0 items-center justify-center font-mono text-2xs text-foreground-muted">
                    {step.number}
                  </span>
                  <h3 className="text-lg font-medium text-foreground">{step.title}</h3>
                  <AgentBadge
                    id={STEP_ICONS[index] ?? 'planner'}
                    size={24}
                    className="ml-auto"
                  />
                </div>

                <p className="text-sm text-foreground-muted">{step.description}</p>

                <div className="mt-auto flex flex-col gap-3">
                  <StepArtifact index={index} />
                  <p className="border-t border-border pt-4 text-xs text-foreground-muted">
                    {step.detail}
                  </p>
                </div>
              </article>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function StepArtifact({ index }: { index: number }) {
  if (index === 1) return <PermissionFragment decorative />;
  if (index === 2) return <DiffFragment decorative />;
  return <PlanFragment decorative />;
}
