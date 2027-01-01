import { getTranslations } from 'next-intl/server';
import { HeroAgentCloud } from '@/components/agents/HeroAgentCloud';
import { buttonClassName } from '@/components/ui/Button';
import { DownloadCta } from '@/components/ui/DownloadCta';
import { Link } from '@/i18n/navigation';
import type { LatestRelease } from '@/lib/site';
import { HeroLandscape } from './HeroLandscape';
import { TeamPreview } from './TeamPreview';

export async function Hero({ release }: { release: LatestRelease }) {
  const t = await getTranslations('Hero');

  return (
    <section className="relative isolate overflow-hidden">
      <div className="relative pt-20 pb-24 text-center sm:pt-24 sm:pb-28 lg:pt-14">
        <HeroLandscape />
        <HeroAgentCloud />
        <div className="container-page relative flex flex-col items-center">
          <Link
            href="/changelog"
            className="ui-pill text-foreground-muted hover:text-foreground gap-2 px-3 py-1.5 text-xs transition-colors"
          >
            <span className="bg-accent size-1.5 rounded-full" />
            <span className="text-foreground font-mono">v{release.version}</span>
            {t('news')}
            <svg viewBox="0 0 12 12" width="12" height="12" fill="none" aria-hidden="true">
              <path
                d="m4.5 2.5 3.5 3.5-3.5 3.5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </Link>
          <h1 className="mt-6 text-[clamp(1.7rem,9.3vw,4.25rem)] leading-[1.04] font-semibold tracking-[-0.055em] lg:text-[clamp(3.75rem,5.85vw,5rem)]">
            {t('title')} <span className="text-accent block">{t('titleAccent')}</span>
          </h1>
          <p className="text-foreground-muted mt-5 max-w-[34rem] text-base text-balance sm:text-lg">
            {t('subtitle')}
          </p>
          <div className="mt-8 flex w-full max-w-xs flex-col justify-center gap-3 sm:w-auto sm:max-w-none sm:flex-row [&>*]:min-h-12 [&>*]:px-6 [&>*]:text-base">
            <DownloadCta release={release} mobileHref="#download" />
            <a href="#tour" className={buttonClassName({ variant: 'secondary', size: 'lg' })}>
              {t('ctaSecondary')}
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path
                  d="M8 2v11m-5-5 5 5 5-5"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </a>
          </div>
        </div>
      </div>
      <div className="container-page relative pb-8">
        <TeamPreview />
      </div>
    </section>
  );
}
