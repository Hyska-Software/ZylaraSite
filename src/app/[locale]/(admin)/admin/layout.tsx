import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';

import { AdminConsoleShell } from '@/components/admin/AdminConsoleShell';
import { routing } from '@/i18n/routing';
import { zylaraApiUrl } from '@/lib/zylara/config';

/**
 * Console administrativo privado. Não usa SiteHeader/SiteFooter e não é
 * linkado em nenhuma navegação pública; a sessão vive no cookie host-only do
 * domínio da API e é verificada no cliente contra `/v1/admin/auth/session`.
 */
export const dynamic = 'force-dynamic';

type Props = {
  children: ReactNode;
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: Omit<Props, 'children'>): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: 'AdminConsole' });
  return {
    title: t('meta.title'),
    description: t('meta.description'),
    robots: { index: false, follow: false, nocache: true },
  };
}

export default async function AdminLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const apiUrl = zylaraApiUrl();

  return (
    <main id="main" className="container-page py-8 md:py-10">
      <div className="mx-auto w-full max-w-6xl">
        <AdminConsoleShell apiUrl={apiUrl}>{children}</AdminConsoleShell>
      </div>
    </main>
  );
}
