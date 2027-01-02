import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { AgentDropStage } from '@/components/agents/AgentDropStage';
import { AgentIcon } from '@/components/agents/AgentIcon';
import { HeroAgentCloud } from '@/components/agents/HeroAgentCloud';
import { BrandIcon, ProviderGlyphSprite } from '@/components/brand/ProviderIcons';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { CheckIcon } from '@/components/pages/PageIcons';
import { PricingDownload } from '@/components/pricing/PricingDownload';
import { ApprovalDemo } from '@/components/product/ApprovalDemo';
import { DataFlow } from '@/components/product/DataFlow';
import { PermissionModes } from '@/components/product/PermissionModes';
import { TeamRoster } from '@/components/product/TeamRoster';
import { Workflows } from '@/components/product/Workflows';
import { HeroLandscape } from '@/components/sections/HeroLandscape';
import { BreadcrumbJsonLd } from '@/components/seo/PageStructuredData';
import { Link } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';
import { TEAM_ICONS } from '@/lib/agentIcons';
import { cn } from '@/lib/cn';
import { buildPageMetadata } from '@/lib/pageMeta';
import { pagePaths } from '@/lib/pages';
import { brands } from '@/lib/providers';
import { getLatestRelease } from '@/lib/releases';

type Props = { params: Promise<{ locale: string }> };

type Card = { title: string; description: string };

const sectionOrder = [
  'team',
  'routines',
  'channels',
  'computer',
  'models',
  'control',
  'local',
] as const;

const path = pagePaths.product;

/** Botões da hero: cartões largos com agente, ação e uma linha de apoio. */
const heroAction =
  'focus-visible:outline-accent flex items-center gap-3 rounded-2xl px-4 py-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2';

/** A CTA e o rodapé leem a release publicada, então a página revalida junto. */
export const revalidate = 1800;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  return buildPageMetadata({ locale, path, namespace: 'ProductPage' });
}

/**
 * Página de produto: time de agentes, rotinas e canais, computer use, modelos,
 * permissões e dados locais, cada um com uma demonstração própria.
 */
export default async function ProductPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const t = await getTranslations('ProductPage');
  const pages = await getTranslations('Pages');
  const release = await getLatestRelease();
  const stats = t.raw('sections.models.stats') as { value: string; label: string }[];
  const routes = t.raw('sections.models.routes') as Card[];

  return (
    <>
      <SiteHeader />
      <main id="main" className="relative isolate overflow-clip">
        <AgentDropStage compact>
          <ProviderGlyphSprite />

          <header className="relative pt-20 pb-24 text-center sm:pb-28 lg:pt-14">
            <HeroLandscape compact scene="city" />
            <HeroAgentCloud compact />
            <div className="container-page relative flex flex-col items-center">
              <div className="flex flex-col items-center gap-3">
                <div aria-hidden="true" className="flex items-end gap-1.5 sm:gap-2.5">
                  {TEAM_ICONS.map((id, index) => (
                    <AgentIcon key={id} id={id} size={36} className={index % 2 ? 'mb-2' : ''} />
                  ))}
                  <span className="text-accent-ink ui-pill size-9 justify-center text-lg">+</span>
                </div>
                <p className="text-accent-ink text-sm font-medium">{t('hero.lineup')}</p>
              </div>
              <h1 className="mt-5 max-w-2xl text-4xl font-semibold tracking-[-0.045em] sm:text-5xl xl:text-6xl">
                {t('title')}
              </h1>
              <p className="text-foreground-muted mt-4 max-w-xl text-balance sm:text-lg">
                {t('subtitle')}
              </p>
              <div className="mt-8 grid w-full max-w-xl gap-3 sm:grid-cols-2">
                <a href="#team" className={cn(heroAction, 'ui-btn-primary')}>
                  <AgentIcon id="assistant" size={36} />
                  <span>
                    <span className="block text-base font-semibold">{t('hero.teamCta')}</span>
                    <span className="block text-xs">{t('hero.teamHint')}</span>
                  </span>
                </a>
                <Link href="/download" className={cn(heroAction, 'ui-btn-capsule ui-btn-motion')}>
                  <AgentIcon id="launcher" size={36} />
                  <span>
                    <span className="text-foreground block text-base font-semibold">
                      {t('hero.downloadCta')}
                    </span>
                    <span className="block text-xs">{t('hero.downloadHint')}</span>
                  </span>
                </Link>
              </div>
            </div>
          </header>

          <nav
            aria-label={t('quickNavLabel')}
            className="container-page text-foreground-muted relative flex flex-wrap items-center justify-center gap-2 pt-10 pb-6 text-sm sm:pt-20 lg:pt-28"
          >
            {sectionOrder.map((id) => (
              <a
                key={id}
                href={`#${id}`}
                className="ui-btn-capsule hover:text-accent-ink rounded-2xl px-4 py-2"
              >
                {t(`sections.${id}.eyebrow`)}
              </a>
            ))}
          </nav>

          <Section
            id="team"
            title={t('sections.team.title')}
            subtitle={t('sections.team.subtitle')}
          >
            <TeamRoster />
          </Section>

          <Workflows />

          <section
            id="computer"
            aria-labelledby="computer-title"
            className="bg-surface scroll-mt-24 py-16 md:py-24"
          >
            <div className="container-page grid items-center gap-10 lg:grid-cols-2 lg:gap-20">
              <div>
                <h2 id="computer-title" className="text-3xl tracking-tighter sm:text-4xl">
                  {t('sections.computer.title')}
                </h2>
                <p className="text-foreground-muted mt-4 sm:text-lg">
                  {t('sections.computer.subtitle')}
                </p>
                <ul className="mt-7 flex flex-col gap-3">
                  {(t.raw('sections.computer.points') as string[]).map((point) => (
                    <li key={point} className="text-foreground-muted flex items-start gap-2">
                      <CheckIcon />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <ApprovalDemo />
            </div>
          </section>

          <Section
            id="models"
            title={t('sections.models.title')}
            subtitle={t('sections.models.subtitle')}
          >
            <dl className="border-border mx-auto grid max-w-3xl grid-cols-3 border-y py-6 text-center">
              {stats.map((stat) => (
                <div key={stat.label} className="flex flex-col-reverse px-2">
                  <dt className="text-foreground-muted text-sm">{stat.label}</dt>
                  <dd className="text-accent-ink text-4xl font-semibold tracking-tighter tabular-nums sm:text-6xl">
                    {stat.value}
                  </dd>
                </div>
              ))}
            </dl>
            <ul
              data-agent-collider
              className="mx-auto mt-10 flex max-w-4xl flex-wrap items-center justify-center gap-x-8 gap-y-5"
            >
              {brands.map((brand) => (
                <li
                  key={brand.key}
                  className="text-foreground/85 inline-flex items-center gap-2 font-semibold tracking-tight"
                >
                  <BrandIcon name={brand.key} size={24} />
                  {brand.name}
                </li>
              ))}
            </ul>
            <ul className="mt-10 grid gap-3 md:grid-cols-3">
              {routes.map((route) => (
                <li key={route.title} className="ui-card p-6">
                  <h3 className="text-lg">{route.title}</h3>
                  <p className="text-foreground-muted mt-2 text-sm">{route.description}</p>
                </li>
              ))}
            </ul>
          </Section>

          <Section
            id="control"
            title={t('sections.control.title')}
            subtitle={t('sections.control.subtitle')}
            tone="surface"
          >
            <PermissionModes />
            <ul className="mt-12 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
              {(t.raw('sections.control.items') as Card[]).map((item) => (
                <li key={item.title} className="border-border border-t pt-4">
                  <h3 className="text-base">{item.title}</h3>
                  <p className="text-foreground-muted mt-1.5 text-sm">{item.description}</p>
                </li>
              ))}
            </ul>
          </Section>

          <Section
            id="local"
            title={t('sections.local.title')}
            subtitle={t('sections.local.subtitle')}
          >
            <DataFlow />
          </Section>

          <PricingDownload release={release} title={pages('ctaTitle')} />
        </AgentDropStage>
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

function Section({
  id,
  title,
  subtitle,
  tone = 'plain',
  children,
}: {
  id: string;
  title: string;
  subtitle: string;
  tone?: 'plain' | 'surface';
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={
        tone === 'surface'
          ? 'bg-surface scroll-mt-24 py-16 md:py-24'
          : 'scroll-mt-24 py-16 md:py-24'
      }
    >
      <div className="container-page">
        <div className="mx-auto max-w-2xl text-center">
          <h2 id={`${id}-title`} className="text-3xl tracking-tighter sm:text-4xl">
            {title}
          </h2>
          <p className="text-foreground-muted mt-4 text-balance sm:text-lg">{subtitle}</p>
        </div>
        <div className="mt-10 md:mt-14">{children}</div>
      </div>
    </section>
  );
}
