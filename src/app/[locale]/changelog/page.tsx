import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { ReleaseList } from '@/components/changelog/ReleaseList';
import { VersionTrail } from '@/components/changelog/VersionTrail';
import { AgentIcon } from '@/components/agents/AgentIcon';
import { BreadcrumbJsonLd } from '@/components/seo/PageStructuredData';
import { Link } from '@/i18n/navigation';
import { inlineText, parseMarkdownBlocks } from '@/lib/docsMarkdown';
import { routing } from '@/i18n/routing';
import { buildPageMetadata } from '@/lib/pageMeta';
import { pagePaths } from '@/lib/pages';
import { getReleaseHistory, releaseNotesPath } from '@/lib/releases';

type Props = { params: Promise<{ locale: string }> };

const path = pagePaths.changelog;

/** A lista vem do GitHub, então a página revalida junto do release. */
export const revalidate = 1800;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  return buildPageMetadata({ locale, path, namespace: 'ChangelogPage' });
}

/** Use os títulos em negrito das notas sem enviar o Markdown completo ao cliente. */
function releaseTopics(body: string) {
  const topics: string[] = [];
  let summary = '';
  for (const block of parseMarkdownBlocks(body)) {
    if (block.type === 'p' && !summary) summary = inlineText(block.content);
    if (block.type !== 'list') continue;
    for (const item of block.list.items) {
      const first = item.content[0];
      const title = first?.t === 'strong' ? inlineText(first.c) : inlineText(item.content);
      const text = title.trim().replace(/[:：]$/, '');
      if (text) topics.push(text);
    }
  }
  return [...new Set(topics.length ? topics : summary ? [summary] : [])].map((text) =>
    text.length > 155 ? text.slice(0, 152) + '…' : text,
  );
}

/** Página de changelog: lista as versões estáveis publicadas no GitHub. */
export default async function ChangelogPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const t = await getTranslations('ChangelogPage');
  const history = await getReleaseHistory();
  const pages = await getTranslations('Pages');
  const formatter = new Intl.DateTimeFormat(locale, { dateStyle: 'long' });
  const entries = history.map((item) => ({
    tag: item.tag,
    href: releaseNotesPath(item.tag),
    publishedAt: item.publishedAt,
    date: item.publishedAt ? formatter.format(new Date(item.publishedAt)) : t('noDate'),
    topics: releaseTopics(item.body),
  }));
  const fallback = history.length === 1 && history[0]?.publishedAt === null;
  return (
    <>
      <SiteHeader />
      <main id="main" className="mx-auto w-full max-w-[68rem] px-5 pt-10 md:px-10 md:pt-14">
        <header className="flex items-center justify-between gap-8">
          <div>
            <nav
              aria-label={pages('breadcrumbLabel')}
              className="text-foreground-muted flex items-center gap-2 text-sm"
            >
              <Link href="/" className="hover:text-foreground">
                {pages('breadcrumbHome')}
              </Link>
              <span aria-hidden="true">/</span>
              <span aria-current="page">{t('eyebrow')}</span>
              <span className="ml-auto lg:hidden">
                <AgentIcon id="launcher" size={36} />
              </span>
            </nav>
            <h1 className="mt-6 text-4xl tracking-[-0.045em] sm:text-6xl">{t('title')}</h1>
            <p className="text-foreground-muted mt-4 max-w-lg sm:text-lg">{t('subtitle')}</p>
          </div>
          <VersionTrail />
        </header>
        <ReleaseList entries={entries} fallback={fallback} />
        <BreadcrumbJsonLd
          trail={[
            { name: pages('breadcrumbHome'), path: '/' },
            { name: t('eyebrow'), path },
          ]}
        />
      </main>
      <SiteFooter />
    </>
  );
}
