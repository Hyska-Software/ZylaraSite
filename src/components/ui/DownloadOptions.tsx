import { getTranslations } from 'next-intl/server';
import { AgentIcon } from '@/components/agents/AgentIcon';
import { PlatformIcon } from '@/components/download/PlatformIcon';
import { CityBlocks } from '@/components/sections/CitySkyline';
import { Badge } from '@/components/ui/Badge';
import { buttonClassName } from '@/components/ui/Button';
import { Link } from '@/i18n/navigation';
import type { AgentIconId } from '@/lib/agentIcons';
import { cn } from '@/lib/cn';
import {
  downloadPlatforms,
  isExperimentalPlatform,
  type DownloadPlatform,
  type LatestRelease,
} from '@/lib/site';

/** Sprite pousado no palco de cada plataforma. */
const platformAgents: Record<DownloadPlatform, AgentIconId> = {
  windows: 'launcher',
  macos: 'designer',
  linux: 'engineer',
};

/**
 * Cards de plataforma da landing.
 *
 * Cada card tem um palco em pixel art (cidade do site, ícone da plataforma e um
 * agente), o arquivo da release com o formato em destaque, o botão do
 * instalador principal (o mesmo href que a página `/download` monta) e um
 * rodapé para "outros formatos" no link `#<plataforma>`.
 *
 * macOS e Linux ainda são builds experimentais: o card ganha o selo "Beta" e
 * o aviso fica numa linha única abaixo da grade, sem competir com o CTA.
 *
 * Release sem asset para uma plataforma não some da grade: o card continua
 * visível com o botão desabilitado e o aviso "indisponível nesta versão".
 */
export async function DownloadOptions({ release }: { release: LatestRelease }) {
  const t = await getTranslations('Download');

  return (
    <div>
      <ul data-agent-collider className="grid gap-4 md:grid-cols-3">
        {downloadPlatforms.map((platform) => {
          const primary = release.downloads[platform].files[0];

          return (
            <li
              key={platform}
              data-agent-collider
              className="ui-card group flex h-full flex-col overflow-hidden"
            >
              <div className="bg-surface/60 border-border relative isolate h-32 overflow-hidden border-b">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 312 100"
                  preserveAspectRatio="xMidYMax slice"
                  shapeRendering="crispEdges"
                  className="text-accent-ink pointer-events-none absolute inset-0 -z-10 h-full w-full opacity-45 [mask-image:linear-gradient(180deg,transparent,black_70%)]"
                >
                  <CityBlocks id={`download-city-${platform}`} ground="var(--surface-raised)" />
                </svg>
                <span className="ui-pill text-foreground absolute top-4 left-4 size-12 justify-center rounded-2xl!">
                  <PlatformIcon platform={platform} size={24} />
                </span>
                {isExperimentalPlatform(platform) ? (
                  <Badge tone="warning" className="absolute top-4 right-4">
                    {t('experimentalBadge')}
                  </Badge>
                ) : null}
                <span
                  aria-hidden="true"
                  className={cn('agent-badge absolute right-5 bottom-2', !primary && 'opacity-50')}
                >
                  <AgentIcon id={platformAgents[platform]} size={48} className="agent-badge__icon" />
                </span>
              </div>

              <div className="flex flex-1 flex-col gap-4 p-5">
                <div className="flex flex-col gap-0.5">
                  <h3 className="text-xl">{t(`${platform}.label`)}</h3>
                  <p className="text-foreground-muted text-sm">{t(`${platform}.detail`)}</p>
                </div>

                <p className="ui-well flex min-w-0 items-center gap-2 p-1.5">
                  {primary ? (
                    <span className="bg-accent-soft text-accent-ink text-2xs shrink-0 rounded-lg px-2 py-1 font-mono">
                      {primary.format}
                    </span>
                  ) : null}
                  <span
                    title={primary?.file}
                    className="text-2xs text-foreground-muted min-w-0 truncate px-1 py-1 font-mono"
                  >
                    {primary ? primary.file : '—'}
                  </span>
                </p>

                {primary ? (
                  <a
                    href={primary.url}
                    className={buttonClassName({ size: 'lg', className: 'mt-auto w-full' })}
                  >
                    <DownloadIcon />
                    {t('downloadFormat', { format: primary.format })}
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled
                    className={buttonClassName({
                      variant: 'secondary',
                      size: 'lg',
                      className: 'mt-auto w-full',
                    })}
                  >
                    {t('unavailable')}
                  </button>
                )}
              </div>

              <Link
                href={`/download#${platform}`}
                className="border-border text-foreground-muted hover:text-accent-ink hover:bg-surface-hover/60 flex min-h-11 items-center justify-between gap-2 border-t px-5 text-sm font-medium transition-colors focus-visible:-outline-offset-2"
              >
                {t('otherFormats')}
                <ArrowIcon />
              </Link>
            </li>
          );
        })}
      </ul>

      <p className="text-foreground-muted mt-5 text-sm">{t('experimentalNote')}</p>
    </div>
  );
}

function DownloadIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M8 2.5v7m0 0 2.75-2.75M8 9.5 5.25 6.75M3 12.5h10"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg
      width="11"
      height="11"
      viewBox="0 0 12 12"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M2.5 6h7m0 0L6.75 3.25M9.5 6 6.75 8.75"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
