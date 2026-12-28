'use client';

import { useTranslations } from 'next-intl';
import { useSession } from 'next-auth/react';
import { useEffect, useState } from 'react';

import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import { zylaraApi } from '@/lib/zylara/client';
import { publicZylaraApiUrl } from '@/lib/zylara/public';

/**
 * Entrada da conta no cabeçalho.
 *
 * A sessão é lida no cliente (`useSession`), não no layout: ler cookie no
 * servidor transformaria todas as páginas em dinâmicas e a documentação deixaria
 * de ser estática. Enquanto a resposta de `/api/auth/session` não chega, o
 * espaço fica reservado para a navbar não pular.
 *
 * Sem provedor configurado nada aqui quebra: a página `/signin` explica o que
 * falta e a sessão simplesmente não existe.
 */
export function AccountLink({
  variant = 'header',
  className,
}: {
  variant?: 'header' | 'full';
  className?: string;
}) {
  const t = useTranslations('Nav');
  const { data, status } = useSession();
  const [zylaraAccount, setZylaraAccount] = useState<{
    email: string;
    name: string;
  } | null>(null);
  const [zylaraChecked, setZylaraChecked] = useState(false);

  // A sessão ZylaraAI vive no domínio da API (cookie HttpOnly) e é separada do
  // SSO do site. O cabeçalho a consulta para refletir o login feito no console
  // ou pelo fluxo OAuth do app desktop.
  useEffect(() => {
    const apiUrl = publicZylaraApiUrl();
    if (!apiUrl) {
      setZylaraChecked(true);
      return;
    }
    let active = true;
    let sequence = 0;

    const refresh = () => {
      const current = ++sequence;
      zylaraApi
        .overview(apiUrl)
        .then((overview) => {
          if (active && current === sequence) {
            setZylaraAccount({
              email: overview.account.email,
              name: overview.account.name,
            });
            setZylaraChecked(true);
          }
        })
        .catch(() => {
          if (active && current === sequence) {
            setZylaraAccount(null);
            setZylaraChecked(true);
          }
        });
    };

    refresh();
    const onSessionChanged = () => refresh();
    const onFocus = () => refresh();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    window.addEventListener('zylara:session-changed', onSessionChanged);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      active = false;
      window.removeEventListener('zylara:session-changed', onSessionChanged);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const base =
    'ui-btn-ghost ui-btn-capsule-hover ui-btn-motion inline-flex items-center justify-center gap-2 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';
  const size =
    variant === 'full'
      ? 'h-10 w-full justify-start rounded-2xl px-3 text-sm'
      : 'h-9 rounded-2xl px-3 text-xs';

  const siteUser = data?.user ?? null;
  const siteSignedIn = Boolean(siteUser);
  const zylaraSignedIn = Boolean(zylaraAccount);
  const signedIn = siteSignedIn || zylaraSignedIn;
  const waiting = status === 'loading' || (!siteSignedIn && !zylaraChecked);

  if (waiting) {
    return (
      <span
        aria-hidden="true"
        className={cn(base, size, 'pointer-events-none bg-surface-hover/50', className)}
      />
    );
  }

  if (!signedIn) {
    const label = t('signIn');
    return (
      <Link
        href="/signin"
        aria-label={label}
        className={cn(base, size, className)}
      >
        <AccountGlyph />
        <span className={variant === 'full' ? undefined : 'hidden lg:inline'}>{label}</span>
      </Link>
    );
  }

  const email = siteUser?.email ?? zylaraAccount?.email ?? null;
  const name = siteUser?.name ?? zylaraAccount?.name ?? null;
  const label = email ? t('accountSignedIn', { email }) : t('account');
  const href = siteSignedIn ? '/account' : '/billing';

  return (
    <Link
      href={href}
      aria-label={label}
      title={label}
      className={cn(
        base,
        variant === 'full'
          ? 'h-10 w-full justify-start rounded-2xl px-2.5 text-sm'
          : 'size-9 shrink-0 rounded-full px-0',
        className,
      )}
    >
      <ProfileAvatar name={name} email={email} />
      {variant === 'full' ? (
        <span className="min-w-0 truncate">{email || name || t('account')}</span>
      ) : null}
    </Link>
  );
}

function ProfileAvatar({ name, email }: { name?: string | null; email?: string | null }) {
  const source = (name?.trim() || email?.trim() || '').replace(/^@/, '');
  const initial = source ? Array.from(source)[0]?.toLocaleUpperCase() : '';
  return (
    <span
      aria-hidden="true"
      className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent-soft font-mono text-2xs font-semibold text-accent-ink ring-1 ring-inset ring-accent/35"
    >
      {initial || <AccountGlyph />}
    </span>
  );
}

function AccountGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="shrink-0">
      <circle cx="8" cy="5.5" r="2.6" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="M3.4 13.2c.6-2.2 2.4-3.4 4.6-3.4s4 1.2 4.6 3.4"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
