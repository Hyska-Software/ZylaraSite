import type { ReactNode } from 'react';
import { hasLocale } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';

import { ZylaraConsoleShell } from '@/components/console/ZylaraConsoleShell';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { routing } from '@/i18n/routing';
import { zylaraApiUrl } from '@/lib/zylara/config';

/**
 * Casca do console ZylaraAI (`/profile`, `/billing`, `/api-keys`, `/usage`, `/analytics`).
 *
 * Dinâmica de propósito: `ZYLARA_API_URL` é lida no runtime do servidor e o
 * console depende da sessão do zylara-api (cookie no domínio da API), não do
 * SSO/Auth.js da página `/account`.
 */
export const dynamic = 'force-dynamic';

type Props = {
  children: ReactNode;
  params: Promise<{ locale: string }>;
};

export default async function ConsoleLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const apiUrl = zylaraApiUrl();

  return (
    <>
      <SiteHeader />
      <main id="main" className="container-page py-10 md:py-14">
        <div className="mx-auto w-full max-w-5xl">
          <ZylaraConsoleShell apiUrl={apiUrl}>{children}</ZylaraConsoleShell>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
