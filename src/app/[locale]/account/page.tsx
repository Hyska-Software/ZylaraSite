import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';

import {
  BetaList,
  DeviceList,
  KeyValueList,
  NoticePanel,
  Panel,
} from '@/components/account/AccountPanels';
import { PixelScene } from '@/components/account/PixelScene';
import { SignOutButton } from '@/components/account/SignOutButton';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { ButtonLink, buttonClassName } from '@/components/ui/Button';
import { routing } from '@/i18n/routing';
import { getAccountSnapshot, type LicenseStatus } from '@/lib/account';
import { requireSession } from '@/lib/auth';
import { localizedPath } from '@/lib/locale';
import { getBetaReleases } from '@/lib/releases';
import { site } from '@/lib/site';

/**
 * Área de conta.
 *
 * A única página dinâmica do site: depende do cookie de sessão e de dados que
 * mudam (plano, dispositivos, builds de teste). Todo o resto continua
 * pré-renderizado.
 *
 * Ordem das decisões: sessão → dados do backend → render. Se o backend não está
 * configurado a página diz isso; se está e falhou, diz que falhou e oferece
 * recarregar. Nunca preenche o espaço com dado de exemplo.
 */

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  const t = await getTranslations({ locale, namespace: 'Account' });

  return {
    title: t('title'),
    robots: { index: false, follow: false },
  };
}

const PROVIDER_LABELS: Record<string, string> = {
  google: 'Google',
  github: 'GitHub',
  'microsoft-entra-id': 'Microsoft',
  sso: 'SSO',
};

function formatDate(locale: string, value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  try {
    return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(date);
  } catch {
    return null;
  }
}

function formatSize(bytes: number | undefined): string {
  if (!bytes) return '';
  const megabytes = bytes / 1024 / 1024;
  return megabytes >= 1 ? `${megabytes.toFixed(0)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export default async function AccountPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const session = await requireSession(locale, localizedPath(locale, '/account'));
  const email = session.user.email ?? '';

  const t = await getTranslations({ locale, namespace: 'Account' });
  const tAuth = await getTranslations({ locale, namespace: 'Auth' });

  const snapshot = await getAccountSnapshot(email);
  const releases = snapshot.source === 'upstream' ? await getBetaReleases() : [];
  const releaseList = releases.slice(0, 3);

  const statusLabel = (status: LicenseStatus) =>
    t(
      status === 'active'
        ? 'licenseStatusActive'
        : status === 'inactive'
          ? 'licenseStatusInactive'
          : status === 'expired'
            ? 'licenseStatusExpired'
            : 'licenseStatusUnknown',
    );

  return (
    <>
      <SiteHeader />

      <main id="main" className="container-page py-12">
        <div className="mx-auto w-full max-w-3xl">
          <PixelScene id="account" agents={['companion']}>
            <header className="flex flex-col items-start gap-4 px-6 py-8">
              <div className="max-w-full min-w-0 sm:max-w-sm">
                <p className="text-xs font-medium text-accent-ink">{t('eyebrow')}</p>
                <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
                  {t('title')}
                </h1>
                <p className="mt-2 truncate text-sm text-foreground-muted">
                  {t('signedInAs', { email })}
                </p>
              </div>
              <SignOutButton
                locale={locale}
                label={tAuth('signOut')}
                pendingLabel={tAuth('signingOut')}
              />
            </header>
          </PixelScene>

          <div className="mt-6">
            <Panel title={t('zylaraAiTitle')}>
              <p className="text-xs leading-relaxed text-foreground-muted">{t('zylaraAiBody')}</p>
              <div className="mt-3">
                <ButtonLink href="/billing" variant="secondary" size="sm">
                  {t('zylaraAiCta')}
                </ButtonLink>
              </div>
            </Panel>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Panel title={t('profileTitle')}>
              <KeyValueList
                items={[
                  { label: t('profileName'), value: session.user.name ?? '—' },
                  { label: t('profileEmail'), value: email || '—' },
                  {
                    label: t('profileProvider'),
                    value: session.user.provider
                      ? (PROVIDER_LABELS[session.user.provider] ?? session.user.provider)
                      : '—',
                  },
                ]}
              />
            </Panel>

            {snapshot.source === 'upstream' ? (
              <Panel title={t('licenseTitle')}>
                <KeyValueList
                  items={[
                    { label: t('licensePlan'), value: snapshot.account.license.plan ?? t('planNone') },
                    {
                      label: t('licenseStatus'),
                      value: statusLabel(snapshot.account.license.status),
                    },
                    ...(snapshot.account.license.seats
                      ? [
                          {
                            label: t('licenseSeats'),
                            value: String(snapshot.account.license.seats),
                          },
                        ]
                      : []),
                    ...(formatDate(locale, snapshot.account.license.renewsAt)
                      ? [
                          {
                            label: t('licenseRenewsAt'),
                            value: formatDate(locale, snapshot.account.license.renewsAt) ?? '',
                          },
                        ]
                      : []),
                  ]}
                />
              </Panel>
            ) : snapshot.source === 'unconfigured' ? (
              <NoticePanel title={t('unconfiguredTitle')} body={t('unconfiguredBody')} />
            ) : (
              <NoticePanel
                title={t('unavailableTitle')}
                body={t('unavailableBody')}
                action={
                  <a
                    href={localizedPath(locale, '/account')}
                    className={buttonClassName({ variant: 'secondary', size: 'sm' })}
                  >
                    {t('retry')}
                  </a>
                }
              />
            )}
          </div>

          {snapshot.source === 'upstream' ? (
            <div className="mt-4 flex flex-col gap-4">
              <Panel title={t('devicesTitle')} description={t('devicesDescription')}>
                <DeviceList
                  devices={snapshot.account.devices.map((device) => ({
                    id: device.id,
                    name: device.name,
                    platform: device.platform,
                    lastSeen: formatDate(locale, device.lastSeenAt) ?? '',
                  }))}
                  empty={t('devicesEmpty')}
                  lastSeenLabel={t('deviceLastSeen')}
                />
              </Panel>

              <Panel title={t('betaTitle')} description={t('betaDescription')}>
                {snapshot.account.betaAccess ? (
                  <BetaList
                    releases={releaseList.map((release) => ({
                      version: release.version,
                      published: formatDate(locale, release.publishedAt) ?? '',
                      notesHref: release.notesUrl,
                      files: release.files.slice(0, 4).map((file) => ({
                        label: `${file.format} · ${file.arch}`,
                        href: `/api/account/download/${release.tag}/${encodeURIComponent(file.file)}`,
                        size: formatSize(file.size),
                      })),
                    }))}
                    labels={{
                      empty: t('betaEmpty'),
                      notes: t('betaNotes'),
                      download: t('betaDownload'),
                    }}
                  />
                ) : (
                  <p className="text-xs text-foreground-muted">{t('betaNotEntitled')}</p>
                )}
              </Panel>
            </div>
          ) : null}

          <p className="mt-8 text-xs text-foreground-muted">
            <a
              href={site.issuesUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="underline-offset-4 transition-colors hover:text-foreground hover:underline"
            >
              {t('support')}
            </a>
          </p>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
