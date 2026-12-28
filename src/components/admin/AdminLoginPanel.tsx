'use client';

import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { adminApi, adminErrorKey } from '@/lib/admin/client';
import type { AdminSessionPayload } from '@/lib/admin/types';

import { ConsoleLabel, ConsoleNotice } from '@/components/console/ZylaraConsoleUi';

/**
 * Login administrativo com as duas chaves: chave de acesso (K1) + código TOTP
 * (K2). Nada é persistido em storage, URL ou logs do browser; os campos são
 * limpos assim que a sessão é emitida.
 */
export function AdminLoginPanel({
  apiUrl,
  onAuthenticated,
}: {
  apiUrl: string;
  onAuthenticated: (session: AdminSessionPayload) => void;
}) {
  const t = useTranslations('AdminConsole');
  const accessKeyId = useId();
  const totpId = useId();
  const [accessKey, setAccessKey] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorKey(null);
    const key = accessKey.trim();
    const code = totpCode.trim();
    if (!key || code.length !== 6) {
      setErrorKey('errors.invalid_credentials');
      return;
    }
    setBusy(true);
    try {
      const session = await adminApi.login(apiUrl, key, code);
      setAccessKey('');
      setTotpCode('');
      onAuthenticated(session);
    } catch (error) {
      setErrorKey(adminErrorKey(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="ui-card p-6 sm:p-8">
      <p className="text-xs font-medium text-foreground-muted">{t('meta.eyebrow')}</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
        {t('login.title')}
      </h1>
      <p className="mt-3 max-w-xl text-sm leading-relaxed text-foreground-muted">
        {t('login.body')}
      </p>

      {errorKey ? (
        <div className="mt-5">
          <ConsoleNotice tone="danger" role="alert">
            {t(errorKey)}
          </ConsoleNotice>
        </div>
      ) : null}

      <form className="mt-6 flex flex-col gap-4" onSubmit={(event) => void submit(event)}>
        <div>
          <ConsoleLabel htmlFor={accessKeyId} hint={t('login.accessKeyHint')}>
            {t('login.accessKeyLabel')}
          </ConsoleLabel>
          <input
            id={accessKeyId}
            className="ui-input mt-1.5 font-mono"
            type="password"
            value={accessKey}
            onChange={(event) => setAccessKey(event.target.value)}
            placeholder="zyl_adm_…"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={256}
            disabled={busy}
            required
          />
        </div>

        <div>
          <ConsoleLabel htmlFor={totpId} hint={t('login.totpHint')}>
            {t('login.totpLabel')}
          </ConsoleLabel>
          <input
            id={totpId}
            className="ui-input mt-1.5 max-w-48 font-mono text-lg tracking-[0.35em]"
            type="text"
            value={totpCode}
            onChange={(event) => setTotpCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="000000"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={6}
            disabled={busy}
            required
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" variant="primary" size="lg" disabled={busy}>
            {busy ? <Spinner /> : null}
            {busy ? t('login.submitting') : t('login.submit')}
          </Button>
          <p className="text-2xs leading-relaxed text-foreground-subtle">{t('login.note')}</p>
        </div>
      </form>
    </section>
  );
}
