import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { ReleaseNotes } from '@/components/changelog/ReleaseNotes';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { AgentIcon } from '@/components/agents/AgentIcon';
import { DocsToc } from '@/components/docs/DocsToc';
import { Link } from '@/i18n/navigation';
import { BreadcrumbJsonLd } from '@/components/seo/PageStructuredData';
import { Badge } from '@/components/ui/Badge';
import { ButtonLink, ExternalButtonLink } from '@/components/ui/Button';
import { routing } from '@/i18n/routing';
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
  const sectionNames = new Map([
    ['ADDED', t('added')],
    ['IMPROVED', t('improved')],
    ['CHANGED', t('changed')],
    ['FIXED', t('fixed')],
    ['REMOVED', t('removed')],
  ]);
  const parsed = parseMarkdownBlocks(release.body);
  // O GitHub também publica notas com todos os títulos em nível 3.
  const hasSections = parsed.some((block) => block.type === 'h2');
  const blocks = parsed.map((block) => {
    if (block.type !== 'h2' && block.type !== 'h3') return block;
    return {
      ...block,
      type: hasSections ? block.type : ('h2' as const),
      text: sectionNames.get(block.text.toUpperCase()) ?? block.text,
    };
  });
  const formatter = new Intl.DateTimeFormat(locale, { dateStyle: 'long' });
  const publishedLabel = release.publishedAt
    ? t('publishedOn', { date: formatter.format(new Date(release.publishedAt)) })
    : t('noDate');
  const isLatest = latestRelease.source === 'github' && latestRelease.tag === release.tag;
  const path = releaseNotesPath(release.tag);
  const headings = blocks.flatMap((block) =>
    block.type === 'h2' || block.type === 'h3' ? [{ id: block.id, title: block.text }] : [],
  );
  const pages = await getTranslations('Pages');
  const nav = await getTranslations('Nav');
  const history = await getReleaseHistory();
  const index = history.findIndex((item) => item.tag === release.tag);
  const older = index >= 0 ? history[index + 1] : undefined;
  const newer = index > 0 ? history[index - 1] : undefined;
  return (
    <>
      <SiteHeader />
      <main id="main" className="mx-auto max-w-[68rem] px-5 pt-9 pb-20 sm:px-10 md:pt-14">
        <nav
          aria-label={pages('breadcrumbLabel')}
          className="text-foreground-muted flex flex-wrap items-center gap-2 text-sm"
        >
          <Link href="/" className="hover:text-foreground">
            {pages('breadcrumbHome')}
          </Link>
          <span aria-hidden="true">/</span>
          <Link href="/changelog" className="hover:text-foreground">
            {t('eyebrow')}
          </Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page" className="text-foreground font-mono">
            {release.tag}
          </span>
        </nav>
        <BreadcrumbJsonLd
          trail={[
            { name: pages('breadcrumbHome'), path: '/' },
            { name: t('eyebrow'), path: '/changelog' },
            { name: release.tag, path },
          ]}
        />
        <header className="border-border my-8 flex flex-wrap items-center justify-between gap-5 border-b pb-8">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <AgentIcon id={isLatest ? 'launcher' : 'archivist'} size={48} />
              <h1 className="text-4xl tracking-[-0.05em] sm:text-5xl">{release.tag}</h1>
              {isLatest && (
                <Badge tone="success" dot>
                  {t('latestLabel')}
                </Badge>
              )}
            </div>
            <p className="text-foreground-muted mt-3 text-base">{publishedLabel}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <ExternalButtonLink href={release.notesUrl} variant="secondary">
              {t('viewOnGithub')}
              <span aria-hidden="true">↗</span>
            </ExternalButtonLink>
            {isLatest && <ButtonLink href="/download">{nav('download')}</ButtonLink>}
          </div>
        </header>
        <div className="grid gap-8 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-14">
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <DocsToc
              label={t('quickNavLabel')}
              items={headings}
              className="max-h-[60vh] overflow-y-auto max-lg:[&_ul]:flex-row max-lg:[&_ul]:flex-wrap"
            />
            <Link
              className="text-foreground-muted hover:text-accent-ink mt-6 hidden text-sm lg:inline-flex"
              href="/changelog"
            >
              ← {t('backToChangelog')}
            </Link>
          </aside>
          <article
            className="max-w-3xl min-w-0 [overflow-wrap:anywhere]"
            aria-label={t('changesTitle')}
          >
            {blocks.length > 0 ? (
              <ReleaseNotes blocks={blocks} copyLabel={t('copy')} copiedLabel={t('copied')} />
            ) : (
              <p className="text-foreground-muted">{t('notesUnavailable')}</p>
            )}
            <nav
              className="border-border text-accent-ink mt-10 flex flex-wrap items-center justify-between gap-4 border-t pt-6 text-sm"
              aria-label={pages('pageNavLabel')}
            >
              {older && (
                <Link href={releaseNotesPath(older.tag)} className="hover:underline">
                  ← {older.tag}
                </Link>
              )}
              <Link href="/changelog" className="text-foreground-muted hover:text-foreground">
                {t('backToChangelog')}
              </Link>
              {newer && (
                <Link href={releaseNotesPath(newer.tag)} className="hover:underline">
                  {newer.tag} →
                </Link>
              )}
            </nav>
          </article>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
