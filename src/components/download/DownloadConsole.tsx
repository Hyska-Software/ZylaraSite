'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useId, useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button, buttonClassName, IconButton } from '@/components/ui/Button';
import { CapsuleTabs } from '@/components/ui/CapsuleTabs';
import {
  downloadPlatforms,
  isExperimentalPlatform,
  site,
  type DownloadPlatform,
  type LatestRelease,
  type ReleaseFile,
} from '@/lib/site';
import { PlatformIcon } from './PlatformIcon';

/**
 * Seletor de download da página `/download`.
 *
 * A plataforma é uma tablist-cápsula (`CapsuleTabs`, setas/Home/End); o
 * formato, um grupo de rádios nativos (`sr-only` + `.ui-choice-chip`), então
 * teclado e leitor de tela funcionam sem script extra. A URL guarda só o hash
 * (`#macos`), o que permite deep link a partir dos cards da landing sem
 * transformar cada clique em uma entrada de histórico.
 *
 * A release chega resolvida pelo servidor (`getLatestRelease`): o client só
 * escolhe plataforma/formato e nunca fala com a API do GitHub.
 *
 * macOS e Linux ainda são builds experimentais (`experimentalPlatforms`): o título
 * ganha o selo "Beta" e o painel mostra o aviso antes do botão de download.
 *
 * Uma plataforma sem asset na release continua na tablist: o painel troca o
 * botão de download por um botão desabilitado com "indisponível nesta versão".
 */
export function DownloadConsole({ release }: { release: LatestRelease }) {
  const t = useTranslations('DownloadPage');
  const tPlatform = useTranslations('Download');
  const tabsId = useId();
  const formatName = useId();

  const [platform, setPlatform] = useState<DownloadPlatform>(() => defaultPlatform(release));
  const [fileIndex, setFileIndex] = useState(0);
  const [copied, setCopied] = useState<'link' | 'command' | 'failed' | null>(null);
  const [direction, setDirection] = useState<'next' | 'previous' | undefined>(undefined);

  useEffect(() => {
    const applyHash = () => {
      const id = window.location.hash.slice(1);
      if (!isPlatform(id)) return;
      setCopied(null);
      setPlatform(id);
      setFileIndex(0);
      setDirection(undefined);
    };

    applyHash();
    window.addEventListener('hashchange', applyHash);
    return () => window.removeEventListener('hashchange', applyHash);
  }, []);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const files = release.downloads[platform].files;
  const active = files.length > 0 ? files[Math.min(fileIndex, files.length - 1)] : undefined;

  function selectPlatform(id: DownloadPlatform) {
    if (id === platform) return;
    setCopied(null);
    const previous = downloadPlatforms.indexOf(platform);
    const next = downloadPlatforms.indexOf(id);
    setDirection(next > previous ? 'next' : 'previous');
    setPlatform(id);
    setFileIndex(0);
    const url = `${window.location.pathname}${window.location.search}#${id}`;
    window.history.replaceState(window.history.state, '', url);
  }

  async function copy(value: string, kind: 'link' | 'command') {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(kind);
    } catch {
      setCopied('failed');
    }
  }

  const platformLabel = tPlatform(`${platform}.label`);
  const command = active ? commandFor(platform, active.url) : '';
  const verify = active ? verifyFor(platform, active.file) : '';
  const downloadClass = buttonClassName({ size: 'lg', className: 'min-h-12 w-full text-base!' });
  const tabItems = downloadPlatforms.map((id) => ({
    id,
    label: (
      <>
        <PlatformIcon platform={id} size={18} />
        <span>{tPlatform(`${id}.label`)}</span>
        {isExperimentalPlatform(id) && (
          <span className="hidden sm:inline-flex">
            <Badge tone="warning" className="px-1.5 py-0">
              {tPlatform('experimentalBadge')}
            </Badge>
          </span>
        )}
      </>
    ),
  }));

  return (
    <div
      data-agent-collider
      className="bg-surface-raised shadow-float ring-border-strong rounded-3xl p-1.5 ring-1 ring-inset sm:p-2"
    >
      <div className="bg-surface overflow-hidden rounded-2xl">
        <div className="border-border flex justify-center border-b p-3 sm:p-5">
          <CapsuleTabs
            idBase={tabsId}
            items={tabItems}
            value={platform}
            onChange={(id) => selectPlatform(id as DownloadPlatform)}
            label={t('platformsLabel')}
            className="w-full max-w-lg [&_.ui-tabs-trigger]:min-h-11 [&_.ui-tabs-trigger]:flex-1 [&_.ui-tabs-trigger]:gap-1.5 [&_.ui-tabs-trigger]:px-1 sm:[&_.ui-tabs-trigger]:text-base max-[375px]:[&_svg]:hidden"
          />
        </div>

        <div
          key={platform}
          id={`${tabsId}-panel`}
          role="tabpanel"
          aria-labelledby={`${tabsId}-tab-${platform}`}
          data-direction={direction}
          className="ui-tab-panel grid min-w-0 md:grid-cols-2"
        >
          <div className="flex min-w-0 flex-col items-start p-5 sm:p-8 lg:p-10">
            <div className="flex items-center gap-3">
              <PlatformIcon platform={platform} size={32} />
              <h3 className="text-2xl tracking-tighter sm:text-3xl">{platformLabel}</h3>
              {isExperimentalPlatform(platform) && (
                <Badge tone="warning">{tPlatform('experimentalBadge')}</Badge>
              )}
            </div>
            {active ? (
              <>
                <p className="text-foreground-muted mt-3 text-sm">{t(`notes.${platform}`)}</p>
                {files.length > 1 && (
                  <fieldset className="mt-4">
                    <legend className="sr-only">{t('formatLabel')}</legend>
                    <div className="flex flex-wrap gap-2">
                      {files.map((file, index) => (
                        <label key={file.file} className="cursor-pointer">
                          <input
                            type="radio"
                            name={formatName}
                            checked={active === file}
                            onChange={() => {
                              setFileIndex(index);
                              setCopied(null);
                            }}
                            className="ui-choice-input sr-only"
                          />
                          <span className="ui-choice-chip h-9 min-w-16 justify-center px-4 font-mono text-xs">
                            {file.format}
                            {files.some(
                              (other) => other.format === file.format && other.arch !== file.arch,
                            ) && ` ${file.arch}`}
                          </span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                )}
                {isExperimentalPlatform(platform) && (
                  <p role="note" className="text-warning-ink mt-4 flex items-center gap-2 text-xs">
                    <WarningIcon />
                    {t('experimentalBody')}
                  </p>
                )}
                <div className="text-foreground-muted mt-6 flex flex-wrap items-center gap-2 font-mono text-xs">
                  <span>{active.format}</span>
                  <span aria-hidden="true">·</span>
                  <span>{active.arch}</span>
                  {active.size && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{Math.round(active.size / 1048576)} MB</span>
                    </>
                  )}
                </div>
                <a href={active.url} className={`${downloadClass} mt-3`}>
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M10 2v11m-4-4 4 4 4-4M3 14v3h14v-3" />
                  </svg>
                  {tPlatform('downloadFor', { platform: platformLabel })}
                </a>
                <p className="text-foreground-muted mt-3 w-full text-center font-mono text-xs break-all">
                  {active.file}
                </p>
              </>
            ) : (
              <>
                <p className="text-foreground-muted mt-4">
                  {t('unavailableBody', { platform: platformLabel, version: release.version })}
                </p>
                <button type="button" disabled className={`${downloadClass} mt-6`}>
                  {tPlatform('unavailable')}
                </button>
              </>
            )}
          </div>
          <div className="bg-background min-w-0 p-5 sm:p-8 lg:p-10">
            {active ? (
              <>
                <h3 className="flex items-center gap-2 text-base font-medium">
                  <span className="text-accent-ink font-mono" aria-hidden="true">
                    &gt;_
                  </span>
                  {t('commandLabel')}
                </h3>
                <div className="bg-surface ring-border mt-4 flex items-start gap-2 rounded-xl p-3 ring-1 ring-inset">
                  <code className="min-w-0 flex-1 py-1 font-mono text-xs leading-relaxed break-all">
                    {command}
                  </code>
                  <IconButton
                    variant="ghost"
                    size="sm"
                    onClick={() => copy(command, 'command')}
                    aria-label={copied === 'command' ? t('commandCopied') : t('copyCommand')}
                    title={t('copyCommand')}
                  >
                    {copied === 'command' ? <CheckIcon /> : <CopyIcon />}
                  </IconButton>
                </div>
                <p className="text-foreground-muted mt-3 text-sm">{t('commandHint')}</p>
                <details className="group border-border mt-5 border-y">
                  <summary className="hover:text-accent-ink flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium [&::-webkit-details-marker]:hidden">
                    {t('verify')}
                    <ChevronIcon />
                  </summary>
                  <div className="pb-4">
                    <p className="text-foreground-muted text-sm">{t('verifyBody')}</p>
                    <code className="bg-surface my-3 block rounded-xl p-3 font-mono text-xs break-all">
                      {verify}
                    </code>
                    <a
                      href={release.checksumsUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="text-accent-ink inline-flex items-center gap-2 text-sm hover:underline"
                    >
                      <FileIcon />
                      {t('checksums')}
                    </a>
                  </div>
                </details>
                {copied === 'failed' && (
                  <p role="alert" className="text-warning-ink mt-3 text-sm">
                    {t('copyError')}
                  </p>
                )}
                <span role="status" className="sr-only">
                  {copied === 'command'
                    ? t('commandCopied')
                    : copied === 'link'
                      ? t('linkCopied')
                      : ''}
                </span>
              </>
            ) : (
              <div className="flex h-full flex-col justify-center gap-4">
                <h3 className="text-lg">{t('chooseTitle')}</h3>
                {downloadPlatforms
                  .filter((id) => release.downloads[id].files.length > 0)
                  .map((id) => (
                    <Button
                      variant="secondary"
                      size="lg"
                      key={id}
                      onClick={() => selectPlatform(id)}
                    >
                      <PlatformIcon platform={id} size={17} />
                      {tPlatform(`${id}.label`)}
                    </Button>
                  ))}
              </div>
            )}
          </div>
        </div>
        <div className="border-border text-foreground-muted flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-t px-3 py-4 text-sm">
          {active && (
            <button
              type="button"
              onClick={() => copy(active.url, 'link')}
              className="hover:text-foreground inline-flex min-h-8 cursor-pointer items-center gap-2"
            >
              {copied === 'link' ? <CheckIcon /> : <LinkIcon />}
              {copied === 'link' ? t('linkCopied') : t('copyLink')}
            </button>
          )}
          <a
            href={site.releasesUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="hover:text-foreground inline-flex min-h-8 items-center gap-2"
          >
            <PackageIcon />
            {t('allFormats')}
          </a>
        </div>
      </div>
    </div>
  );
}

function isPlatform(value: string): value is DownloadPlatform {
  return (downloadPlatforms as readonly string[]).includes(value);
}

/** Primeira plataforma com asset publicado; evita abrir o painel em uma aba vazia. */
function defaultPlatform(release: LatestRelease): DownloadPlatform {
  return (
    downloadPlatforms.find((platform) => release.downloads[platform].files.length > 0) ?? 'windows'
  );
}

/** Gera os comandos a partir do asset real: sem pacote inventado no gerenciador. */
function commandFor(platform: DownloadPlatform, url: string) {
  if (platform === 'windows') {
    // No PowerShell 5.1 `curl` é alias de Invoke-WebRequest; `curl.exe` é o binário.
    return `curl.exe -LO ${url}`;
  }
  return `curl -LO ${url}`;
}

function verifyFor(platform: DownloadPlatform, file: ReleaseFile['file']) {
  return platform === 'windows'
    ? `Get-FileHash .\\${file} -Algorithm SHA256`
    : `shasum -a 256 ${file}`;
}

function CopyIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M5.5 5.5V3.75c0-.69.56-1.25 1.25-1.25h5c.69 0 1.25.56 1.25 1.25v5c0 .69-.56 1.25-1.25 1.25H10"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <rect
        x="2.5"
        y="5.5"
        width="7"
        height="8"
        rx="1.25"
        stroke="currentColor"
        strokeWidth="1.3"
      />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="m3.5 8.5 3 3 6-7"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function LinkIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M6.75 9.25a3 3 0 0 0 4.24 0l1.5-1.5a3 3 0 0 0-4.24-4.24l-.7.7M9.25 6.75a3 3 0 0 0-4.24 0l-1.5 1.5a3 3 0 0 0 4.24 4.24l.7-.7"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function FileIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M9 1.75H4.75c-.69 0-1.25.56-1.25 1.25v10c0 .69.56 1.25 1.25 1.25h6.5c.69 0 1.25-.56 1.25-1.25V5.25L9 1.75Z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <path d="M9 1.75v3.5h3.5" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
    </svg>
  );
}

function PackageIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M8 1.75 13.75 4.6v6.8L8 14.25 2.25 11.4V4.6L8 1.75Z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <path d="M2.25 4.6 8 7.5l5.75-2.9M8 7.5v6.75" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}

function WarningIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M8 2.5 14.25 13.5H1.75L8 2.5Z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <path d="M8 6.25v3.25" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      <circle cx="8" cy="11.5" r="0.75" fill="currentColor" />
    </svg>
  );
}

function ChevronIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 12 12"
      fill="none"
      aria-hidden="true"
      className="text-foreground-muted shrink-0 transition-transform duration-150 group-open:rotate-180"
    >
      <path
        d="M2.5 4.5 6 8l3.5-3.5"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
