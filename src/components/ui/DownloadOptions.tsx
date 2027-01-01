import { getTranslations } from 'next-intl/server';
import { PlatformIcon } from '@/components/download/PlatformIcon';
import { Badge } from '@/components/ui/Badge';
import { buttonClassName, ButtonLink } from '@/components/ui/Button';
import { downloadPlatforms, isExperimentalPlatform, type LatestRelease } from '@/lib/site';

/**
 * Cards de plataforma da landing.
 *
 * Cada card entrega o instalador principal direto da release (o mesmo href que
 * a página `/download` monta) e deixa o caminho secundário para "outros
 * formatos" no link `#<plataforma>` — o clique de download não passa mais por
 * uma página intermediária.
 *
 * macOS e Linux ainda são builds experimentais: o card ganha o selo "Beta" e
 * o aviso fica numa linha única abaixo da grade, sem competir com o CTA.
 *
 * Release sem asset para uma plataforma não some da grade: o card continua
 * visível com o botão desabilitado e o aviso "indisponível nesta versão".
 */
export async function DownloadOptions({ release }: { release: LatestRelease }) {
  const t = await getTranslations('Download');
  const downloadClass = buttonClassName({ variant: 'primary', size: 'md' });

  return (
    <div>
      <ul data-agent-collider className="grid gap-3 md:grid-cols-3">
        {downloadPlatforms.map((platform) => {
          const primary = release.downloads[platform].files[0];

          return (
            <li
              key={platform}
              data-agent-collider
              className="ui-card flex h-full flex-col gap-4 p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="text-foreground text-lg font-medium">
                      {t(`${platform}.label`)}
                    </span>
                    {isExperimentalPlatform(platform) ? (
                      <Badge tone="warning">{t('experimentalBadge')}</Badge>
                    ) : null}
                  </span>
                  <span className="text-foreground-muted text-xs">{t(`${platform}.detail`)}</span>
                </div>
                <PlatformIcon
                  platform={platform}
                  size={28}
                  className="text-foreground-muted shrink-0"
                />
              </div>

              <p className="ui-well text-2xs text-foreground-muted px-2.5 py-1.5 font-mono break-all">
                {primary ? primary.file : '—'}
              </p>

              <div className="mt-auto flex flex-wrap items-center gap-2">
                {primary ? (
                  <a href={primary.url} className={downloadClass}>
                    <DownloadIcon />
                    {t('downloadFormat', { format: primary.format })}
                  </a>
                ) : (
                  <button type="button" disabled className={downloadClass}>
                    <DownloadIcon />
                    {t('unavailable')}
                  </button>
                )}
                <ButtonLink href={`/download#${platform}`} variant="ghost" size="sm">
                  {t('otherFormats')}
                  <ArrowIcon />
                </ButtonLink>
              </div>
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
