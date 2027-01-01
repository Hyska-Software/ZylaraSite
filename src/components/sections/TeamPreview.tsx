'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { AgentIcon } from '@/components/agents/AgentIcon';
import { Logo } from '@/components/brand/Logo';
import { cn } from '@/lib/cn';
import { HeroShot } from './HeroShot';

const channels = [
  { key: 'sales', lead: 'analyst', second: 'writer' },
  { key: 'design', lead: 'designer', second: 'writer' },
  { key: 'code', lead: 'coder', second: 'designer' },
] as const;
const team = ['analyst', 'designer', 'coder', 'writer'] as const;

export function TeamPreview() {
  const t = useTranslations('Demo');
  const [channel, setChannel] = useState<(typeof channels)[number]>(channels[0]);
  const { key: selected, lead, second } = channel;

  return (
    <div
      data-agent-collider
      role="group"
      aria-label={t('label')}
      className="bg-surface-raised shadow-float ring-border-strong mx-auto max-w-5xl rounded-3xl p-1.5 ring-1 ring-inset sm:p-2"
    >
      <div className="bg-surface ring-border overflow-hidden rounded-2xl ring-1 ring-inset">
        <div className="border-border relative flex h-12 items-center justify-between border-b px-4">
          <div aria-hidden="true" className="text-foreground-subtle flex gap-1.5">
            <span className="size-2.5 rounded-full bg-current" />
            <span className="size-2.5 rounded-full bg-current" />
            <span className="size-2.5 rounded-full bg-current" />
          </div>
          <div className="absolute left-1/2 flex -translate-x-1/2 items-center gap-2 text-sm font-medium">
            <Logo size={20} withWordmark={false} /> Zylara
          </div>
          <HeroShot />
        </div>
        <div className="grid md:grid-cols-[13rem_minmax(0,1fr)] lg:grid-cols-[15rem_minmax(0,1fr)]">
          <div className="p-2 md:p-4">
            <p className="text-foreground-muted hidden px-2 pb-2 text-xs font-medium md:block">
              {t('channels')}
            </p>
            <div role="group" aria-label={t('channels')} className="flex gap-1 md:flex-col">
              {channels.map((item) => (
                <button
                  type="button"
                  key={item.key}
                  aria-pressed={channel === item}
                  onClick={() => setChannel(item)}
                  className={cn(
                    'flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-1 rounded-xl px-1 text-xs font-medium transition-colors md:justify-start md:gap-2 md:px-3 md:text-sm',
                    channel === item
                      ? 'bg-accent-soft text-accent-ink'
                      : 'text-foreground-muted hover:bg-surface-hover hover:text-foreground',
                  )}
                >
                  <span aria-hidden="true" className="text-lg font-normal opacity-80">
                    #
                  </span>
                  {t(`${item.key}.name`)}
                </button>
              ))}
            </div>
            <p className="text-foreground-muted mt-6 hidden px-2 text-xs font-medium md:block">
              {t('team')}
            </p>
            <ul className="mt-3 hidden space-y-4 px-2 md:block">
              {team.map((id) => (
                <li key={id} className="flex items-center gap-2.5 text-sm font-medium">
                  <AgentIcon id={id} size={24} />
                  {t(id)}
                </li>
              ))}
            </ul>
          </div>
          <div className="bg-background min-w-0" aria-live="polite" aria-atomic="true">
            <div className="border-border hidden h-14 items-center gap-2 border-b px-6 text-base font-semibold md:flex">
              <span className="text-foreground-muted text-xl font-normal">#</span>
              {t(`${selected}.name`)}
              <span className="ml-auto flex gap-1.5">
                <AgentIcon id={lead} size={24} />
                <AgentIcon id={second} size={24} />
              </span>
            </div>
            <div className="space-y-6 p-4 sm:p-7 lg:px-10" key={selected}>
              <p className="bg-accent-soft text-foreground ring-accent/20 ml-auto w-fit max-w-[90%] rounded-2xl rounded-br-md px-4 py-2.5 text-sm ring-1 ring-inset sm:text-base">
                {t(`${selected}.prompt`)}
              </p>
              <div className="flex items-start gap-3">
                <AgentIcon id={lead} size={36} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{t(lead)}</p>
                  <p className="text-foreground-muted mt-1 text-sm sm:text-base">
                    {t(`${selected}.reply`)}
                  </p>
                  <div className="ui-well mt-3 flex max-w-md items-center gap-3 p-3">
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 20 20"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      strokeLinejoin="round"
                      aria-hidden="true"
                      className="text-accent shrink-0"
                    >
                      <path d="M4 2h8l4 4v12H4zM11 2v5h5M7 10h6m-6 3h4" />
                    </svg>
                    <span className="min-w-0 truncate font-mono text-xs">
                      {t(`${selected}.file`)}
                    </span>
                    <svg
                      viewBox="0 0 16 16"
                      width="16"
                      height="16"
                      fill="none"
                      aria-hidden="true"
                      className="text-success ml-auto shrink-0"
                    >
                      <path
                        d="m3 8 3 3 7-7"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <AgentIcon id={second} size={36} />
                <div>
                  <p className="text-sm font-semibold">{t(second)}</p>
                  <p className="text-foreground-muted mt-1 text-sm sm:text-base">
                    {t(`${selected}.followup`)}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
