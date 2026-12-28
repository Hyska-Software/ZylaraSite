import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';

import { ZylaraAnalyticsPanel } from '@/components/console/ZylaraAnalyticsPanel';
import { routing } from '@/i18n/routing';

type Props = { params: Promise<{ locale: string }> };

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: 'ZylaraConsole' });
  return {
    title: t('meta.analyticsTitle'),
    robots: { index: false, follow: false },
  };
}

export default async function AnalyticsPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return <ZylaraAnalyticsPanel />;
}
