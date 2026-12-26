import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { AgentBadge } from '@/components/agents/AgentIcon';
import { AgentPlayground } from '@/components/agents/AgentPlayground';
import { CheckIcon } from '@/components/pages/PageIcons';
import { PageCta } from '@/components/pages/PageCta';
import { PageHero } from '@/components/pages/PageHero';
import { PageNav } from '@/components/pages/PageNav';
import { PageSection } from '@/components/pages/PageSection';
import {
  FolderFragment,
  PermissionMatrixFragment,
  PlanFragment,
  TranscriptFragment,
  WindowFrame,
} from '@/components/sections/fragments';
import { DownloadCta } from '@/components/ui/DownloadCta';
import { routing } from '@/i18n/routing';
import { TEAM_ICONS } from '@/lib/agentIcons';
import { buildPageMetadata } from '@/lib/pageMeta';
import { pagePaths } from '@/lib/pages';
import { getLatestRelease } from '@/lib/releases';

type Props = { params: Promise<{ locale: string }> };

type ProductSection = {
  eyebrow: string;
  title: string;
  subtitle: string;
  body: string[];
  points: string[];
  items: { title: string; description: string }[];
};

type ProductSectionKey =
  | 'team'
  | 'routines'
  | 'channels'
  | 'computer'
  | 'models'
  | 'control'
  | 'local';

const sectionOrder: ProductSectionKey[] = [
  'team',
  'routines',
  'channels',
  'computer',
  'models',
  'control',
  'local',
];

const path = pagePaths.product;

/** A CTA e o rodapé leem a release publicada, então a página revalida junto. */
export const revalidate = 1800;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  return buildPageMetadata({ locale, path, namespace: 'ProductPage' });
}

/**
 * Página de produto: o time de agentes, rotinas, canais, computer use, modelos,
 * controle e dados locais. Reaproveita os fragmentos reais da interface e os
 * mesmos padrões visuais das demais páginas de conteúdo.
 */
export default async function ProductPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const t = await getTranslations('ProductPage');
  const sections = t.raw('sections') as Record<ProductSectionKey, ProductSection>;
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
            items: sectionOrder.map((key) => ({
              href: `#${key}`,
              label: sections[key].eyebrow,
            })),
          }}
        />

        {sectionOrder.map((key, index) => {
          const section = sections[key];
          const visual = productVisual(key);

          return (
            <PageSection
              key={key}
              id={key}
              eyebrow={section.eyebrow}
              title={section.title}
              subtitle={section.subtitle}
              tone={index % 2 === 1 ? 'surface' : 'plain'}
            >
              <div
                className={
                  visual
                    ? 'grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] lg:items-start lg:gap-12'
                    : 'max-w-3xl'
                }
              >
                <div className="min-w-0">
                  <div className="flex flex-col gap-4">
                    {section.body.map((paragraph) => (
                      <p key={paragraph} className="max-w-2xl text-sm text-foreground-muted">
                        {paragraph}
                      </p>
                    ))}
                  </div>

                  <ul className="mt-6 flex flex-col gap-2.5">
                    {section.points.map((point) => (
                      <li
                        key={point}
                        className="flex items-start gap-2 text-sm text-foreground-muted"
                      >
                        <CheckIcon />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {visual ? <div className="min-w-0">{visual}</div> : null}
              </div>

              {section.items.length > 0 ? (
                <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {section.items.map((item, itemIndex) => {
                    const iconId = key === 'team' ? TEAM_ICONS[itemIndex] : undefined;
                    return (
                      <li key={item.title} className="ui-card flex flex-col gap-3 p-5">
                        <div className="flex items-center gap-3">
                          {iconId ? <AgentBadge id={iconId} size={24} /> : null}
                          <h3 className="text-base font-medium text-foreground">{item.title}</h3>
                        </div>
                        <p className="text-sm text-foreground-muted">{item.description}</p>
                      </li>
                    );
                  })}
                </ul>
              ) : null}

              {key === 'team' ? <AgentPlayground variant="full" className="mt-10" /> : null}
            </PageSection>
          );
        })}

        <PageNav current="product" />
        <PageCta release={release} />
      </main>

      <SiteFooter />
    </>
  );
}

/** Fragmento da UI real que ilustra cada seção, quando existe um. */
function productVisual(key: ProductSectionKey) {
  if (key === 'routines') {
    return (
      <WindowFrame>
        <PlanFragment />
      </WindowFrame>
    );
  }

  if (key === 'computer') {
    return (
      <WindowFrame>
        <TranscriptFragment />
      </WindowFrame>
    );
  }

  if (key === 'control') return <PermissionMatrixFragment />;
  if (key === 'local') return <FolderFragment />;

  return null;
}
