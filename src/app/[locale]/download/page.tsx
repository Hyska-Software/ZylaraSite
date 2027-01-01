import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { DownloadConsole } from '@/components/download/DownloadConsole';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { AgentIcon } from '@/components/agents/AgentIcon';
import { AgentDropStage } from '@/components/agents/AgentDropStage';
import { HeroAgentCloud } from '@/components/agents/HeroAgentCloud';
import { HeroLandscape } from '@/components/sections/HeroLandscape';
import { Link } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';
import { languageAlternates, localizedPath, ogAlternateLocales, ogLocale } from '@/lib/locale';
import { getLatestRelease, releaseNotesPath } from '@/lib/releases';

import { absoluteUrl } from '@/lib/url';

type Props = { params: Promise<{ locale: string }> };

type Highlight = { title: string; description: string };

/** A versão publicada muda sem deploy: revalida a página a cada 30 min. */
export const revalidate = 1800;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  const t = await getTranslations({ locale, namespace: 'DownloadPage' });
  const path = localizedPath(locale, '/download');

  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    alternates: {
      canonical: path,
      languages: languageAlternates('/download'),
    },
    openGraph: {
      type: 'website',
      siteName: 'Zylara',
      title: t('metaTitle'),
      description: t('metaDescription'),
      url: absoluteUrl(path),
      locale: ogLocale(locale),
      alternateLocale: ogAlternateLocales(locale),
    },
  };
}

export default async function DownloadPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const t = await getTranslations('DownloadPage');
  const highlights = t.raw('highlights') as Highlight[];
  const release = await getLatestRelease();

  const guides = ['first-steps', 'data-and-privacy', 'permissions-and-approvals'];
  const icons = ['assistant', 'archivist', 'guardian'] as const;
  return (
    <>
      <SiteHeader />
      <main id="main" className="relative isolate overflow-clip">
        <AgentDropStage compact>
          <header className="relative pt-20 pb-20 text-center sm:pb-24 lg:pt-14">
            <HeroLandscape compact />
            <HeroAgentCloud compact />
            <div className="container-page relative flex flex-col items-center">
              <Link
                href={releaseNotesPath(release.tag)}
                className="ui-pill text-foreground-muted hover:text-foreground inline-flex items-center gap-2 px-3 py-1.5 text-xs"
              >
                <span className="bg-accent size-1.5 rounded-full" />
                <span className="text-foreground font-mono">{release.tag}</span>
                {t('releaseNotes')}
                <span aria-hidden="true">›</span>
              </Link>
              <h1 className="mt-5 text-4xl font-semibold tracking-[-0.045em] sm:text-6xl">
                {t('title')}
              </h1>
              <p className="text-foreground-muted mt-4 max-w-md text-balance sm:text-lg">
                {t('subtitle')}
              </p>
            </div>
          </header>
          <section className="relative mx-auto w-full max-w-5xl px-4 pb-20 sm:px-8">
            <h2 className="sr-only">{t('chooseTitle')}</h2>
            <DownloadConsole release={release} />
            <div className="text-foreground-muted mt-7 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-sm">
              <Link href="/docs/installation" className="hover:text-accent-ink">
                {t('guide')}
              </Link>
              <Link href="/changelog" className="hover:text-accent-ink">
                {t('allReleases')}
              </Link>
            </div>
          </section>
          <div className="container-page grid gap-8 pb-20 md:grid-cols-3 md:gap-10">
            {highlights.map((highlight, index) => (
              <Link
                data-agent-collider
                key={highlight.title}
                href={`/docs/${guides[index]}`}
                className="group border-border hover:border-accent border-t pt-6"
              >
                <AgentIcon id={icons[index] ?? 'assistant'} size={36} />
                <h2 className="group-hover:text-accent-ink mt-4 flex items-center justify-between gap-2 text-lg font-medium">
                  {highlight.title}
                  <span aria-hidden="true" className="text-foreground-muted">
                    ↗
                  </span>
                </h2>
                <p className="text-foreground-muted mt-2">{highlight.description}</p>
              </Link>
            ))}
          </div>
        </AgentDropStage>
      </main>
      <SiteFooter />
    </>
  );
}
