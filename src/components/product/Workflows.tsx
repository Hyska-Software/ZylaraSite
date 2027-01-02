import type { ReactNode } from 'react';
import { getTranslations } from 'next-intl/server';
import { AgentIcon } from '@/components/agents/AgentIcon';
import { CheckIcon } from '@/components/pages/PageIcons';
import { Badge } from '@/components/ui/Badge';
import type { AgentIconId } from '@/lib/agentIcons';
import { cn } from '@/lib/cn';

type Schedule = { when: string; task: string; agent: string };
type Message = { author: string; text: string };

const SCHEDULE_ICONS: AgentIconId[] = ['ops', 'researcher', 'analyst', 'writer'];

/** Autor de cada mensagem do canal de exemplo; `null` é a pessoa. */
const CHAT_ICONS: (AgentIconId | null)[] = [null, 'assistant', 'researcher', 'reviewer'];

/** Rotinas e canais lado a lado: o trabalho que roda sozinho e o que roda em time. */
export async function Workflows() {
  const t = await getTranslations('ProductPage.sections');
  const schedule = t.raw('routines.schedule') as Schedule[];
  const chat = t.raw('channels.chat') as Message[];

  return (
    <div className="container-page grid gap-4 py-16 md:py-24 lg:grid-cols-2">
      <Panel
        id="routines"
        title={t('routines.title')}
        subtitle={t('routines.subtitle')}
        points={t.raw('routines.points') as string[]}
        mockTitle={t('routines.mockTitle')}
        badge={t('routines.example')}
      >
        <ol className="flex flex-col">
          {schedule.map((item, index) => (
            <li
              key={item.task}
              className="border-border flex items-center gap-3 border-b py-3 last:border-b-0"
            >
              <span className="text-accent-ink w-16 shrink-0 font-mono text-xs tabular-nums">
                {item.when}
              </span>
              <AgentIcon id={SCHEDULE_ICONS[index] ?? 'ops'} size={36} />
              <span className="min-w-0">
                <span className="text-foreground block text-sm">{item.task}</span>
                <span className="text-foreground-muted block text-xs">{item.agent}</span>
              </span>
            </li>
          ))}
        </ol>
      </Panel>

      <Panel
        id="channels"
        title={t('channels.title')}
        subtitle={t('channels.subtitle')}
        points={t.raw('channels.points') as string[]}
        mockTitle={t('channels.mockTitle')}
        badge={t('channels.example')}
      >
        <ul className="flex flex-col gap-3 py-3">
          {chat.map((message, index) => {
            const icon = CHAT_ICONS[index];
            return (
              <li
                key={message.text}
                className={cn('flex items-start gap-2.5', !icon && 'justify-end')}
              >
                {icon ? <AgentIcon id={icon} size={24} className="mt-1" /> : null}
                <div
                  className={cn(
                    'max-w-[85%] rounded-2xl px-3 py-2 text-sm',
                    icon
                      ? 'ui-well rounded-tl-md'
                      : 'bg-user-bubble ring-border rounded-tr-md ring-1 ring-inset',
                  )}
                >
                  <span className={cn('block text-xs', icon ? 'text-accent-ink' : 'sr-only')}>
                    {message.author}
                  </span>
                  {message.text}
                </div>
              </li>
            );
          })}
        </ul>
      </Panel>
    </div>
  );
}

function Panel({
  id,
  title,
  subtitle,
  points,
  mockTitle,
  badge,
  children,
}: {
  id: string;
  title: string;
  subtitle: string;
  points: string[];
  mockTitle: string;
  badge: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      data-agent-collider
      className="bg-surface flex min-w-0 scroll-mt-24 flex-col rounded-3xl p-5 sm:p-8"
    >
      <h2 id={`${id}-title`} className="text-2xl tracking-tighter sm:text-3xl">
        {title}
      </h2>
      <p className="text-foreground-muted mt-3">{subtitle}</p>

      <div className="ui-mockup mt-6 px-4">
        <div className="border-border flex items-center justify-between gap-2 border-b py-3">
          <span className="text-foreground text-xs font-medium">{mockTitle}</span>
          <Badge>{badge}</Badge>
        </div>
        {children}
      </div>

      <ul className="mt-auto flex flex-col gap-2 pt-6">
        {points.map((point) => (
          <li key={point} className="text-foreground-muted flex items-start gap-2 text-sm">
            <CheckIcon />
            <span>{point}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
