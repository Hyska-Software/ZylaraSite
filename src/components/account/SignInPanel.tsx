'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { useFormStatus } from 'react-dom';

import type { ProviderSummary } from '@/auth.config';
import type { Locale } from '@/i18n/routing';
import { signInWithProvider } from '@/lib/authActions';
import { localizedPath } from '@/lib/locale';
import { Button, buttonClassName } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';

/**
 * Botões de entrada.
 *
 * Com provedor de SSO (`AUTH_*`) configurado, são os botões do Auth.js: o
 * `next` vem da query string e é validado de novo no servidor; aqui ele só
 * evita perder o destino entre o clique e o retorno do IdP. O destino padrão é
 * `/account` no idioma da página — sem isso, quem lê em português voltaria para
 * a versão em inglês.
 *
 * Sem provedor de SSO, os botões são os da conta ZylaraAI (links absolutos para
 * `/login` e `/signup` do zylara-api montados no servidor com `return_to`). Se
 * nem o console estiver disponível, mostra a nota de configuração.
 *
 * O erro devolvido pelo Auth.js (`?error=AccessDenied`) é traduzido para uma
 * frase; o código cru vai para `data-code`, útil no suporte.
 */
export function SignInPanel({
  providers,
  zylara,
}: {
  providers: ProviderSummary[];
  zylara: { login: string; signup: string } | null;
}) {
  const t = useTranslations('Auth');
  const tConsole = useTranslations('ZylaraConsole.common');
  const params = useSearchParams();
  const locale = useLocale() as Locale;

  const next = params.get('next') ?? localizedPath(locale, '/account');
  const error = params.get('error');

  if (providers.length === 0) {
    if (zylara) {
      return (
        <div className="mt-8 flex flex-col gap-2">
          <a
            href={zylara.login}
            className={buttonClassName({ variant: 'primary', size: 'lg', className: 'w-full' })}
          >
            {tConsole('signIn')}
          </a>
          <a
            href={zylara.signup}
            className={buttonClassName({ variant: 'secondary', size: 'lg', className: 'w-full' })}
          >
            {tConsole('signUp')}
          </a>
        </div>
      );
    }
    return (
      <div className="ui-info-card mt-8 p-5">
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
        <p
          role="alert"
          className="mb-1 rounded-2xl bg-danger-soft px-3 py-2 text-xs leading-relaxed text-danger-ink ring-1 ring-danger/25 ring-inset"
          data-code={error ?? undefined}
        >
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
    <Button
      type="submit"
      variant="secondary"
      size="lg"
      disabled={pending}
      aria-busy={pending}
      className="w-full"
    >
      {pending ? <Spinner /> : null}
      {label}
    </Button>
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
