import { getTranslations } from 'next-intl/server';
import { AnimatedZylara } from '@/components/brand/AnimatedZylara';
import { DownloadOptions } from '@/components/ui/DownloadOptions';
import { site, type LatestRelease } from '@/lib/site';

export async function DownloadSection({ release }: { release: LatestRelease }) {
  const t = await getTranslations('Download');
  return (
    <section
      id="download"
      aria-labelledby="download-title"
      className="bg-surface pt-16 pb-12 md:pt-24"
    >
      <div className="container-page">
        <div className="flex flex-col items-center text-center">
          <AnimatedZylara size={84} />
          <h2
            id="download-title"
            className="mt-4 text-3xl font-semibold tracking-tighter sm:text-5xl"
          >
            {t('title')}
          </h2>
          <p className="text-foreground-muted mt-4 max-w-xl text-balance sm:text-lg">
            {t('subtitle')}
          </p>
          <a
            href={release.notesUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="text-accent-ink mt-3 text-sm hover:underline"
          >
            {t('latest', { version: release.version })}
          </a>
        </div>
        <div className="mt-12">
          <DownloadOptions release={release} />
        </div>
        <p className="text-foreground-muted mt-5 text-sm">
          {t('note')}{' '}
          <a
            href={site.docsUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="hover:text-foreground underline underline-offset-2"
          >
            {t('guideLink')}
          </a>{' '}
          <span aria-hidden="true">·</span>{' '}
          <a
            href={release.checksumsUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="hover:text-foreground underline underline-offset-2"
          >
            {t('checksums')}
          </a>
        </p>
      </div>
    </section>
  );
}
