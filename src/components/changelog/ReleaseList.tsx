'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { AgentIcon } from '@/components/agents/AgentIcon';
import { Badge } from '@/components/ui/Badge';
import { ButtonLink } from '@/components/ui/Button';
import { site } from '@/lib/site';
import { cn } from '@/lib/cn';

type Entry = {
  tag: string;
  date: string;
  publishedAt: string | null;
  href: string;
  topics: string[];
};

export function ReleaseList({ entries, fallback }: { entries: Entry[]; fallback: boolean }) {
  const t = useTranslations('ChangelogPage');
  const nav = useTranslations('Nav');
  const [query, setQuery] = useState('');
  const term = query.trim().toLowerCase();
  const filtered = entries.filter(({ tag, date, topics }) =>
    [tag, date, ...topics].some((value) => value.toLowerCase().includes(term)),
  );

  return (
    <section aria-label={t('title')} className="mt-8 pb-20">
      <div className="border-border flex flex-wrap items-center justify-between gap-4 border-b pb-6">
        <label className="ui-field text-foreground-muted flex h-12 w-full items-center gap-3 px-4 sm:w-96">
          <svg
            width="18"
            height="18"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            aria-hidden="true"
          >
            <circle cx="8.5" cy="8.5" r="6" />
            <path d="m13 13 4.5 4.5" strokeLinecap="round" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label={t('search')}
            placeholder={t('search')}
            className="text-foreground placeholder:text-foreground-muted min-w-0 flex-1 bg-transparent text-base outline-none"
          />
        </label>
        <a
          href={site.releasesUrl}
          target="_blank"
          rel="noreferrer noopener"
          className="text-foreground-muted hover:text-foreground flex items-center gap-2 text-sm"
        >
          {t('allReleases')}
          <span aria-hidden="true">↗</span>
        </a>
      </div>
      {fallback && <p className="text-foreground-muted mt-6">{t('fallbackNote')}</p>}
      <p
        role="status"
        className={filtered.length ? 'sr-only' : 'text-foreground-muted py-14 text-center'}
      >
        {filtered.length ? t('results', { count: filtered.length }) : t('empty')}
      </p>
      <ol>
        {filtered.map((entry) => {
          const latest = entry === entries[0] && !fallback;
          const topics =
            term &&
            !entry.tag.toLowerCase().includes(term) &&
            !entry.date.toLowerCase().includes(term)
              ? entry.topics.filter((topic) => topic.toLowerCase().includes(term))
              : entry.topics;
          return (
            <li
              key={entry.tag}
              className="group border-border relative grid gap-4 border-b py-7 pl-8 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-10 sm:py-9 sm:pl-12"
            >
              <span
                aria-hidden="true"
                className="bg-border-strong absolute inset-y-0 left-2 w-px group-first:top-11 group-last:bottom-[calc(100%-2.75rem)]"
              />
              <span
                aria-hidden="true"
                className={cn(
                  'bg-background absolute top-9 left-0 size-4 rounded-full ring-2 ring-inset sm:top-10',
                  latest ? 'ring-accent bg-accent-soft' : 'ring-border-strong',
                )}
              >
                {latest && <span className="bg-accent absolute inset-1 rounded-full" />}
              </span>
              <div>
                <h2 className="flex flex-wrap items-center gap-2 font-mono text-xl tracking-tighter">
                  <Link href={entry.href} className="hover:text-accent-ink">
                    {entry.tag}
                  </Link>
                  {latest && (
                    <Badge tone="success" className="font-sans">
                      {t('latestLabel')}
                    </Badge>
                  )}
                </h2>
                <time
                  dateTime={entry.publishedAt ?? undefined}
                  className="text-foreground-muted mt-1 block text-sm"
                >
                  {entry.date}
                </time>
              </div>
              <div className={cn('min-w-0', latest && 'ui-card p-5 sm:p-7')}>
                {latest && (
                  <div className="mb-5 flex items-center gap-3">
                    <AgentIcon id="launcher" size={36} />
                    <h3 className="text-lg font-semibold">{t('changesTitle')}</h3>
                  </div>
                )}
                {topics.length > 0 && (
                  <ul className="text-foreground/90 mb-4 space-y-2 text-base [overflow-wrap:anywhere]">
                    {topics.slice(0, latest ? 4 : 2).map((topic, index) => (
                      <li className="flex items-baseline gap-3" key={index}>
                        <span
                          aria-hidden="true"
                          className="bg-accent size-1.5 shrink-0 translate-y-[-2px]"
                        />
                        {topic}
                      </li>
                    ))}
                  </ul>
                )}
                <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                  <Link
                    href={entry.href}
                    className="text-accent-ink inline-flex min-h-9 items-center gap-2 text-sm font-medium hover:underline"
                  >
                    {t('releaseNotes')}
                    <span aria-hidden="true">→</span>
                  </Link>
                  {latest && (
                    <ButtonLink href="/download" variant="secondary">
                      {nav('download')}
                    </ButtonLink>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
