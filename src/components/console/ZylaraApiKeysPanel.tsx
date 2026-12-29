'use client';

import { useCallback, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';

import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { cn } from '@/lib/cn';
import {
  API_KEY_EXPIRY_PRESET_DAYS,
  DEFAULT_API_KEY_EXPIRY_CHOICE,
  MIN_API_KEY_EXPIRY_LEAD_MS,
  defaultCustomExpiryValue,
  isExpiringSoon,
  resolveExpiryChoice,
  toDateTimeLocalValue,
  type ApiKeyExpiryChoice,
} from '@/lib/zylara/apiKeyExpiry';
import { zylaraApi } from '@/lib/zylara/client';
import { formatDate } from '@/lib/zylara/format';
import type { ZylaraApiKey, ZylaraUpdateApiKeyInput } from '@/lib/zylara/types';

import { consoleErrorKey, useZylaraConsole } from './ZylaraConsoleShell';
import { ConsoleCard, ConsoleLabel, ConsoleNotice } from './ZylaraConsoleUi';

type EditExpiryChoice = ApiKeyExpiryChoice | 'keep';
type NoticeKind = 'revoked' | 'updated';
type CreatedSecret = { key: ZylaraApiKey; secret: string; source: 'create' | 'rotate' };

const STATE_ERRORS = new Set([
  'errors.api_key_not_found',
  'errors.api_key_expired',
  'errors.api_key_disabled',
]);

const STATUS_BADGE: Record<ZylaraApiKey['status'], string> = {
  active: 'bg-accent-soft text-accent-ink',
  expired: 'bg-warning-soft text-warning-ink',
  disabled: 'bg-danger-soft text-danger-ink',
};

export function ZylaraApiKeysPanel() {
  const t = useTranslations('ZylaraConsole');
  const locale = useLocale();
  const { apiUrl, overview, refreshOverview, onUnauthorized } = useZylaraConsole();

  const [keys, setKeys] = useState<ZylaraApiKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<NoticeKind | null>(null);

  const [name, setName] = useState('');
  const [expiryChoice, setExpiryChoice] = useState<ApiKeyExpiryChoice>(
    DEFAULT_API_KEY_EXPIRY_CHOICE,
  );
  const [customExpiry, setCustomExpiry] = useState(() => defaultCustomExpiryValue());
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [created, setCreated] = useState<CreatedSecret | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editChoice, setEditChoice] = useState<EditExpiryChoice>('keep');
  const [editCustom, setEditCustom] = useState(() => defaultCustomExpiryValue());
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const [rotateTarget, setRotateTarget] = useState<string | null>(null);
  const [rotating, setRotating] = useState<string | null>(null);
  const [rotateError, setRotateError] = useState<string | null>(null);

  const [pendingRevoke, setPendingRevoke] = useState<string | null>(null);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [revokeError, setRevokeError] = useState<string | null>(null);

  const loadKeys = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const response = await zylaraApi.listApiKeys(apiUrl, true);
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

  const createExpiry = resolveExpiryChoice(expiryChoice, customExpiry);
  const editExpiry = editChoice === 'keep' ? null : resolveExpiryChoice(editChoice, editCustom);
  const customMin = toDateTimeLocalValue(
    new Date(Date.now() + MIN_API_KEY_EXPIRY_LEAD_MS + 60_000),
  );

  const handleActionError = useCallback(
    (error: unknown, setError: (value: string | null) => void) => {
      const key = consoleErrorKey(error);
      if (key === 'errors.unauthorized') {
        onUnauthorized();
        return;
      }
      setError(key);
      if (STATE_ERRORS.has(key)) void loadKeys();
    },
    [loadKeys, onUnauthorized],
  );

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
    setNotice(null);
    setCopyError(null);
    const trimmed = name.trim();
    if (!trimmed) {
      setCreateError('errors.invalid_name');
      return;
    }
    const expiry = resolveExpiryChoice(expiryChoice, customExpiry);
    if (!expiry.ok) {
      setCreateError('errors.invalid_expiry');
      return;
    }
    setCreating(true);
    try {
      const response = await zylaraApi.createApiKey(apiUrl, {
        name: trimmed,
        expiresAt: expiry.expiresAt,
      });
      setCreated({ ...response, source: 'create' });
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

  const openEdit = (key: ZylaraApiKey) => {
    setEditingId(key.id);
    setEditName(key.name);
    setEditChoice('keep');
    setEditCustom(defaultCustomExpiryValue());
    setEditError(null);
    setRotateTarget(null);
    setRotateError(null);
    setPendingRevoke(null);
    setRevokeError(null);
    setNotice(null);
  };

  const saveEdit = async (keyId: string) => {
    const trimmed = editName.trim();
    if (!trimmed) {
      setEditError('errors.invalid_name');
      return;
    }
    const input: ZylaraUpdateApiKeyInput = { name: trimmed };
    if (editChoice !== 'keep') {
      const expiry = resolveExpiryChoice(editChoice, editCustom);
      if (!expiry.ok) {
        setEditError('errors.invalid_expiry');
        return;
      }
      input.expiresAt = expiry.expiresAt;
    }
    setSavingEdit(true);
    setEditError(null);
    setNotice(null);
    try {
      const response = await zylaraApi.updateApiKey(apiUrl, keyId, input);
      setKeys((current) => current.map((key) => (key.id === response.key.id ? response.key : key)));
      setEditingId(null);
      setNotice('updated');
    } catch (error) {
      handleActionError(error, setEditError);
    } finally {
      setSavingEdit(false);
    }
  };

  const openRotate = (key: ZylaraApiKey) => {
    setRotateTarget(key.id);
    setRotateError(null);
    setEditingId(null);
    setEditError(null);
    setPendingRevoke(null);
    setRevokeError(null);
    setNotice(null);
  };

  const rotateKey = async (key: ZylaraApiKey) => {
    setRotating(key.id);
    setRotateError(null);
    setNotice(null);
    setCopyError(null);
    try {
      const response = await zylaraApi.rotateApiKey(apiUrl, key.id);
      setCreated({ ...response, source: 'rotate' });
      setCopied(false);
      setKeys((current) =>
        current.map((item) => (item.id === response.key.id ? response.key : item)),
      );
      setRotateTarget(null);
    } catch (error) {
      handleActionError(error, setRotateError);
    } finally {
      setRotating(null);
    }
  };

  const revokeKey = async (keyId: string) => {
    setRevokeError(null);
    setNotice(null);
    setRevoking(keyId);
    try {
      await zylaraApi.revokeApiKey(apiUrl, keyId);
      setKeys((current) => current.filter((key) => key.id !== keyId));
      if (created?.key.id === keyId) setCreated(null);
      setPendingRevoke(null);
      setNotice('revoked');
      void refreshOverview();
    } catch (error) {
      handleActionError(error, setRevokeError);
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

      {notice === 'revoked' ? (
        <ConsoleNotice tone="success" role="status">
          {t('apiKeys.revoked')}
        </ConsoleNotice>
      ) : notice === 'updated' ? (
        <ConsoleNotice tone="success" role="status">
          {t('apiKeys.updated')}
        </ConsoleNotice>
      ) : null}

      {created ? (
        <ConsoleCard
          title={
            created.source === 'rotate' ? t('apiKeys.rotatedTitle') : t('apiKeys.createdTitle')
          }
          description={
            created.source === 'rotate' ? t('apiKeys.rotatedBody') : t('apiKeys.createdBody')
          }
        >
          <div className="ui-well px-4 py-4">
            <p className="text-foreground text-sm font-medium">{created.key.name}</p>
            <p className="text-foreground-muted mt-0.5 font-mono text-xs break-all">
              zyl_sk_{created.key.keyPrefix}…{created.key.lastFour}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <code
                aria-label={t('apiKeys.secretAria')}
                className="bg-code-bg text-foreground min-w-0 flex-1 overflow-x-auto rounded-xl px-3 py-2 font-mono text-xs"
              >
                {created.secret}
              </code>
              <Button variant="secondary" size="sm" onClick={() => void copySecret()}>
                {copied ? t('apiKeys.copied') : t('apiKeys.copySecret')}
              </Button>
            </div>
            {copyError ? (
              <p role="alert" className="text-danger mt-2 text-xs font-medium">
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
        </ConsoleCard>
      ) : null}

      <ConsoleCard title={t('apiKeys.createTitle')} description={t('apiKeys.subtitle')}>
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (!creating) void createKey();
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="min-w-0">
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
              />
            </div>
            <div className="min-w-0">
              <ConsoleLabel htmlFor="zylara-key-expiry">{t('apiKeys.expiryLabel')}</ConsoleLabel>
              <select
                id="zylara-key-expiry"
                className="ui-input mt-1.5"
                value={expiryChoice}
                onChange={(event) => {
                  setExpiryChoice(event.target.value as ApiKeyExpiryChoice);
                  setCreateError(null);
                }}
              >
                {API_KEY_EXPIRY_PRESET_DAYS.map((days) => (
                  <option key={days} value={String(days)}>
                    {t('apiKeys.expiryDays', { days })}
                  </option>
                ))}
                <option value="never">{t('apiKeys.expiryNever')}</option>
                <option value="custom">{t('apiKeys.expiryCustom')}</option>
              </select>
            </div>
          </div>

          {expiryChoice === 'custom' ? (
            <div className="max-w-xs">
              <ConsoleLabel htmlFor="zylara-key-expiry-custom">
                {t('apiKeys.expiryCustomLabel')}
              </ConsoleLabel>
              <input
                id="zylara-key-expiry-custom"
                type="datetime-local"
                className="ui-input mt-1.5"
                value={customExpiry}
                min={customMin}
                onChange={(event) => {
                  setCustomExpiry(event.target.value);
                  setCreateError(null);
                }}
              />
              {!createExpiry.ok ? (
                <p role="alert" className="text-danger mt-1 text-xs font-medium">
                  {t('errors.invalid_expiry')}
                </p>
              ) : null}
            </div>
          ) : null}

          {expiryChoice === 'never' ? (
            <p className="text-2xs text-warning-ink leading-relaxed">
              {t('apiKeys.neverExpiryWarning')}
            </p>
          ) : null}

          {createError ? (
            <p role="alert" className="text-danger text-xs font-medium">
              {t(createError)}
            </p>
          ) : null}

          <div className="flex justify-end">
            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={creating || !emailVerified || !name.trim() || !createExpiry.ok}
            >
              {creating ? <Spinner /> : null}
              {creating ? t('apiKeys.creating') : t('apiKeys.create')}
            </Button>
          </div>
        </form>

        <p className="text-2xs text-foreground-subtle mt-4 leading-relaxed">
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
          <p className="text-foreground-muted flex items-center gap-2 text-xs">
            <Spinner />
            {t('apiKeys.loading')}
          </p>
        ) : keys.length === 0 ? (
          <p className="text-foreground-muted text-xs">{t('apiKeys.listEmpty')}</p>
        ) : (
          <ul className="divide-border flex flex-col divide-y">
            {keys.map((key) => {
              const active = key.status === 'active';
              const statusLabel =
                key.status === 'active'
                  ? t('apiKeys.statusActive')
                  : key.status === 'expired'
                    ? t('apiKeys.statusExpired')
                    : t('apiKeys.statusDisabled');
              const expiringSoon = active && isExpiringSoon(key.expiresAt);
              return (
                <li key={key.id} className="py-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-foreground flex flex-wrap items-center gap-2 text-sm font-medium">
                        <span className="break-words">{key.name}</span>
                        <span
                          className={cn(
                            'text-2xs rounded-full px-2 py-0.5 font-medium',
                            STATUS_BADGE[key.status],
                          )}
                        >
                          {statusLabel}
                        </span>
                        {expiringSoon ? (
                          <span className="bg-warning-soft text-2xs text-warning-ink rounded-full px-2 py-0.5 font-medium">
                            {t('apiKeys.expiresSoon')}
                          </span>
                        ) : null}
                        {key.scopes.includes('inference') ? (
                          <span className="bg-accent-soft text-2xs text-accent-ink rounded-full px-2 py-0.5 font-medium">
                            {t('apiKeys.scopeInference')}
                          </span>
                        ) : null}
                      </p>
                      <p className="text-foreground-muted mt-0.5 font-mono text-xs break-all">
                        zyl_sk_{key.keyPrefix}…{key.lastFour}
                      </p>
                      <p className="text-2xs text-foreground-subtle mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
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
                        <span aria-hidden="true">·</span>
                        {key.expiresAt ? (
                          <span>
                            {key.status === 'expired'
                              ? t('apiKeys.expiredAt', {
                                  date: formatDate(key.expiresAt, locale, {
                                    dateStyle: 'medium',
                                  }),
                                })
                              : t('apiKeys.expiresAt', {
                                  date: formatDate(key.expiresAt, locale, {
                                    dateStyle: 'medium',
                                  }),
                                })}
                          </span>
                        ) : (
                          <span>{t('apiKeys.neverExpires')}</span>
                        )}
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
                          {revoking === key.id ? t('apiKeys.revoking') : t('apiKeys.confirmRevoke')}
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
                      <div className="flex shrink-0 flex-wrap items-center gap-1">
                        {active ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={t('apiKeys.editAria', { name: key.name })}
                            onClick={() => openEdit(key)}
                          >
                            {t('apiKeys.edit')}
                          </Button>
                        ) : null}
                        {active ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={t('apiKeys.rotateAria', { name: key.name })}
                            onClick={() => openRotate(key)}
                          >
                            {t('apiKeys.rotate')}
                          </Button>
                        ) : null}
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={t('apiKeys.revokeAria', { name: key.name })}
                          onClick={() => {
                            setPendingRevoke(key.id);
                            setRevokeError(null);
                            setEditingId(null);
                            setEditError(null);
                            setRotateTarget(null);
                            setRotateError(null);
                            setNotice(null);
                          }}
                        >
                          {t('apiKeys.revoke')}
                        </Button>
                      </div>
                    )}
                  </div>

                  {editingId === key.id && active ? (
                    <form
                      className="ui-well mt-3 flex flex-col gap-3 px-4 py-3"
                      onSubmit={(event) => {
                        event.preventDefault();
                        if (!savingEdit) void saveEdit(key.id);
                      }}
                    >
                      <p className="text-foreground text-xs font-medium">
                        {t('apiKeys.editTitle')}
                      </p>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="min-w-0">
                          <ConsoleLabel htmlFor={`zylara-key-edit-name-${key.id}`}>
                            {t('apiKeys.nameLabel')}
                          </ConsoleLabel>
                          <input
                            id={`zylara-key-edit-name-${key.id}`}
                            className="ui-input mt-1.5"
                            type="text"
                            maxLength={64}
                            autoComplete="off"
                            value={editName}
                            onChange={(event) => setEditName(event.target.value)}
                          />
                        </div>
                        <div className="min-w-0">
                          <ConsoleLabel htmlFor={`zylara-key-edit-expiry-${key.id}`}>
                            {t('apiKeys.expiryLabel')}
                          </ConsoleLabel>
                          <select
                            id={`zylara-key-edit-expiry-${key.id}`}
                            className="ui-input mt-1.5"
                            value={editChoice}
                            onChange={(event) => {
                              setEditChoice(event.target.value as EditExpiryChoice);
                              setEditError(null);
                            }}
                          >
                            <option value="keep">{t('apiKeys.keepExpiry')}</option>
                            {API_KEY_EXPIRY_PRESET_DAYS.map((days) => (
                              <option key={days} value={String(days)}>
                                {t('apiKeys.expiryDays', { days })}
                              </option>
                            ))}
                            <option value="never">{t('apiKeys.expiryNever')}</option>
                            <option value="custom">{t('apiKeys.expiryCustom')}</option>
                          </select>
                        </div>
                      </div>

                      {editChoice === 'custom' ? (
                        <div className="max-w-xs">
                          <ConsoleLabel htmlFor={`zylara-key-edit-custom-${key.id}`}>
                            {t('apiKeys.expiryCustomLabel')}
                          </ConsoleLabel>
                          <input
                            id={`zylara-key-edit-custom-${key.id}`}
                            type="datetime-local"
                            className="ui-input mt-1.5"
                            value={editCustom}
                            min={customMin}
                            onChange={(event) => {
                              setEditCustom(event.target.value);
                              setEditError(null);
                            }}
                          />
                          {editExpiry && !editExpiry.ok ? (
                            <p role="alert" className="text-danger mt-1 text-xs font-medium">
                              {t('errors.invalid_expiry')}
                            </p>
                          ) : null}
                        </div>
                      ) : null}

                      {editChoice === 'never' ? (
                        <p className="text-2xs text-warning-ink leading-relaxed">
                          {t('apiKeys.neverExpiryWarning')}
                        </p>
                      ) : null}

                      {editError ? (
                        <p role="alert" className="text-danger text-xs font-medium">
                          {t(editError)}
                        </p>
                      ) : null}

                      <div className="flex flex-wrap justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={savingEdit}
                          onClick={() => {
                            setEditingId(null);
                            setEditError(null);
                          }}
                        >
                          {t('apiKeys.cancelRevoke')}
                        </Button>
                        <Button
                          type="submit"
                          variant="primary"
                          size="sm"
                          disabled={
                            savingEdit || !editName.trim() || (editExpiry ? !editExpiry.ok : false)
                          }
                        >
                          {savingEdit ? <Spinner /> : null}
                          {savingEdit ? t('apiKeys.saving') : t('apiKeys.save')}
                        </Button>
                      </div>
                    </form>
                  ) : null}

                  {rotateTarget === key.id && active ? (
                    <div className="ui-well mt-3 px-4 py-3">
                      <p className="text-foreground text-xs font-medium">
                        {t('apiKeys.rotateTitle')}
                      </p>
                      <p className="text-foreground-muted mt-1 text-xs leading-relaxed">
                        {t('apiKeys.rotateBody')}
                      </p>
                      {rotateError ? (
                        <p role="alert" className="text-danger mt-2 text-xs font-medium">
                          {t(rotateError)}
                        </p>
                      ) : null}
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button
                          variant="danger"
                          size="sm"
                          disabled={rotating === key.id}
                          onClick={() => void rotateKey(key)}
                        >
                          {rotating === key.id ? <Spinner /> : null}
                          {rotating === key.id ? t('apiKeys.rotating') : t('apiKeys.confirmRotate')}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={rotating === key.id}
                          onClick={() => {
                            setRotateTarget(null);
                            setRotateError(null);
                          }}
                        >
                          {t('apiKeys.cancelRevoke')}
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </ConsoleCard>
    </div>
  );
}
