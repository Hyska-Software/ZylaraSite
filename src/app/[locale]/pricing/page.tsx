import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { AgentDropStage } from '@/components/agents/AgentDropStage';
import { PricingDownload } from '@/components/pricing/PricingDownload';
import { BreadcrumbJsonLd } from '@/components/seo/PageStructuredData';
import { CustomBusinessCard } from '@/components/pricing/CustomBusinessCard';
import { BusinessPlanner } from '@/components/pricing/BusinessPlanner';
import { CreditCalculator } from '@/components/pricing/CreditCalculator';
import { PricingComparison } from '@/components/pricing/PricingComparison';
import { PricingFaq } from '@/components/pricing/PricingFaq';
import { PricingFreePaid } from '@/components/pricing/PricingFreePaid';
import { PricingModeProvider } from '@/components/pricing/PricingModeContext';
import { PricingPlans } from '@/components/pricing/PricingPlans';
import { FaqJsonLd } from '@/components/seo/PageStructuredData';

import { routing } from '@/i18n/routing';
import { buildPageMetadata } from '@/lib/pageMeta';
import { pagePaths } from '@/lib/pages';
import { getLatestRelease } from '@/lib/releases';

type Props = { params: Promise<{ locale: string }> };

type Question = { question: string; answer: string };

const path = pagePaths.pricing;

/** A CTA e o rodapé leem a release publicada, então a página revalida junto. */
export const revalidate = 1800;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  return buildPageMetadata({ locale, path, namespace: 'PricingPage' });
}

export default async function PricingPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const t = await getTranslations('PricingPage');
  const faq = t.raw('faq') as Question[];
  const release = await getLatestRelease();
  const pages = await getTranslations('Pages');
  const links = [
    ['offers', t('offers.eyebrow')],
    ['calculator', t('calculator.eyebrow')],
    ['business', t('business.eyebrow')],
    ['compare', t('compare.eyebrow')],
    ['included', t('included.eyebrow')],
    ['pricing-faq', t('faqTitle')],
  ] as const;

  return (
    <>
      <SiteHeader />
      <main id="main" className="relative isolate overflow-clip">
        <AgentDropStage compact>
          <PricingModeProvider>
            <PricingPlans />
            <nav
              aria-label={t('quickNavLabel')}
              className="container-page text-foreground-muted flex flex-wrap items-center justify-center gap-2 pb-14 text-sm"
            >
              {links.map(([id, label]) => (
                <a
                  key={id}
                  href={`#${id}`}
                  className="ui-btn-capsule hover:text-accent-ink rounded-2xl px-4 py-2"
                >
                  {label}
                </a>
              ))}
            </nav>
            <CreditCalculator />
            <BusinessPlanner />
          </PricingModeProvider>
          <div className="container-page pb-16">
            <CustomBusinessCard />
          </div>
          <PricingComparison />
          <PricingFreePaid />
          <PricingFaq />
          <PricingDownload release={release} title={pages('ctaTitle')} />
        </AgentDropStage>
        <BreadcrumbJsonLd
          trail={[
            { name: pages('breadcrumbHome'), path: '/' },
            { name: t('eyebrow'), path },
          ]}
        />
        <FaqJsonLd items={faq} />
      </main>
      <SiteFooter />
    </>
  );
}
