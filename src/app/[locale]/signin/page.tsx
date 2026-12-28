import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { SignInPanel } from '@/components/account/SignInPanel';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { ButtonLink } from '@/components/ui/Button';
import { signInProviders } from '@/auth.config';
import { routing } from '@/i18n/routing';

// A CSP com nonce do middleware exige renderização dinâmica por requisição.
export const dynamic = 'force-dynamic';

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

          <Suspense fallback={<div className="ui-well mt-8 h-10 w-full" />}>
            <SignInPanel providers={providers} />
          </Suspense>

          <div className="ui-info-card mt-6 p-5">
            <p className="text-sm font-medium text-foreground">{t('zylaraAiTitle')}</p>
            <p className="mt-2 text-xs leading-relaxed text-foreground-muted">
              {t('zylaraAiBody')}
            </p>
            <div className="mt-3">
              <ButtonLink href="/billing" variant="secondary" size="sm">
                {t('zylaraAiCta')}
              </ButtonLink>
            </div>
          </div>

          <p className="mt-6 text-xs leading-relaxed text-foreground-muted">{t('termsNote')}</p>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
