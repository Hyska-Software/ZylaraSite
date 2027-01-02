import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { headers } from 'next/headers';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { PixelScene } from '@/components/account/PixelScene';
import { SignInPanel } from '@/components/account/SignInPanel';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { ButtonLink } from '@/components/ui/Button';
import { signInProviders } from '@/auth.config';
import { routing } from '@/i18n/routing';
import { zylaraAuthUrl } from '@/lib/zylara/client';
import { zylaraApiUrl } from '@/lib/zylara/config';
import { zylaraReturnPath } from '@/lib/zylara/routes';

// A CSP com nonce do middleware exige renderização dinâmica por requisição.
export const dynamic = 'force-dynamic';

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/**
 * Entrada do site.
 *
 * Com provedor de SSO configurado (`AUTH_*`), mostra os botões do provedor
 * (Auth.js) e o card da conta ZylaraAI. Sem provedor de SSO — o caso de
 * produção —, o login é o da conta ZylaraAI: links para `/login` e `/signup` do
 * zylara-api com `return_to` absoluto do site (a API só aceita a origem de
 * `PUBLIC_WEB_URL`). Sem SSO e sem console, cai na nota de "não configurado".
 *
 * A rota não é indexada: é fluxo de conta, não conteúdo.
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

/** Origem pública desta requisição (host/proto do proxy), usada no return_to. */
async function requestOrigin(): Promise<string> {
  const list = await headers();
  const host = (list.get('x-forwarded-host') ?? list.get('host') ?? '').split(',')[0]?.trim();
  if (!host) return 'https://www.zylara.dev';
  const proto =
    (list.get('x-forwarded-proto') ?? '').split(',')[0]?.trim() ||
    (/^(localhost|127\.0\.0\.1|\[::1\])(:|$)/.test(host) ? 'http' : 'https');
  return `${proto}://${host}`;
}

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function SignInPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const t = await getTranslations({ locale, namespace: 'Auth' });
  const tConsole = await getTranslations({ locale, namespace: 'ZylaraConsole' });
  const providers = signInProviders();
  const apiUrl = zylaraApiUrl();
  const zylaraOnly = providers.length === 0 && apiUrl !== null;

  let zylara: { login: string; signup: string } | null = null;
  if (zylaraOnly && apiUrl) {
    const query = await searchParams;
    const target = zylaraReturnPath(locale, firstValue(query.next));
    const returnTo = new URL(target, await requestOrigin()).toString();
    zylara = {
      login: zylaraAuthUrl(apiUrl, 'login', returnTo),
      signup: zylaraAuthUrl(apiUrl, 'signup', returnTo),
    };
  }

  return (
    <>
      <SiteHeader />

      <main id="main" className="container-page flex min-h-[70vh] items-center py-16">
        <div className="mx-auto w-full max-w-md">
          <PixelScene id="signin" agents={['guardian', 'coder']}>
            <header className="px-6 pt-8 pb-16">
              <h1 className="max-w-[16rem] text-2xl font-semibold tracking-tight text-foreground">
                {t('title')}
              </h1>
            </header>
          </PixelScene>
          <p className="mt-5 text-sm leading-relaxed text-foreground-muted">
            {zylaraOnly ? tConsole('common.loginBody') : t('subtitle')}
          </p>

          <Suspense fallback={<div className="ui-well mt-8 h-10 w-full" />}>
            <SignInPanel providers={providers} zylara={zylara} />
          </Suspense>

          {zylaraOnly ? null : (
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
          )}

          <p className="mt-6 text-xs leading-relaxed text-foreground-muted">{t('termsNote')}</p>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
