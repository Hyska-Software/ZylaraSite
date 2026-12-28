import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';

import { AdminUserDetailPanel } from '@/components/admin/AdminUserDetailPanel';
import { routing } from '@/i18n/routing';

type Props = { params: Promise<{ locale: string; id: string }> };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: 'AdminConsole' });
  return { title: t('meta.userTitle'), robots: { index: false, follow: false } };
}

export default async function AdminUserDetailPage({ params }: Props) {
  const { locale, id } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  if (!UUID_RE.test(id)) notFound();
  setRequestLocale(locale);
  return <AdminUserDetailPanel userId={id} />;
}
