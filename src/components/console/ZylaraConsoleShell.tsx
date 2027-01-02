'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { PixelScene } from '@/components/account/PixelScene';
import { AgentIcon } from '@/components/agents/AgentIcon';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { Link, usePathname } from '@/i18n/navigation';
import type { AgentIconId } from '@/lib/agentIcons';
import { cn } from '@/lib/cn';
import { zylaraApi, zylaraAuthUrl, zylaraErrorKey } from '@/lib/zylara/client';
import { consolePaths } from '@/lib/zylara/routes';
import type { ZylaraOverview } from '@/lib/zylara/types';

import { ConsoleCard, ConsoleLoading, ConsoleNotice } from './ZylaraConsoleUi';

type ConsoleContextValue = {
  apiUrl: string;
  overview: ZylaraOverview;
  setOverview: (overview: ZylaraOverview) => void;
  refreshOverview: () => Promise<void>;
  onUnauthorized: () => void;
};

const ConsoleContext = createContext<ConsoleContextValue | null>(null);

type ConsoleTab = {
  href: string;
  label: string;
  title: string;
  description: string | null;
  agent: AgentIconId;
};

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
      <div className="ui-card p-6">
        <ConsoleLoading label={t('common.sessionChecking')} />
      </div>
    );
  }

  if (status === 'signed-out') {
    return (
      <PixelScene id="console-signin" agents={['guardian', 'coder', 'assistant']}>
        <div className="px-6 py-10 sm:px-10 sm:py-14">
          <p className="text-xs font-medium text-foreground-muted">{t('common.eyebrow')}</p>
          <h1 className="mt-2 max-w-md text-2xl font-semibold tracking-tight text-foreground">
            {t('common.loginTitle')}
          </h1>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-foreground-muted">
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
      </PixelScene>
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

  const tabs: ConsoleTab[] = [
    {
      href: consolePaths.profile,
      label: t('common.tabProfile'),
      title: t('profile.title'),
      description: t('profile.subtitle'),
      agent: 'companion',
    },
    {
      href: consolePaths.billing,
      label: t('common.tabBilling'),
      title: t('billing.title'),
      description: t('billing.subtitle'),
      agent: 'analyst',
    },
    ...(overview.team
      ? [
          {
            href: consolePaths.team,
            label: t('common.tabTeam'),
            title: t('team.title'),
            description: t('team.subtitle'),
            agent: 'planner' as const,
          },
        ]
      : []),
    {
      href: consolePaths.apiKeys,
      label: t('common.tabApiKeys'),
      title: t('apiKeys.title'),
      description: t('apiKeys.subtitle'),
      agent: 'guardian',
    },
    {
      href: consolePaths.usage,
      label: t('common.tabUsage'),
      title: t('usage.title'),
      description: t('usage.subtitle'),
      agent: 'ops',
    },
    {
      href: consolePaths.analytics,
      label: t('common.tabAnalytics'),
      title: t('common.tabAnalytics'),
      description: null,
      agent: 'researcher',
    },
  ];
  const isActive = (tab: ConsoleTab) =>
    pathname === tab.href || pathname.startsWith(`${tab.href}/`);
  // `/team` continua acessível por link mesmo sem a aba (conta sem time).
  const current: ConsoleTab =
    tabs.find(isActive) ?? {
      href: pathname,
      label: t('common.title'),
      title: t('common.title'),
      description: null,
      agent: 'planner',
    };

  return (
    <ConsoleContext.Provider value={contextValue}>
      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start">
        <aside className="flex min-w-0 flex-col gap-3 lg:sticky lg:top-24">
          <div className="ui-card p-4">
            <div className="flex items-center gap-3">
              <AgentIcon id="assistant" size={36} />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground">{t('common.title')}</p>
                <p
                  className="truncate text-2xs text-foreground-muted"
                  title={overview.account.email}
                >
                  {t('common.signedInAs', { email: overview.account.email })}
                </p>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-2">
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
          </div>

          <nav aria-label={t('common.tabsLabel')} className="ui-card p-2">
            <ul className="grid grid-cols-2 gap-1 lg:flex lg:flex-col">
              {tabs.map((tab) => (
                <li key={tab.href} className="min-w-0">
                  <Link
                    href={tab.href}
                    aria-current={isActive(tab) ? 'page' : undefined}
                    className={cn(
                      'ui-menu-item flex min-h-11 items-center gap-2.5 px-2.5 py-1 text-xs leading-tight font-medium lg:h-10 lg:min-h-0 lg:px-3 lg:text-sm lg:whitespace-nowrap focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent',
                    )}
                  >
                    <AgentIcon id={tab.agent} size={24} />
                    {tab.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <p className="hidden px-1 text-2xs leading-relaxed text-foreground-subtle lg:block">
            {t('common.footerHint')}
          </p>
        </aside>

        <div className="flex min-w-0 flex-col gap-4">
          <PixelScene id="console-header" agents={[current.agent]}>
            <header className="px-5 py-7 sm:px-6 sm:py-8">
              <p className="text-xs font-medium text-accent-ink">{current.label}</p>
              <h1 className="mt-1 max-w-md text-2xl font-semibold tracking-tight text-foreground">
                {current.title}
              </h1>
              {current.description ? (
                <p className="mt-2 max-w-md text-xs leading-relaxed text-foreground-muted">
                  {current.description}
                </p>
              ) : null}
            </header>
          </PixelScene>

          {actionError ? (
            <ConsoleNotice tone="danger" role="alert">
              {t(actionError)}
            </ConsoleNotice>
          ) : null}

          {children}

          <p className="text-2xs leading-relaxed text-foreground-subtle lg:hidden">
            {t('common.footerHint')}
          </p>
        </div>
      </div>
    </ConsoleContext.Provider>
  );
}
