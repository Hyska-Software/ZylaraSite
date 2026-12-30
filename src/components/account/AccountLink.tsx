'use client';

import { useLocale, useTranslations } from 'next-intl';
import { signOut as signOutSite, useSession } from 'next-auth/react';
import { useEffect, useId, useRef, useState } from 'react';

import { Spinner } from '@/components/ui/Spinner';
import { Link, usePathname } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import { cn } from '@/lib/cn';
import { localizedPath, stripLocale } from '@/lib/locale';
import { zylaraApi, zylaraAuthUrl } from '@/lib/zylara/client';
import { publicZylaraApiUrl } from '@/lib/zylara/public';
import { consolePaths } from '@/lib/zylara/routes';

/**
 * Entrada da conta no cabeçalho.
 *
 * A sessão do site é lida no cliente (`useSession`), não no layout: ler cookie
 * no servidor transformaria todas as páginas em dinâmicas e a documentação
 * deixaria de ser estática. Como o console ZylaraAI usa outro cookie (no
 * domínio da API), o botão também consulta `/v1/account/overview` com
 * `credentials: include` para refletir o login feito no console ou pelo app.
 *
 * Deslogado, mostra “Entrar” e leva direto ao login do console ZylaraAI, com
 * retorno à página atual do console ou à aba de cobrança para páginas do site.
 * Logado, o avatar com as iniciais abre um menu de contexto com o atalho para
 * a página de perfil e a ação de sair. A foto de perfil ainda não pode ser
 * alterada.
 */
export function AccountLink({
  variant = 'header',
  className,
}: {
  variant?: 'header' | 'full';
  className?: string;
}) {
  const t = useTranslations('Nav');
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const { data, status } = useSession();
  const [zylaraAccount, setZylaraAccount] = useState<{
    email: string;
    name: string;
  } | null>(null);
  const [zylaraChecked, setZylaraChecked] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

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

  // Trocar de página fecha o menu.
  useEffect(() => {
    setMenuOpen(false);
    setSignOutError(false);
  }, [pathname]);

  // Clique fora ou Esc fecha o menu; Esc devolve o foco ao gatilho.
  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setMenuOpen(false);
      triggerRef.current?.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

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
    const apiUrl = publicZylaraApiUrl();
    const onConsole = isConsolePath(pathname);
    const returnTarget =
      onConsole && typeof window !== 'undefined'
        ? `${window.location.pathname}${window.location.search}`
        : localizedPath(locale, consolePaths.billing);
    const loginUrl =
      apiUrl && typeof window !== 'undefined'
        ? zylaraAuthUrl(apiUrl, 'login', new URL(returnTarget, window.location.origin).toString())
        : null;
    if (loginUrl) {
      return (
        <a href={loginUrl} aria-label={label} className={cn(base, size, className)}>
          <AccountGlyph />
          <span className={variant === 'full' ? undefined : 'hidden lg:inline'}>{label}</span>
        </a>
      );
    }
    return (
      <Link href="/signin" aria-label={label} className={cn(base, size, className)}>
        <AccountGlyph />
        <span className={variant === 'full' ? undefined : 'hidden lg:inline'}>{label}</span>
      </Link>
    );
  }

  const email = siteUser?.email ?? zylaraAccount?.email ?? null;
  const name = siteUser?.name ?? zylaraAccount?.name ?? null;
  const label = email ? t('accountSignedIn', { email }) : t('account');
  const displayName = name?.trim() || email || t('account');

  const signOut = async () => {
    setSigningOut(true);
    setSignOutError(false);
    try {
      if (zylaraAccount) {
        const apiUrl = publicZylaraApiUrl();
        if (!apiUrl) throw new Error('ZylaraAI API URL indisponível');
        await zylaraApi.logout(apiUrl);
        setZylaraAccount(null);
      }
      if (siteUser) {
        await signOutSite({ redirect: false });
      }
      setMenuOpen(false);
      window.dispatchEvent(new Event('zylara:session-changed'));
      window.location.reload();
    } catch {
      setSignOutError(true);
      setSigningOut(false);
    }
  };

  return (
    <div
      ref={rootRef}
      className={cn('relative', variant === 'full' ? 'w-full' : undefined, className)}
      onBlur={(event) => {
        if (signingOut) return;
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
        setMenuOpen(false);
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        aria-controls={menuId}
        onClick={() => {
          setMenuOpen((open) => !open);
          setSignOutError(false);
        }}
        className={cn(
          base,
          variant === 'full'
            ? 'h-10 w-full justify-start rounded-2xl px-2.5 text-sm'
            : 'size-9 shrink-0 rounded-full px-0',
          menuOpen && 'ui-btn-active',
        )}
      >
        <ProfileAvatar name={name} email={email} />
        {variant === 'full' ? (
          <>
            <span className="min-w-0 flex-1 truncate text-left">{email || displayName}</span>
            <ChevronGlyph open={menuOpen} />
          </>
        ) : null}
      </button>

      {menuOpen ? (
        <div
          className={cn(
            variant === 'full' ? 'mt-2' : 'absolute right-0 top-full z-50 w-64 pt-2',
          )}
        >
          <div id={menuId} role="menu" aria-label={t('menuLabel')} className="ui-popover p-1.5">
            <div className="px-2.5 py-2">
              <p className="truncate text-sm font-medium text-foreground">{displayName}</p>
              {email && displayName !== email ? (
                <p className="mt-0.5 truncate text-xs text-foreground-muted">{email}</p>
              ) : null}
            </div>
            <div role="separator" className="my-1 border-t border-border" />

            {siteUser ? (
              <Link
                href="/account"
                role="menuitem"
                onClick={() => setMenuOpen(false)}
                className="ui-menu-item flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
              >
                <AccountGlyph />
                <span>{t('menuAccount')}</span>
              </Link>
            ) : null}

            {zylaraAccount ? (
              <Link
                href="/profile"
                role="menuitem"
                onClick={() => setMenuOpen(false)}
                className="ui-menu-item flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
              >
                <AccountGlyph />
                <span>{t('menuProfile')}</span>
              </Link>
            ) : null}

            <div role="separator" className="my-1 border-t border-border" />

            <button
              type="button"
              role="menuitem"
              disabled={signingOut}
              onClick={() => void signOut()}
              className="ui-menu-item flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent disabled:pointer-events-none disabled:opacity-50"
            >
              {signingOut ? <Spinner /> : <SignOutGlyph />}
              <span>{signingOut ? t('menuSigningOut') : t('menuSignOut')}</span>
            </button>
            {signOutError ? (
              <p role="alert" className="px-2.5 pb-1 pt-1 text-2xs leading-relaxed text-danger">
                {t('menuError')}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

const CONSOLE_PATHS = new Set<string>(Object.values(consolePaths));

function isConsolePath(pathname: string): boolean {
  const logical = stripLocale(pathname);
  return Array.from(CONSOLE_PATHS).some(
    (path) => logical === path || logical.startsWith(`${path}/`),
  );
}

function ProfileAvatar({ name, email }: { name?: string | null; email?: string | null }) {
  const source = (name?.trim() || email?.trim() || '').replace(/^@/, '');
  const initial = source ? (Array.from(source)[0]?.toLocaleUpperCase() ?? '') : '';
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

function ChevronGlyph({ open }: { open: boolean }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      aria-hidden="true"
      className={cn('shrink-0 text-foreground-subtle transition-transform', open && 'rotate-180')}
    >
      <path
        d="m3.5 5.25 3.5 3.5 3.5-3.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SignOutGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="shrink-0">
      <path
        d="M6.5 2.5h-2a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h2M10 11l3-3-3-3M13 8H6.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
