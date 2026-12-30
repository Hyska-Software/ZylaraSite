import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { ReleaseNotes } from '@/components/changelog/ReleaseNotes';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { PageCta } from '@/components/pages/PageCta';
import { PageHero } from '@/components/pages/PageHero';
import { Badge } from '@/components/ui/Badge';
import { ButtonLink, ExternalButtonLink } from '@/components/ui/Button';
import { routing, type Locale } from '@/i18n/routing';
import { parseMarkdownBlocks } from '@/lib/docsMarkdown';
import { buildPageMetadata } from '@/lib/pageMeta';
import {
  getLatestRelease,
  getReleaseByTag,
  getReleaseHistory,
  releaseNotesPath,
} from '@/lib/releases';

type Props = { params: Promise<{ locale: string; tag: string }> };

/** As notas vêm do GitHub e seguem a mesma janela de revalidação do changelog. */
export const revalidate = 1800;

/**
 * Pré-renderiza as versões que o histórico conhece no build. Versões novas
 * (ou mais antigas que as 20 da lista) continuam sob demanda via ISR.
 */
export async function generateStaticParams() {
  const history = await getReleaseHistory();
  const usingFallback = history.length === 1 && history[0]?.publishedAt === null;
  if (usingFallback) return [];
  return history.map((item) => ({ tag: item.tag }));
}

function dateLocale(locale: Locale) {
  if (locale === 'pt-BR') return 'pt-BR';
  if (locale === 'zh-CN') return 'zh-CN';
  return 'en';
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, tag } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  const release = await getReleaseByTag(tag);
  if (!release) notFound();

  const t = await getTranslations({ locale, namespace: 'ChangelogPage' });

  return buildPageMetadata({
    locale,
    path: releaseNotesPath(release.tag),
    namespace: 'ChangelogPage',
    title: t('releaseMetaTitle', { version: release.tag }),
    description: t('releaseMetaDescription', { version: release.tag }),
  });
}

/**
 * Detalhe de uma versão: renderiza na interface o Markdown das notas que o
 * GitHub publica no corpo da release, sem mandar o visitante para fora do site.
 */
export default async function ChangelogReleasePage({ params }: Props) {
  const { locale, tag } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const release = await getReleaseByTag(tag);
  if (!release) notFound();

  const t = await getTranslations('ChangelogPage');
  const latestRelease = await getLatestRelease();
  const blocks = parseMarkdownBlocks(release.body);
  const formatter = new Intl.DateTimeFormat(dateLocale(locale), { dateStyle: 'long' });
  const publishedLabel = release.publishedAt
    ? t('publishedOn', { date: formatter.format(new Date(release.publishedAt)) })
    : t('noDate');
  const isLatest = latestRelease.source === 'github' && latestRelease.tag === release.tag;
  const path = releaseNotesPath(release.tag);
  const headings = blocks.flatMap((block) =>
    block.type === 'h2' || block.type === 'h3' ? [{ href: `#${block.id}`, label: block.text }] : [],
  );

  return (
    <>
      <SiteHeader />

      <main id="main">
        <PageHero
          eyebrow={t('eyebrow')}
          title={release.tag}
          subtitle={publishedLabel}
          crumb={release.tag}
          parentCrumb={{ href: '/changelog', label: t('eyebrow') }}
          path={path}
          actions={
            <>
              <ButtonLink href="/changelog" variant="secondary" size="md">
                {t('backToChangelog')}
              </ButtonLink>
              {isLatest ? <Badge tone="success">{t('latestLabel')}</Badge> : null}
            </>
          }
          quickNav={
            headings.length > 1 ? { label: t('quickNavLabel'), items: headings } : undefined
          }
        />

        <section aria-label={t('changesTitle')} className="pb-16 md:pb-20">
          <div className="container-page">
            <article className="ui-card mx-auto flex max-w-3xl flex-col gap-6 p-6 md:p-10">
              <h2 className="text-xl font-semibold tracking-tight text-foreground">
                {t('changesTitle')}
              </h2>

              {blocks.length > 0 ? (
                <ReleaseNotes
                  blocks={blocks}
                  copyLabel={t('copy')}
                  copiedLabel={t('copied')}
                />
              ) : (
                <div className="flex flex-col items-start gap-4">
                  <p className="text-base text-foreground-muted">{t('notesUnavailable')}</p>
                  <ExternalButtonLink href={release.notesUrl} variant="secondary" size="md">
                    {t('viewOnGithub')}
                  </ExternalButtonLink>
                </div>
              )}
            </article>

            <div className="mx-auto mt-6 flex max-w-3xl">
              <ButtonLink href="/changelog" variant="ghost" size="sm">
                {t('backToChangelog')}
              </ButtonLink>
            </div>
          </div>
        </section>

        <PageCta release={latestRelease} />
      </main>

      <SiteFooter />
    </>
  );
}
