import type { ReactNode } from 'react';
import { hasLocale } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { docsChrome } from '@/content/docs/chrome';
import { DocsMobileNav, DocsSidebar } from '@/components/docs/DocsSidebar';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SearchTrigger } from '@/components/search/SearchTrigger';
import { routing } from '@/i18n/routing';
import { docsGroups } from '@/lib/docs';
import { getDocsData } from '@/lib/docsContent';
import { site } from '@/lib/site';

type Props = {
  children: ReactNode;
  params: Promise<{ locale: string }>;
};

/** Navegação persistente. Grupos e links seguem o acervo do idioma ativo. */
export default async function DocsLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const data = getDocsData(locale);
  const chrome = docsChrome(locale);
  const groups = docsGroups(data);

  return (
    <>
      <SiteHeader />

      <main id="main" className="mx-auto w-full max-w-[94rem] px-5 md:px-8">
        <div className="grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-10 xl:gap-14">
          <DocsSidebar groups={groups} chrome={chrome} repoUrl={site.repoUrl} />

          <div className="min-w-0">
            <div className="border-border bg-background sticky top-16 z-20 flex items-center gap-2 border-b py-3 lg:hidden">
              <DocsMobileNav groups={groups} chrome={chrome} />
              <SearchTrigger variant="docs" className="min-w-0 flex-1" />
            </div>

            <div className="pt-6 lg:pt-8">{children}</div>
          </div>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
