import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { CheckIcon } from '@/components/pages/PageIcons';
import { PageCta } from '@/components/pages/PageCta';
import { PageHero } from '@/components/pages/PageHero';
import { PageNav } from '@/components/pages/PageNav';
import { PageSection } from '@/components/pages/PageSection';
import { Cost } from '@/components/sections/Cost';
import { DownloadCta } from '@/components/ui/DownloadCta';
import { routing } from '@/i18n/routing';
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

const path = pagePaths.pricing;

/** A CTA e o rodapé leem a release publicada, então a página revalida junto. */
export const revalidate = 1800;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  return buildPageMetadata({ locale, path, namespace: 'PricingPage' });
}

/**
 * Página de preços: reutiliza a seção `Cost` da landing e detalha o que está
 * incluído no app gratuito versus o que é pago direto ao provedor de modelo.
 */
export default async function PricingPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const t = await getTranslations('PricingPage');
  const included = t.raw('included') as Included;
  const paid = t.raw('paid') as Paid;
  const faq = t.raw('faq') as Question[];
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
          actions={<DownloadCta release={release} />}
          quickNav={{
            label: t('quickNavLabel'),
            items: [
              { href: '#included', label: included.eyebrow },
              { href: '#paid', label: paid.eyebrow },
              { href: '#pricing-faq', label: t('faqTitle') },
            ],
          }}
        />

        <Cost />

        <PageSection
          id="included"
          eyebrow={included.eyebrow}
          title={included.title}
          subtitle={included.subtitle}
        >
          <ul className="grid gap-3 md:grid-cols-2">
            {included.items.map((item) => (
              <li
                key={item}
                className="ui-card flex items-start gap-2.5 p-4 text-sm text-foreground-muted"
              >
                <CheckIcon />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </PageSection>

        <PageSection
          id="paid"
          eyebrow={paid.eyebrow}
          title={paid.title}
          subtitle={paid.subtitle}
          tone="surface"
        >
          <ul className="grid gap-3 md:grid-cols-2">
            {paid.items.map((item) => (
              <li key={item.title} className="ui-card flex flex-col gap-2 p-5">
                <h3 className="text-base font-medium text-foreground">{item.title}</h3>
                <p className="text-sm text-foreground-muted">{item.description}</p>
              </li>
            ))}
          </ul>
        </PageSection>

        <PageSection
          id="pricing-faq"
          eyebrow={t('eyebrow')}
          title={t('faqTitle')}
        >
          <ul className="flex max-w-3xl flex-col">
            {faq.map((item) => (
              <li key={item.question} className="border-t border-border last:border-b">
                <details className="group" name="pricing-faq">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-sm font-medium text-foreground transition-colors duration-150 hover:text-accent [&::-webkit-details-marker]:hidden">
                    {item.question}
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 14 14"
                      fill="none"
                      aria-hidden="true"
                      className="shrink-0 text-foreground-muted transition-transform duration-200 group-open:rotate-180"
                    >
                      <path
                        d="M3.5 5.5 7 9l3.5-3.5"
                        stroke="currentColor"
                        strokeWidth="1.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </summary>
                  <p className="pb-5 pr-8 text-sm text-foreground-muted">{item.answer}</p>
                </details>
              </li>
            ))}
          </ul>

          <p className="mt-6 max-w-3xl text-xs text-foreground-muted">{t('note')}</p>
        </PageSection>

        <PageNav current="pricing" />
        <PageCta release={release} />
      </main>

      <SiteFooter />
    </>
  );
}
