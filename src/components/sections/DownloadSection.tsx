import { getTranslations } from 'next-intl/server';
import { ScrollAgent } from '@/components/agents/ScrollAgent';
import { DownloadOptions } from '@/components/ui/DownloadOptions';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { getLatestRelease } from '@/lib/releases';
import { site } from '@/lib/site';
import { Badge } from '@/components/ui/Badge';

export async function DownloadSection() {
  const t = await getTranslations('Download');
  const release = await getLatestRelease();

  return (
    <section
      id="download"
      aria-labelledby="download-title"
      className="scroll-mt-24 bg-surface py-20 md:py-28"
    >
      <div className="container-page relative">
        <ScrollAgent id="assistant" size={48} className="top-16 right-0 hidden xl:block" />

        <SectionHeading
          eyebrow={t('eyebrow')}
          title={t('title')}
          subtitle={t('subtitle')}
          id="download-title"
        />

        <p className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-foreground-muted">
          <Badge tone="success" dot>
            {t('latest', { version: release.version })}
          </Badge>
          <span aria-hidden="true">·</span>
          <span>{t('platforms')}</span>
        </p>

        <div className="mt-10">
          <DownloadOptions release={release} />
        </div>

        <p className="mt-6 text-xs text-foreground-muted">
          {t('note')}{' '}
          <a
            href={site.docsUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="underline underline-offset-2 transition-colors hover:text-foreground"
          >
            {t('guideLink')}
          </a>{' '}
          <span aria-hidden="true">·</span>{' '}
          <a
            href={release.checksumsUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="underline underline-offset-2 transition-colors hover:text-foreground"
          >
            {t('checksums')}
          </a>
        </p>
      </div>
    </section>
  );
}
