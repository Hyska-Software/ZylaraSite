import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { SignInPanel } from '@/components/account/SignInPanel';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { signInProviders } from '@/auth.config';
import { routing } from '@/i18n/routing';

type Props = { params: Promise<{ locale: string }> };

/**
 * Entrada do SSO.
 *
 * Página estática por idioma: a lista de provedores é resolvida no build a
 * partir das variáveis de ambiente, e o `?next=`/`?error=` são lidos no cliente
 * dentro de `<Suspense>` (sem isso, `useSearchParams` desativaria a geração
 * estática). A rota não é indexada: é fluxo de conta, não conteúdo.
 */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  const t = await getTranslations({ locale, namespace: 'Auth' });

  return {
    title: t('title'),
    description: t('subtitle'),
    robots: { index: false, follow: false },
  };
}

export default async function SignInPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const t = await getTranslations({ locale, namespace: 'Auth' });
  const providers = signInProviders();

  return (
    <>
      <SiteHeader />

      <main id="main" className="container-page flex min-h-[70vh] items-center py-16">
        <div className="mx-auto w-full max-w-md">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">{t('title')}</h1>
          <p className="mt-2 text-sm leading-relaxed text-foreground-muted">{t('subtitle')}</p>

          <Suspense fallback={<div className="mt-8 h-11 w-full rounded-full bg-surface-hover/60" />}>
            <SignInPanel providers={providers} />
          </Suspense>

          <p className="mt-6 text-xs leading-relaxed text-foreground-subtle">{t('termsNote')}</p>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
