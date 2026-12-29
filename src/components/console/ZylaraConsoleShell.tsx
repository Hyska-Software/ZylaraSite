'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { Link, usePathname } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import { zylaraApi, zylaraAuthUrl, zylaraErrorKey } from '@/lib/zylara/client';
import { consolePaths } from '@/lib/zylara/routes';
import type { ZylaraOverview } from '@/lib/zylara/types';

import { ConsoleCard, ConsoleNotice } from './ZylaraConsoleUi';

type ConsoleContextValue = {
  apiUrl: string;
  overview: ZylaraOverview;
  setOverview: (overview: ZylaraOverview) => void;
  refreshOverview: () => Promise<void>;
  onUnauthorized: () => void;
};

const ConsoleContext = createContext<ConsoleContextValue | null>(null);

export function useZylaraConsole(): ConsoleContextValue {
  const context = useContext(ConsoleContext);
  if (!context) throw new Error('useZylaraConsole precisa estar dentro de <ZylaraConsoleShell>.');
  return context;
}

/** Erro da API já como chave de mensagem (`ZylaraConsole.errors.*`). */
export function consoleErrorKey(error: unknown): string {
  return `errors.${zylaraErrorKey(error)}`;
}

export function ZylaraConsoleShell({
  apiUrl,
  children,
}: {
  apiUrl: string | null;
  children: ReactNode;
}) {
  const t = useTranslations('ZylaraConsole');
  if (!apiUrl) {
    return (
      <ConsoleCard title={t('common.unconfiguredTitle')}>
        <p className="max-w-2xl text-sm leading-relaxed text-foreground-muted">
          {t('common.unconfiguredBody')}
        </p>
      </ConsoleCard>
    );
  }
  return <ConfiguredShell apiUrl={apiUrl}>{children}</ConfiguredShell>;
}

function ConfiguredShell({ apiUrl, children }: { apiUrl: string; children: ReactNode }) {
  const t = useTranslations('ZylaraConsole');
  const pathname = usePathname();
  const [status, setStatus] = useState<'loading' | 'ready' | 'signed-out' | 'error'>('loading');
  const [overview, setOverview] = useState<ZylaraOverview | null>(null);
  const [errorKey, setErrorKey] = useState('errors.unknown');
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'refresh' | 'signOut' | null>(null);

  const applyError = useCallback((error: unknown) => {
    const key = consoleErrorKey(error);
    if (key === 'errors.unauthorized') {
      setOverview(null);
      setStatus('signed-out');
      window.dispatchEvent(new Event('zylara:session-changed'));
      return;
    }
    setErrorKey(key);
    setStatus('error');
  }, []);

  useEffect(() => {
    let active = true;
    setStatus('loading');
    zylaraApi
      .overview(apiUrl)
      .then((data) => {
        if (!active) return;
        setOverview(data);
        setStatus('ready');
      })
      .catch((error: unknown) => {
        if (active) applyError(error);
      });
    return () => {
      active = false;
    };
  }, [apiUrl, applyError]);

  const refreshOverview = useCallback(async () => {
    setBusy('refresh');
    setActionError(null);
    try {
      const data = await zylaraApi.overview(apiUrl);
      setOverview(data);
      setStatus('ready');
    } catch (error) {
      applyError(error);
    } finally {
      setBusy(null);
    }
  }, [apiUrl, applyError]);

  const onUnauthorized = useCallback(() => {
    setOverview(null);
    setStatus('signed-out');
    window.dispatchEvent(new Event('zylara:session-changed'));
  }, []);

  const contextValue = useMemo<ConsoleContextValue | null>(
    () =>
      overview
        ? {
            apiUrl,
            overview,
            setOverview: (next) => {
              setOverview(next);
              setStatus('ready');
            },
            refreshOverview,
            onUnauthorized,
          }
        : null,
    [apiUrl, overview, refreshOverview, onUnauthorized],
  );

  const signIn = (mode: 'login' | 'signup') => {
    window.location.assign(zylaraAuthUrl(apiUrl, mode, window.location.href));
  };

  const signOut = async () => {
    setBusy('signOut');
    setActionError(null);
    try {
      await zylaraApi.logout(apiUrl);
      setOverview(null);
      setStatus('signed-out');
      window.dispatchEvent(new Event('zylara:session-changed'));
    } catch (error) {
      setActionError(consoleErrorKey(error));
    } finally {
      setBusy(null);
    }
  };

  if (status === 'loading') {
    return (
      <ConsoleCard title={t('common.title')}>
        <p className="flex items-center gap-2 text-sm text-foreground-muted">
          <Spinner />
          {t('common.sessionChecking')}
        </p>
      </ConsoleCard>
    );
  }

  if (status === 'signed-out') {
    return (
      <div className="ui-card p-6 sm:p-8">
        <p className="text-xs font-medium text-foreground-muted">{t('common.eyebrow')}</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
          {t('common.loginTitle')}
        </h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-foreground-muted">
          {t('common.loginBody')}
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <Button variant="primary" size="lg" onClick={() => signIn('login')}>
            {t('common.signIn')}
          </Button>
          <Button variant="secondary" size="lg" onClick={() => signIn('signup')}>
            {t('common.signUp')}
          </Button>
        </div>
        <p className="mt-4 text-xs text-foreground-subtle">{t('common.loginNote')}</p>
      </div>
    );
  }

  if (status === 'error' || !overview || !contextValue) {
    return (
      <ConsoleNotice
        tone="danger"
        role="alert"
        title={t('common.errorTitle')}
        action={
          <Button variant="secondary" size="sm" onClick={() => void refreshOverview()}>
            {t('common.retry')}
          </Button>
        }
      >
        {t(errorKey === 'errors.unknown' ? 'common.errorBody' : errorKey)}
      </ConsoleNotice>
    );
  }

  const tabs = [
    { id: 'profile' as const, href: consolePaths.profile, label: t('common.tabProfile') },
    { id: 'billing' as const, href: consolePaths.billing, label: t('common.tabBilling') },
    ...(overview.team
      ? [{ id: 'team' as const, href: consolePaths.team, label: t('common.tabTeam') }]
      : []),
    { id: 'apiKeys' as const, href: consolePaths.apiKeys, label: t('common.tabApiKeys') },
    { id: 'usage' as const, href: consolePaths.usage, label: t('common.tabUsage') },
    { id: 'analytics' as const, href: consolePaths.analytics, label: t('common.tabAnalytics') },
  ];

  return (
    <ConsoleContext.Provider value={contextValue}>
      <div className="flex flex-col gap-6">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-foreground-muted">{t('common.eyebrow')}</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
              {t('common.title')}
            </h1>
            <p className="mt-1 truncate text-xs text-foreground-muted">
              {t('common.signedInAs', { email: overview.account.email })}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              disabled={busy !== null}
              onClick={() => void refreshOverview()}
            >
              {busy === 'refresh' ? <Spinner /> : null}
              {t('common.refresh')}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={busy !== null}
              onClick={() => void signOut()}
            >
              {busy === 'signOut' ? <Spinner /> : null}
              {busy === 'signOut' ? t('common.signingOut') : t('common.signOut')}
            </Button>
          </div>
        </header>

        <nav aria-label={t('common.tabsLabel')} className="border-b border-border pb-2">
          <ul className="flex flex-wrap items-center gap-1">
            {tabs.map((tab) => {
              const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
              return (
                <li key={tab.id}>
                  <Link
                    href={tab.href}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'ui-menu-item inline-flex h-9 items-center rounded-2xl px-3.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                    )}
                  >
                    {tab.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {actionError ? (
          <ConsoleNotice tone="danger" role="alert">
            {t(actionError)}
          </ConsoleNotice>
        ) : null}

        {children}

        <p className="text-2xs leading-relaxed text-foreground-subtle">{t('common.footerHint')}</p>
      </div>
    </ConsoleContext.Provider>
  );
}
