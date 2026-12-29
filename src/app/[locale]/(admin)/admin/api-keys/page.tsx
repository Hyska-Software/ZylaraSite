import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';

import { AdminApiKeysPanel } from '@/components/admin/AdminApiKeysPanel';
import { routing } from '@/i18n/routing';

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ userId?: string | string[] }>;
};

export const dynamic = 'force-dynamic';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata({ params }: Pick<Props, 'params'>): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: 'AdminConsole' });
  return { title: t('meta.apiKeysTitle'), robots: { index: false, follow: false } };
}

export default async function AdminApiKeysPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const search = await searchParams;
  const raw = Array.isArray(search.userId) ? search.userId[0] : search.userId;
  const initialUserId = raw && UUID_RE.test(raw) ? raw : undefined;
  return <AdminApiKeysPanel initialUserId={initialUserId} />;
}
