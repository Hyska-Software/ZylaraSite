import { getTranslations } from 'next-intl/server';
import { PlatformIcon } from '@/components/download/PlatformIcon';
import { Link } from '@/i18n/navigation';
import { releaseNotesPath } from '@/lib/releases';
import { Badge } from '@/components/ui/Badge';
import type { DocsChrome } from '@/content/docs/types';
import {
  downloadPlatforms,
  isExperimentalPlatform,
  site,
  type LatestRelease,
  type ReleaseFile,
} from '@/lib/site';

/**
 * Instaladores da release publicada, dentro de uma página da documentação.
 *
 * Os dados são os mesmos de `/download`: `getLatestRelease()` resolve a release
 * estável mais recente do GitHub e o bloco mostra os arquivos que existem de
 * verdade — formato, arquitetura, tamanho e a URL do asset — em vez de nomes
 * escritos à mão no Markdown. Publicar uma versão e refazer o build atualiza a
 * página sem editar texto.
 */
export async function DocsInstallers({
  release,
  chrome,
}: {
  release: LatestRelease;
  chrome: DocsChrome;
}) {
  const t = await getTranslations('Download');

  return (
    <div className="ui-info-card p-4 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="text-base font-medium">{chrome.publishedVersion}</p>
        <p className="text-accent-ink font-mono text-sm">v{release.version}</p>
      </div>

      <div className="mt-3 flex flex-col gap-3">
        {downloadPlatforms.map((platform) => {
          const files = release.downloads[platform].files;

          return (
            <div key={platform} className="border-border border-t pt-3">
              <p className="text-foreground flex items-center gap-2 text-base font-medium">
                <PlatformIcon
                  platform={platform}
                  size={18}
                  className="text-foreground-muted shrink-0"
                />
                <span className="truncate">{t(`${platform}.label`)}</span>
                {isExperimentalPlatform(platform) ? (
                  <Badge tone="warning">{t('experimentalBadge')}</Badge>
                ) : null}
              </p>

              {files.length > 0 ? (
                <ul className="mt-1.5 flex flex-col gap-0.5">
                  {files.map((file) => (
                    <li key={file.file}>
                      <a
                        href={file.url}
                        className="ui-menu-item group focus-visible:outline-accent grid grid-cols-[auto_auto_1fr_auto] items-center gap-x-3 gap-y-1 px-2 py-2 focus-visible:outline-2 focus-visible:outline-offset-[-2px] sm:grid-cols-[4.5rem_2.5rem_4rem_minmax(0,1fr)_auto]"
                      >
                        <span className="text-foreground w-14 shrink-0 font-mono text-xs">
                          {file.format}
                        </span>
                        <span className="text-foreground-muted w-9 shrink-0 font-mono text-xs">
                          {file.arch}
                        </span>
                        <span className="text-foreground-muted w-14 shrink-0 font-mono text-xs tabular-nums">
                          {formatSize(file)}
                        </span>
                        <span className="text-foreground-muted decoration-border-strong group-hover:text-foreground min-w-0 font-mono text-xs break-all underline underline-offset-2 transition-colors duration-150 max-sm:col-span-full">
                          {file.file}
                        </span>
                        <DownloadIcon />
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-foreground-muted mt-1.5 text-xs">{t('unavailable')}</p>
              )}
            </div>
          );
        })}
      </div>

      <p className="border-border mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t pt-3 text-xs">
        <a
          href={release.checksumsUrl}
          target="_blank"
          rel="noreferrer noopener"
          className="text-foreground-muted decoration-border-strong hover:text-foreground focus-visible:outline-accent rounded-lg underline underline-offset-2 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {chrome.checksums}
        </a>
        <Link href={releaseNotesPath(release.tag)} className="text-accent-ink hover:underline">
          {chrome.releaseNotes}
        </Link>
        <a
          href={site.releasesUrl}
          target="_blank"
          rel="noreferrer noopener"
          className="text-foreground-muted decoration-border-strong hover:text-foreground focus-visible:outline-accent rounded-lg underline underline-offset-2 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {chrome.allReleases}
        </a>
      </p>
    </div>
  );
}

/** Tamanho do asset em MB/KB; sem o dado da API, a coluna fica vazia. */
function formatSize(file: ReleaseFile): string {
  if (!file.size) return '—';

  const megabytes = file.size / (1024 * 1024);
  if (megabytes >= 10) return `${Math.round(megabytes)} MB`;
  if (megabytes >= 1) return `${megabytes.toFixed(1)} MB`;

  return `${Math.max(1, Math.round(file.size / 1024))} KB`;
}

function DownloadIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className="text-foreground-muted group-hover:text-foreground shrink-0 transition-colors duration-150 max-sm:col-start-4 max-sm:row-start-1"
    >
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
