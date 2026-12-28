'use client';

import { useCallback, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';

import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { zylaraApi } from '@/lib/zylara/client';
import { formatDate } from '@/lib/zylara/format';
import type { ZylaraApiKey } from '@/lib/zylara/types';

import { consoleErrorKey, useZylaraConsole } from './ZylaraConsoleShell';
import { ConsoleCard, ConsoleLabel, ConsoleNotice } from './ZylaraConsoleUi';

export function ZylaraApiKeysPanel() {
  const t = useTranslations('ZylaraConsole');
  const locale = useLocale();
  const { apiUrl, overview, refreshOverview, onUnauthorized } = useZylaraConsole();

  const [keys, setKeys] = useState<ZylaraApiKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ key: ZylaraApiKey; secret: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [pendingRevoke, setPendingRevoke] = useState<string | null>(null);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [revokeError, setRevokeError] = useState<string | null>(null);
  const [revokedNotice, setRevokedNotice] = useState(false);

  const loadKeys = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const response = await zylaraApi.listApiKeys(apiUrl);
      setKeys(response.items);
    } catch (error) {
      const key = consoleErrorKey(error);
      if (key === 'errors.unauthorized') {
        onUnauthorized();
        return;
      }
      setLoadError(key);
    } finally {
      setLoading(false);
    }
  }, [apiUrl, onUnauthorized]);

  useEffect(() => {
    void loadKeys();
  }, [loadKeys]);

  const copySecret = async () => {
    if (!created) return;
    setCopyError(null);
    try {
      await navigator.clipboard.writeText(created.secret);
      setCopied(true);
    } catch {
      setCopyError('errors.unknown');
    }
  };

  const createKey = async () => {
    setCreateError(null);
    setRevokedNotice(false);
    setCopyError(null);
    const trimmed = name.trim();
    if (!trimmed) {
      setCreateError('errors.invalid_name');
      return;
    }
    setCreating(true);
    try {
      const response = await zylaraApi.createApiKey(apiUrl, trimmed);
      setCreated(response);
      setCopied(false);
      setKeys((current) => [response.key, ...current.filter((key) => key.id !== response.key.id)]);
      setName('');
      void refreshOverview();
    } catch (error) {
      const key = consoleErrorKey(error);
      if (key === 'errors.unauthorized') {
        onUnauthorized();
        return;
      }
      setCreateError(key);
    } finally {
      setCreating(false);
    }
  };

  const revokeKey = async (keyId: string) => {
    setRevokeError(null);
    setRevokedNotice(false);
    setRevoking(keyId);
    try {
      await zylaraApi.revokeApiKey(apiUrl, keyId);
      setKeys((current) => current.filter((key) => key.id !== keyId));
      setPendingRevoke(null);
      setRevokedNotice(true);
      void refreshOverview();
    } catch (error) {
      const key = consoleErrorKey(error);
      if (key === 'errors.unauthorized') {
        onUnauthorized();
        return;
      }
      setRevokeError(key);
    } finally {
      setRevoking(null);
    }
  };

  const emailVerified = overview.account.emailVerified;

  return (
    <div className="flex flex-col gap-4">
      {!emailVerified ? (
        <ConsoleNotice tone="warning" role="status">
          {t('apiKeys.verifyEmailNotice')}
        </ConsoleNotice>
      ) : null}

      {revokedNotice ? (
        <ConsoleNotice tone="success" role="status">
          {t('apiKeys.revoked')}
        </ConsoleNotice>
      ) : null}

      <ConsoleCard title={t('apiKeys.createTitle')} description={t('apiKeys.subtitle')}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <ConsoleLabel htmlFor="zylara-key-name">{t('apiKeys.nameLabel')}</ConsoleLabel>
            <input
              id="zylara-key-name"
              className="ui-input mt-1.5"
              type="text"
              maxLength={64}
              autoComplete="off"
              value={name}
              placeholder={t('apiKeys.namePlaceholder')}
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  void createKey();
                }
              }}
            />
          </div>
          <Button
            variant="primary"
            size="md"
            disabled={creating || !emailVerified || !name.trim()}
            onClick={() => void createKey()}
          >
            {creating ? <Spinner /> : null}
            {creating ? t('apiKeys.creating') : t('apiKeys.create')}
          </Button>
        </div>

        {createError ? (
          <p role="alert" className="mt-3 text-xs font-medium text-danger">
            {t(createError)}
          </p>
        ) : null}

        {created ? (
          <div className="ui-well mt-4 px-4 py-4">
            <p className="text-sm font-medium text-foreground">{t('apiKeys.createdTitle')}</p>
            <p className="mt-1 text-xs leading-relaxed text-foreground-muted">
              {t('apiKeys.createdBody')}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <code className="min-w-0 flex-1 overflow-x-auto rounded-xl bg-code-bg px-3 py-2 font-mono text-xs text-foreground">
                {created.secret}
              </code>
              <Button variant="secondary" size="sm" onClick={() => void copySecret()}>
                {copied ? t('apiKeys.copied') : t('apiKeys.copySecret')}
              </Button>
            </div>
            {copyError ? (
              <p role="alert" className="mt-2 text-xs font-medium text-danger">
                {t(copyError)}
              </p>
            ) : null}
            <div className="mt-3">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setCreated(null);
                  setCopied(false);
                  setCopyError(null);
                }}
              >
                {t('apiKeys.dismissSecret')}
              </Button>
            </div>
          </div>
        ) : null}

        <p className="mt-4 text-2xs leading-relaxed text-foreground-subtle">
          {t('apiKeys.enabledInApp')}
        </p>
      </ConsoleCard>

      <ConsoleCard
        title={t('apiKeys.listTitle')}
        action={
          <Button variant="ghost" size="sm" disabled={loading} onClick={() => void loadKeys()}>
            {loading ? <Spinner /> : null}
            {t('common.refresh')}
          </Button>
        }
      >
        {revokeError ? (
          <ConsoleNotice tone="danger" role="alert">
            {t(revokeError)}
          </ConsoleNotice>
        ) : loadError ? (
          <ConsoleNotice
            tone="danger"
            role="alert"
            action={
              <Button variant="secondary" size="sm" onClick={() => void loadKeys()}>
                {t('common.retry')}
              </Button>
            }
          >
            {t(loadError)}
          </ConsoleNotice>
        ) : loading ? (
          <p className="flex items-center gap-2 text-xs text-foreground-muted">
            <Spinner />
            {t('apiKeys.loading')}
          </p>
        ) : keys.length === 0 ? (
          <p className="text-xs text-foreground-muted">{t('apiKeys.listEmpty')}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {keys.map((key) => (
              <li key={key.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-foreground">
                    {key.name}
                    {key.scopes.includes('inference') ? (
                      <span className="rounded-full bg-accent-soft px-2 py-0.5 text-2xs font-medium text-accent-ink">
                        {t('apiKeys.scopeInference')}
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-0.5 break-all font-mono text-xs text-foreground-muted">
                    zyl_sk_{key.keyPrefix}…{key.lastFour}
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-2xs text-foreground-subtle">
                    <span>
                      {t('apiKeys.createdAt', {
                        date: formatDate(key.createdAt, locale, { dateStyle: 'medium' }),
                      })}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {key.lastUsedAt
                        ? t('apiKeys.lastUsed', {
                            date: formatDate(key.lastUsedAt, locale, {
                              dateStyle: 'short',
                              timeStyle: 'short',
                            }),
                          })
                        : t('apiKeys.neverUsed')}
                    </span>
                    {key.expiresAt ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          {t('apiKeys.expiresAt', {
                            date: formatDate(key.expiresAt, locale, { dateStyle: 'medium' }),
                          })}
                        </span>
                      </>
                    ) : null}
                  </p>
                </div>

                {pendingRevoke === key.id ? (
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={revoking === key.id}
                      onClick={() => void revokeKey(key.id)}
                    >
                      {revoking === key.id ? <Spinner /> : null}
                      {revoking === key.id
                        ? t('apiKeys.revoking')
                        : t('apiKeys.confirmRevoke')}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={revoking === key.id}
                      onClick={() => setPendingRevoke(null)}
                    >
                      {t('apiKeys.cancelRevoke')}
                    </Button>
                  </div>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setPendingRevoke(key.id);
                      setRevokeError(null);
                    }}
                  >
                    {t('apiKeys.revoke')}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </ConsoleCard>
    </div>
  );
}
