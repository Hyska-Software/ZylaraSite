'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useId, useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { buttonClassName, IconButton } from '@/components/ui/Button';
import { CapsuleTabs } from '@/components/ui/CapsuleTabs';
import { cn } from '@/lib/cn';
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
 * macOS e Linux ainda são builds experimentais (`experimentalPlatforms`): a aba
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
  const [copied, setCopied] = useState<'link' | 'command' | null>(null);
  const [direction, setDirection] = useState<'next' | 'previous' | undefined>(undefined);

  useEffect(() => {
    const applyHash = () => {
      const id = window.location.hash.slice(1);
      if (!isPlatform(id)) return;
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
    const previous = downloadPlatforms.indexOf(platform);
    const next = downloadPlatforms.indexOf(id);
    if (previous !== next) setDirection(next > previous ? 'next' : 'previous');
    setPlatform(id);
    setFileIndex(0);
    const url = `${window.location.pathname}${window.location.search}#${id}`;
    window.history.replaceState(null, '', url);
  }

  async function copy(value: string, kind: 'link' | 'command') {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(kind);
    } catch {
      setCopied(null);
    }
  }

  const platformLabel = tPlatform(`${platform}.label`);
  const command = active ? commandFor(platform, active.url) : '';
  const verify = active ? verifyFor(platform, active.file) : '';
  const downloadClass = buttonClassName({ variant: 'primary', size: 'lg', className: 'mt-6 w-fit' });

  const tabItems = downloadPlatforms.map((id) => ({
    id,
    label: (
      <>
        <PlatformIcon platform={id} size={15} />
        <span>{tPlatform(`${id}.label`)}</span>
        {isExperimentalPlatform(id) ? (
          <Badge tone="warning" className="hidden px-1.5 py-0 text-2xs sm:inline-flex">
            {tPlatform('experimentalBadge')}
          </Badge>
        ) : null}
      </>
    ),
  }));

  return (
    <div className="ui-card overflow-hidden">
      <div className="flex items-center overflow-x-auto border-b border-border px-3 py-2 sm:px-5">
        <CapsuleTabs
          idBase={tabsId}
          items={tabItems}
          value={platform}
          onChange={(id) => selectPlatform(id as DownloadPlatform)}
          label={t('platformsLabel')}
          className="w-fit"
        />
      </div>

      <div
        key={platform}
        id={`${tabsId}-panel`}
        role="tabpanel"
        aria-labelledby={`${tabsId}-tab-${platform}`}
        data-direction={direction}
        className={cn(
          'ui-tab-panel grid gap-10 p-5 sm:p-6',
          active
            ? 'lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:gap-12 lg:p-8'
            : 'lg:grid-cols-1 lg:p-8',
        )}
      >
        <div className="flex min-w-0 flex-col">
          {active ? (
            <>
              <fieldset>
                <legend className="text-xs font-medium text-foreground-muted">
                  {t('formatLabel')}
                </legend>

                {files.length > 1 ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {files.map((file, index) => (
                      <label key={file.file} className="cursor-pointer">
                        <input
                          type="radio"
                          name={formatName}
                          checked={index === fileIndex}
                          onChange={() => setFileIndex(index)}
                          className="ui-choice-input peer sr-only"
                        />
                        <span className="ui-choice-chip h-9 px-3 font-mono text-xs">
                          <span aria-hidden="true" className="ui-choice-dot" />
                          {file.format}
                        </span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <p className="mt-3">
                    <span className="ui-pill h-9 px-3 font-mono text-xs text-foreground">
                      {active.format}
                    </span>
                  </p>
                )}
              </fieldset>

              {isExperimentalPlatform(platform) ? (
                <div
                  role="note"
                  className="mt-5 rounded-2xl bg-warning-soft p-3 ring-1 ring-warning/30 ring-inset"
                >
                  <p className="flex items-center gap-1.5 text-xs font-medium text-warning-ink">
                    <WarningIcon />
                    {t('experimentalTitle')}
                  </p>
                  <p className="mt-1.5 text-xs text-foreground-muted">{t('experimentalBody')}</p>
                </div>
              ) : null}

              <a href={active.url} className={downloadClass}>
                {t('download', { platform: platformLabel, version: release.version })}
              </a>

              <p className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs text-foreground-muted">
                <span className="break-all text-foreground-muted">{active.file}</span>
                <span aria-hidden="true">·</span>
                <span>{t(`arch.${active.arch}`)}</span>
              </p>

              <p className="mt-3 max-w-sm text-xs text-foreground-muted">
                {t(`notes.${platform}`)}
              </p>
            </>
          ) : (
            <>
              <button type="button" disabled className={downloadClass}>
                {tPlatform('unavailable')}
              </button>

              <p className="mt-4 max-w-sm text-xs text-foreground-muted">
                {t('unavailableBody', { platform: platformLabel, version: release.version })}
              </p>
            </>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-x-2 gap-y-2 text-xs">
            <a
              href={release.notesUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="ui-btn-ghost ui-btn-capsule-hover ui-btn-motion inline-flex h-8 items-center gap-1.5 rounded-2xl px-2.5 text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <FileIcon />
              {t('releaseNotes')}
            </a>
            <a
              href={site.releasesUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="ui-btn-ghost ui-btn-capsule-hover ui-btn-motion inline-flex h-8 items-center gap-1.5 rounded-2xl px-2.5 text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <PackageIcon />
              {t('allFormats')}
            </a>
            {active ? (
              <button
                type="button"
                onClick={() => copy(active.url, 'link')}
                className="ui-btn-ghost ui-btn-capsule-hover ui-btn-motion inline-flex h-8 items-center gap-1.5 rounded-2xl px-2.5 text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <LinkIcon />
                {copied === 'link' ? t('linkCopied') : t('copyLink')}
              </button>
            ) : null}
          </div>
        </div>

        {active ? (
          <div className="flex min-w-0 flex-col gap-4">
            <p className="text-xs font-medium text-foreground-muted">{t('commandLabel')}</p>

            <div className="ui-well overflow-hidden">
              <div className="flex items-start gap-3 p-3">
                <span
                  aria-hidden="true"
                  className="font-mono text-xs text-foreground-muted select-none"
                >
                  $
                </span>
                <code className="min-w-0 flex-1 font-mono text-xs leading-relaxed break-all text-foreground-muted">
                  {command}
                </code>
                <IconButton
                  variant="ghost"
                  size="sm"
                  onClick={() => copy(command, 'command')}
                  aria-label={copied === 'command' ? t('commandCopied') : t('copyCommand')}
                  title={copied === 'command' ? t('commandCopied') : t('copyCommand')}
                  className="shrink-0"
                >
                  {copied === 'command' ? <CheckIcon /> : <CopyIcon />}
                </IconButton>
              </div>
              <p className="border-t border-border px-3 py-2 text-2xs text-foreground-muted">
                {t('commandHint')}
              </p>
            </div>

            <span role="status" aria-live="polite" className="sr-only">
              {copied === 'command' ? t('commandCopied') : copied === 'link' ? t('linkCopied') : ''}
            </span>

            <details className="ui-well group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-3 text-sm text-foreground transition-colors duration-150 hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent [&::-webkit-details-marker]:hidden">
                {t('verify')}
                <ChevronIcon />
              </summary>
              <div className="border-t border-border px-3 py-3">
                <p className="text-xs text-foreground-muted">{t('verifyBody')}</p>
                <code className="mt-3 block rounded-xl bg-code-bg px-2.5 py-2 font-mono text-2xs break-all text-foreground-muted ring-1 ring-border ring-inset">
                  {verify}
                </code>
                <a
                  href={release.checksumsUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg text-xs text-foreground-muted underline underline-offset-2 transition-colors duration-150 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <FileIcon />
                  {t('checksums')}
                </a>
              </div>
            </details>
          </div>
        ) : null}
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
    <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="shrink-0">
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
    <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="shrink-0">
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
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="shrink-0">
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
      className="shrink-0 text-foreground-muted transition-transform duration-150 group-open:rotate-180"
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
