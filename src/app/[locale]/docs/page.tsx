import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { DocsArticle } from '@/components/docs/DocsArticle';
import { DocsWelcome } from '@/components/docs/DocsWelcome';
import { docsChrome } from '@/content/docs/chrome';
import { routing } from '@/i18n/routing';
import { docsGroups, docsIndexSlug, docsNeighbours, docsToc } from '@/lib/docs';
import { getDocsData } from '@/lib/docsContent';
import { buildDocsMetadata } from '@/lib/docsMeta';
import { getLatestRelease } from '@/lib/releases';

type Props = { params: Promise<{ locale: string }> };

/** A versão publicada vem do GitHub: mesma janela de 30 min das outras páginas. */
export const revalidate = 1800;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  return buildDocsMetadata({ locale, slug: docsIndexSlug });
}

/**
 * Entrada da documentação (`/docs`).
 *
 * É o `index.md` do acervo: a página que responde "o que é, como começo, onde
 * clico depois". O corpo vem de `DocsArticle`, o mesmo renderer das demais — a
 * rota só resolve idioma, página e vizinhos.
 */
export default async function DocsEntryPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const data = getDocsData(locale);
  const page = data.pages[docsIndexSlug];
  if (!page) notFound();

  const { previous, next } = docsNeighbours(data, page.slug);
  const release = page.blocks.some((block) => block.type === 'slot')
    ? await getLatestRelease()
    : null;

  return (
    <>
      <DocsWelcome title={docsChrome(locale).nav} groups={docsGroups(data)} />
      <DocsArticle
        page={page}
        toc={docsToc(page)}
        chrome={docsChrome(locale)}
        release={release}
        previous={previous}
        next={next}
      />
    </>
  );
}
