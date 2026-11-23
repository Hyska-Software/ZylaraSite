'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { useFormStatus } from 'react-dom';

import type { ProviderSummary } from '@/auth.config';
import type { Locale } from '@/i18n/routing';
import { signInWithProvider } from '@/lib/authActions';
import { localizedPath } from '@/lib/locale';

/**
 * Botões de SSO.
 *
 * O `next` vem da query string e é validado de novo no servidor; aqui ele só
 * evita perder o destino entre o clique e o retorno do IdP. O destino padrão é
 * `/account` no idioma da página — sem isso, quem lê em português voltaria para
 * a versão em inglês.
 *
 * O erro devolvido pelo Auth.js (`?error=AccessDenied`) é traduzido para uma
 * frase; o código cru vai para `data-code`, útil no suporte.
 */
export function SignInPanel({ providers }: { providers: ProviderSummary[] }) {
  const t = useTranslations('Auth');
  const params = useSearchParams();
  const locale = useLocale() as Locale;

  const next = params.get('next') ?? localizedPath(locale, '/account');
  const error = params.get('error');

  if (providers.length === 0) {
    return (
      <div className="mt-8 rounded-2xl border border-border bg-surface-raised p-5">
        <p className="text-sm font-medium text-foreground">{t('unconfiguredTitle')}</p>
        <p className="mt-2 text-xs leading-relaxed text-foreground-muted">
          {t('unconfiguredBody')}
        </p>
      </div>
    );
  }

  const message = error ? ERROR_MESSAGES[error as keyof typeof ERROR_MESSAGES] ?? 'errorUnknown' : null;

  return (
    <div className="mt-8 flex flex-col gap-2">
      {message ? (
        <p className="mb-2 text-xs leading-relaxed text-danger" data-code={error ?? undefined}>
          {t(message)}
        </p>
      ) : null}

      {providers.map((provider) => (
        <form key={provider.id} action={signInWithProvider.bind(null, provider.id, next)}>
          <ProviderButton label={t('continueWith', { provider: provider.name })} />
        </form>
      ))}
    </div>
  );
}

function ProviderButton({ label }: { label: string }) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="flex h-11 w-full items-center justify-center gap-2 rounded-full border border-border-strong bg-surface-raised text-sm font-medium text-foreground transition-colors duration-150 hover:bg-surface-hover disabled:opacity-60"
    >
      {pending ? (
        <span
          aria-hidden="true"
          className="size-3.5 animate-spin rounded-full border border-current border-t-transparent"
        />
      ) : null}
      {label}
    </button>
  );
}

/** Códigos do Auth.js → chave de mensagem. O resto cai em `errorUnknown`. */
const ERROR_MESSAGES = {
  AccessDenied: 'errorAccessDenied',
  OAuthAccountNotLinked: 'errorAccountNotLinked',
  OAuthSignin: 'errorOAuth',
  OAuthCallback: 'errorOAuth',
  Configuration: 'errorConfiguration',
} as const;
