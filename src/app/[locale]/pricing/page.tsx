import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { AgentBadge } from '@/components/agents/AgentIcon';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { PageCta } from '@/components/pages/PageCta';
import { PageHero } from '@/components/pages/PageHero';
import { PageNav } from '@/components/pages/PageNav';
import { PageSection } from '@/components/pages/PageSection';
import { BusinessPlanner } from '@/components/pricing/BusinessPlanner';
import { CreditCalculator } from '@/components/pricing/CreditCalculator';
import { PricingComparison } from '@/components/pricing/PricingComparison';
import { PricingFaq } from '@/components/pricing/PricingFaq';
import { PricingModeProvider } from '@/components/pricing/PricingModeContext';
import { PricingPlans } from '@/components/pricing/PricingPlans';
import { FaqJsonLd } from '@/components/seo/PageStructuredData';
import { buttonClassName } from '@/components/ui/Button';
import { DownloadCta } from '@/components/ui/DownloadCta';
import { routing } from '@/i18n/routing';
import type { AgentIconId } from '@/lib/agentIcons';
import { buildPageMetadata } from '@/lib/pageMeta';
import { pagePaths } from '@/lib/pages';
import { getLatestRelease } from '@/lib/releases';

type Props = { params: Promise<{ locale: string }> };

type Included = {
  eyebrow: string;
  title: string;
  subtitle: string;
  items: string[];
};

type Paid = {
  eyebrow: string;
  title: string;
  subtitle: string;
  items: { title: string; description: string }[];
};

type Question = { question: string; answer: string };

const INCLUDED_ICONS: readonly AgentIconId[] = [
  'assistant',
  'ops',
  'planner',
  'engineer',
  'cloud',
  'launcher',
  'archivist',
  'guardian',
];

const PAID_ICONS: readonly AgentIconId[] = ['cloud', 'archivist', 'guardian', 'coder'];

const path = pagePaths.pricing;

/** A CTA e o rodapé leem a release publicada, então a página revalida junto. */
export const revalidate = 1800;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  return buildPageMetadata({ locale, path, namespace: 'PricingPage' });
}

/**
 * Página de preços: planos individuais com toggle avulso/mensal, simulador do
 * Business com roster de agentes, comparador, calculadora de créditos,
 * inclusos no app grátis, custos pagos à parte e FAQ.
 */
export default async function PricingPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const t = await getTranslations('PricingPage');
  const included = t.raw('included') as Included;
  const paid = t.raw('paid') as Paid;
  const faq = t.raw('faq') as Question[];
  const offers = t.raw('offers') as { eyebrow: string };
  const business = t.raw('business') as { eyebrow: string };
  const compare = t.raw('compare') as { eyebrow: string };
  const calculator = t.raw('calculator') as { eyebrow: string };
  const release = await getLatestRelease();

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
          actions={
            <>
              <DownloadCta release={release} />
              <a
                href="#offers"
                className={buttonClassName({ variant: 'secondary', size: 'lg' })}
              >
                {t('heroPlansCta')}
              </a>
            </>
          }
          quickNav={{
            label: t('quickNavLabel'),
            items: [
              { href: '#offers', label: offers.eyebrow },
              { href: '#business', label: business.eyebrow },
              { href: '#compare', label: compare.eyebrow },
              { href: '#calculator', label: calculator.eyebrow },
              { href: '#included', label: included.eyebrow },
              { href: '#paid', label: paid.eyebrow },
              { href: '#pricing-faq', label: t('faqTitle') },
            ],
          }}
        />

        <PricingModeProvider>
          <PricingPlans />
          <BusinessPlanner />
        </PricingModeProvider>
        <PricingComparison />
        <CreditCalculator />

        <PageSection
          id="included"
          eyebrow={included.eyebrow}
          title={included.title}
          subtitle={included.subtitle}
          tone="surface"
        >
          <ul className="grid gap-3 md:grid-cols-2">
            {included.items.map((item, index) => (
              <li
                key={item}
                data-agent-collider
                className="ui-card ui-card-interactive group flex items-start gap-3 p-4"
              >
                <AgentBadge
                  id={INCLUDED_ICONS[index % INCLUDED_ICONS.length] ?? 'assistant'}
                  size={24}
                />
                <span className="text-sm text-foreground-muted">{item}</span>
              </li>
            ))}
          </ul>
        </PageSection>

        <PageSection
          id="paid"
          eyebrow={paid.eyebrow}
          title={paid.title}
          subtitle={paid.subtitle}
        >
          <ul className="grid gap-3 md:grid-cols-2">
            {paid.items.map((item, index) => (
              <li
                key={item.title}
                data-agent-collider
                className="ui-card ui-card-interactive group flex flex-col gap-2 p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-base font-medium text-foreground">{item.title}</h3>
                  <AgentBadge id={PAID_ICONS[index % PAID_ICONS.length] ?? 'cloud'} size={24} />
                </div>
                <p className="text-sm text-foreground-muted">{item.description}</p>
              </li>
            ))}
          </ul>
        </PageSection>

        <PageSection
          id="pricing-faq"
          eyebrow={t('eyebrow')}
          title={t('faqTitle')}
          tone="surface"
        >
          <PricingFaq />
          <p className="mt-6 max-w-3xl text-xs text-foreground-muted">{t('note')}</p>
        </PageSection>

        <FaqJsonLd items={faq} />

        <PageNav current="pricing" />
        <PageCta release={release} />
      </main>

      <SiteFooter />
    </>
  );
}
