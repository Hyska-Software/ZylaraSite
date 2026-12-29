'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { Link, usePathname } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import { adminApi, adminErrorKey, AdminApiError } from '@/lib/admin/client';
import { adminPaths } from '@/lib/admin/routes';
import type { AdminRole, AdminSessionPayload } from '@/lib/admin/types';

import { ConsoleCard, ConsoleNotice } from '@/components/console/ZylaraConsoleUi';
import { AdminLoginPanel } from './AdminLoginPanel';
import { AdminReauthDialog } from './AdminReauthDialog';

type AdminConsoleContextValue = {
  apiUrl: string;
  session: AdminSessionPayload;
  role: AdminRole;
  canWrite: boolean;
  isOwner: boolean;
  run<T>(action: (csrfToken: string) => Promise<T>): Promise<T>;
  refreshSession: () => Promise<void>;
  signOut: () => Promise<void>;
  onUnauthorized: () => void;
};

const AdminConsoleContext = createContext<AdminConsoleContextValue | null>(null);

export function useAdminConsole(): AdminConsoleContextValue {
  const context = useContext(AdminConsoleContext);
  if (!context) {
    throw new Error('useAdminConsole precisa estar dentro de <AdminConsoleShell>.');
  }
  return context;
}

export function AdminConsoleShell({
  apiUrl,
  children,
}: {
  apiUrl: string | null;
  children: ReactNode;
}) {
  const t = useTranslations('AdminConsole');
  if (!apiUrl) {
    return (
      <ConsoleCard title={t('unconfigured.title')}>
        <p className="max-w-2xl text-sm leading-relaxed text-foreground-muted">
          {t('unconfigured.body')}
        </p>
      </ConsoleCard>
    );
  }
  return <ConfiguredShell apiUrl={apiUrl}>{children}</ConfiguredShell>;
}

function ConfiguredShell({ apiUrl, children }: { apiUrl: string; children: ReactNode }) {
  const t = useTranslations('AdminConsole');
  const pathname = usePathname();
  const [status, setStatus] = useState<'loading' | 'signed-out' | 'ready' | 'error'>('loading');
  const [session, setSession] = useState<AdminSessionPayload | null>(null);
  const [errorKey, setErrorKey] = useState('errors.unknown');
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'logout' | null>(null);
  const [remainingMinutes, setRemainingMinutes] = useState<number | null>(null);
  const [reauthOpen, setReauthOpen] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);

  const sessionRef = useRef<AdminSessionPayload | null>(null);
  const clockOffsetRef = useRef(0);
  const reauthWaiter = useRef<{ resolve: (ok: boolean) => void } | null>(null);

  const applySession = useCallback((payload: AdminSessionPayload) => {
    sessionRef.current = payload;
    clockOffsetRef.current = Date.parse(payload.serverTime) - Date.now();
    setSession(payload);
    setStatus('ready');
  }, []);

  const handleUnauthorized = useCallback(() => {
    sessionRef.current = null;
    setSession(null);
    setStatus('signed-out');
    setReauthOpen(false);
    const waiter = reauthWaiter.current;
    reauthWaiter.current = null;
    waiter?.resolve(false);
  }, []);

  useEffect(() => {
    let active = true;
    setStatus('loading');
    adminApi
      .session(apiUrl)
      .then((payload) => {
        if (active) applySession(payload);
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof AdminApiError && (error.status === 401 || error.code === 'admin_session_invalid')) {
          handleUnauthorized();
          return;
        }
        setErrorKey(adminErrorKey(error));
        setStatus('error');
      });
    return () => {
      active = false;
    };
  }, [apiUrl, applySession, handleUnauthorized, loadAttempt]);

  const refreshSession = useCallback(async () => {
    try {
      const payload = await adminApi.session(apiUrl);
      applySession(payload);
    } catch (error) {
      if (error instanceof AdminApiError && (error.status === 401 || error.code === 'admin_session_invalid')) {
        handleUnauthorized();
        return;
      }
      throw error;
    }
  }, [apiUrl, applySession, handleUnauthorized]);

  const perform = useCallback(
    async <T,>(action: (csrfToken: string) => Promise<T>): Promise<T> => {
      const current = sessionRef.current;
      if (!current) {
        throw new AdminApiError(401, 'admin_session_invalid', 'Sessão expirada.');
      }
      try {
        return await action(current.csrfToken);
      } catch (error) {
        if (error instanceof AdminApiError && error.code === 'admin_reauth_required') {
          const ok = await new Promise<boolean>((resolve) => {
            reauthWaiter.current = { resolve };
            setReauthOpen(true);
          });
          const refreshed = sessionRef.current;
          if (!ok || !refreshed) {
            throw new AdminApiError(0, 'reauth_cancelled', 'Reautenticação cancelada.');
          }
          return action(refreshed.csrfToken);
        }
        throw error;
      }
    },
    [],
  );

  const run = useCallback(
    async <T,>(action: (csrfToken: string) => Promise<T>): Promise<T> => {
      try {
        return await perform(action);
      } catch (error) {
        if (error instanceof AdminApiError && (error.status === 401 || error.code === 'admin_session_invalid')) {
          handleUnauthorized();
        }
        throw error;
      }
    },
    [perform, handleUnauthorized],
  );

  const onReauthCancel = useCallback(() => {
    setReauthOpen(false);
    const waiter = reauthWaiter.current;
    reauthWaiter.current = null;
    waiter?.resolve(false);
  }, []);

  const onReauthSuccess = useCallback(
    (payload: AdminSessionPayload) => {
      applySession(payload);
      setReauthOpen(false);
      const waiter = reauthWaiter.current;
      reauthWaiter.current = null;
      waiter?.resolve(true);
    },
    [applySession],
  );

  useEffect(() => {
    if (status !== 'ready' || !session) return;
    const check = () => {
      const serverNow = Date.now() + clockOffsetRef.current;
      const expiresAt = Math.min(
        Date.parse(session.idleExpiresAt),
        Date.parse(session.absoluteExpiresAt),
      );
      if (!Number.isFinite(expiresAt)) return;
      if (serverNow >= expiresAt) {
        handleUnauthorized();
        return;
      }
      setRemainingMinutes(Math.max(0, Math.ceil((expiresAt - serverNow) / 60_000)));
    };
    check();
    const timer = window.setInterval(check, 15_000);
    // Renova a janela de inatividade só com a aba visível; aba esquecida expira.
    const renew = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshSession().catch(() => undefined);
      }
    }, 240_000);
    return () => {
      window.clearInterval(timer);
      window.clearInterval(renew);
    };
  }, [status, session, refreshSession, handleUnauthorized]);

  const signOut = useCallback(async () => {
    const current = sessionRef.current;
    if (!current) {
      handleUnauthorized();
      return;
    }
    setBusy('logout');
    setActionError(null);
    try {
      await adminApi.logout(apiUrl, current.csrfToken);
      handleUnauthorized();
    } catch (error) {
      if (error instanceof AdminApiError && (error.status === 401 || error.code === 'admin_session_invalid')) {
        handleUnauthorized();
      } else {
        setActionError(adminErrorKey(error));
      }
    } finally {
      setBusy(null);
    }
  }, [apiUrl, handleUnauthorized]);

  const contextValue = useMemo<AdminConsoleContextValue | null>(
    () =>
      session
        ? {
            apiUrl,
            session,
            role: session.admin.role,
            canWrite: session.admin.role !== 'read_only',
            isOwner: session.admin.role === 'owner',
            run,
            refreshSession,
            signOut,
            onUnauthorized: handleUnauthorized,
          }
        : null,
    [apiUrl, session, run, refreshSession, signOut, handleUnauthorized],
  );

  if (status === 'loading') {
    return (
      <ConsoleCard title={t('shell.title')}>
        <p className="flex items-center gap-2 text-sm text-foreground-muted">
          <Spinner />
          {t('shell.checking')}
        </p>
      </ConsoleCard>
    );
  }

  if (status === 'error') {
    return (
      <ConsoleNotice
        tone="danger"
        role="alert"
        title={t('shell.errorTitle')}
        action={
          <Button variant="secondary" size="sm" onClick={() => setLoadAttempt((value) => value + 1)}>
            {t('shell.retry')}
          </Button>
        }
      >
        {t(errorKey === 'errors.unauthorized' ? 'errors.unknown' : errorKey)}
      </ConsoleNotice>
    );
  }

  if (status === 'signed-out' || !session || !contextValue) {
    return (
      <div className="mx-auto w-full max-w-lg">
        <AdminLoginPanel
          apiUrl={apiUrl}
          onAuthenticated={(payload) => {
            setActionError(null);
            applySession(payload);
          }}
        />
      </div>
    );
  }

  const allTabs = [
    { id: 'home' as const, href: adminPaths.home, label: t('nav.dashboard') },
    { id: 'monitoring' as const, href: adminPaths.monitoring, label: t('nav.monitoring') },
    { id: 'performance' as const, href: adminPaths.performance, label: t('nav.performance') },
    { id: 'users' as const, href: adminPaths.users, label: t('nav.users') },
    { id: 'apiKeys' as const, href: adminPaths.apiKeys, label: t('nav.apiKeys') },
    { id: 'models' as const, href: adminPaths.models, label: t('nav.models') },
    { id: 'providers' as const, href: adminPaths.providers, label: t('nav.providers') },
    { id: 'operators' as const, href: adminPaths.operators, label: t('nav.operators') },
    { id: 'audit' as const, href: adminPaths.audit, label: t('nav.audit') },
    { id: 'security' as const, href: adminPaths.security, label: t('nav.security') },
  ];
  const tabs = allTabs.filter(
    (tab) => tab.id !== 'operators' || session.admin.role === 'owner',
  );
  const roleLabel =
    session.admin.role === 'owner'
      ? t('roles.owner')
      : session.admin.role === 'operator'
        ? t('roles.operator')
        : t('roles.read_only');

  return (
    <AdminConsoleContext.Provider value={contextValue}>
      <div className="flex flex-col gap-6">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-foreground-muted">{t('meta.eyebrow')}</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
              {t('shell.title')}
            </h1>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-foreground-muted">
              <span>{t('shell.signedInAs', { label: session.admin.label })}</span>
              <span className="rounded-full bg-surface px-2 py-0.5 text-2xs font-medium text-foreground-muted ring-1 ring-inset ring-border">
                {roleLabel}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {remainingMinutes != null ? (
              <span className="rounded-full bg-surface px-3 py-1.5 text-2xs font-medium tabular-nums text-foreground-muted ring-1 ring-inset ring-border">
                {t('shell.sessionMinutes', { count: remainingMinutes })}
              </span>
            ) : null}
            <Button
              variant="ghost"
              size="sm"
              disabled={busy !== null}
              onClick={() => {
                setActionError(null);
                void refreshSession().catch((error: unknown) => setActionError(adminErrorKey(error)));
              }}
            >
              {t('shell.refresh')}
            </Button>
            <Button variant="secondary" size="sm" disabled={busy !== null} onClick={() => void signOut()}>
              {busy === 'logout' ? <Spinner /> : null}
              {busy === 'logout' ? t('shell.signingOut') : t('shell.signOut')}
            </Button>
          </div>
        </header>

        <nav aria-label={t('nav.label')} className="border-b border-border pb-2">
          <ul className="flex flex-wrap items-center gap-1">
            {tabs.map((tab) => {
              const active =
                tab.id === 'home'
                  ? pathname === tab.href
                  : pathname === tab.href || pathname.startsWith(`${tab.href}/`);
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

        {!contextValue.canWrite ? (
          <ConsoleNotice tone="neutral" role="status">
            {t('shell.readOnlyNotice')}
          </ConsoleNotice>
        ) : null}

        {children}

        <p className="text-2xs leading-relaxed text-foreground-subtle">{t('shell.footerHint')}</p>
      </div>

      {reauthOpen ? (
        <AdminReauthDialog
          apiUrl={apiUrl}
          csrfToken={session.csrfToken}
          onCancel={onReauthCancel}
          onSuccess={onReauthSuccess}
        />
      ) : null}
    </AdminConsoleContext.Provider>
  );
}
