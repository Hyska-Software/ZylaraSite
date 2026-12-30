import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { PageCta } from '@/components/pages/PageCta';
import { PageHero } from '@/components/pages/PageHero';
import { PageNav } from '@/components/pages/PageNav';
import { Badge } from '@/components/ui/Badge';
import { ButtonLink } from '@/components/ui/Button';
import { DownloadCta } from '@/components/ui/DownloadCta';
import { routing, type Locale } from '@/i18n/routing';
import { buildPageMetadata } from '@/lib/pageMeta';
import { pagePaths } from '@/lib/pages';
import { getLatestRelease, getReleaseHistory, releaseNotesPath } from '@/lib/releases';
import { site } from '@/lib/site';

type Props = { params: Promise<{ locale: string }> };

const path = pagePaths.changelog;

/** A lista e a CTA leem o GitHub, então a página revalida junto do release. */
export const revalidate = 1800;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  return buildPageMetadata({ locale, path, namespace: 'ChangelogPage' });
}

function dateLocale(locale: Locale) {
  if (locale === 'pt-BR') return 'pt-BR';
  if (locale === 'zh-CN') return 'zh-CN';
  return 'en';
}

/** Página de changelog: lista as versões estáveis publicadas no GitHub. */
export default async function ChangelogPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const t = await getTranslations('ChangelogPage');
  const history = await getReleaseHistory();
  const release = await getLatestRelease();
  const formatter = new Intl.DateTimeFormat(dateLocale(locale), { dateStyle: 'long' });
  const usingFallback = history.length === 1 && history[0]?.publishedAt === null;

  return (
    <>
      <SiteHeader />

      <main id="main">
        <PageHero
          eyebrow={t('eyebrow')}
          title={t('title')}
          subtitle={t('subtitle')}
          crumb={t('eyebrow')}
          path={path}
          actions={<DownloadCta release={release} />}
        />

        <section aria-label={t('title')} className="pb-4 md:pb-8">
          <div className="container-page">
            {usingFallback ? (
              <p className="mb-6 max-w-2xl text-xs text-foreground-muted">{t('fallbackNote')}</p>
            ) : null}

            <ol className="flex flex-col gap-3">
              {history.map((item, index) => (
                <li key={item.tag}>
                  <article className="ui-card flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between md:p-6">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                      <h2 className="font-mono text-xl tracking-tight text-foreground">
                        {item.tag}
                      </h2>
                      {index === 0 ? <Badge tone="success">{t('latestLabel')}</Badge> : null}
                      <span className="text-xs text-foreground-muted">
                        {item.publishedAt
                          ? formatter.format(new Date(item.publishedAt))
                          : t('noDate')}
                      </span>
                    </div>

                    <ButtonLink
                      href={releaseNotesPath(item.tag)}
                      variant="secondary"
                      size="md"
                      className="w-fit shrink-0"
                    >
                      {t('releaseNotes')}
                    </ButtonLink>
                  </article>
                </li>
              ))}
            </ol>

            <p className="mt-6 text-xs text-foreground-muted">
              <a
                href={site.releasesUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="underline underline-offset-2 transition-colors duration-150 hover:text-foreground"
              >
                {t('allReleases')}
              </a>
            </p>
          </div>
        </section>

        <PageNav current="changelog" />
        <PageCta release={release} />
      </main>

      <SiteFooter />
    </>
  );
}
