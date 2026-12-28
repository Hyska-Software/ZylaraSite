'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { adminApi, adminErrorKey } from '@/lib/admin/client';
import type { AdminSessionPayload } from '@/lib/admin/types';
import { ConsoleLabel, ConsoleNotice } from '@/components/console/ZylaraConsoleUi';

/**
 * Reautenticação das duas chaves para ações críticas. A janela recente é de
 * 5 minutos no servidor; aqui a confirmação é sempre explícita e os campos
 * são descartados ao fechar.
 */
export function AdminReauthDialog({
  apiUrl,
  csrfToken,
  onCancel,
  onSuccess,
}: {
  apiUrl: string;
  csrfToken: string;
  onCancel: () => void;
  onSuccess: (session: AdminSessionPayload) => void;
}) {
  const t = useTranslations('AdminConsole');
  const titleId = useId();
  const accessKeyId = useId();
  const totpId = useId();
  const firstFieldRef = useRef<HTMLInputElement>(null);
  const [accessKey, setAccessKey] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  useEffect(() => {
    firstFieldRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onCancel();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [busy, onCancel]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorKey(null);
    setBusy(true);
    try {
      const session = await adminApi.reauth(
        apiUrl,
        csrfToken,
        accessKey.trim(),
        totpCode.trim(),
      );
      setAccessKey('');
      setTotpCode('');
      onSuccess(session);
    } catch (error) {
      setErrorKey(adminErrorKey(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="ui-card w-full max-w-md p-6"
      >
        <h2 id={titleId} className="text-lg font-semibold tracking-tight text-foreground">
          {t('reauth.title')}
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-foreground-muted">{t('reauth.body')}</p>

        {errorKey ? (
          <div className="mt-4">
            <ConsoleNotice tone="danger" role="alert">
              {t(errorKey)}
            </ConsoleNotice>
          </div>
        ) : null}

        <form className="mt-4 flex flex-col gap-4" onSubmit={(event) => void submit(event)}>
          <div>
            <ConsoleLabel htmlFor={accessKeyId}>{t('login.accessKeyLabel')}</ConsoleLabel>
            <input
              ref={firstFieldRef}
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
            <ConsoleLabel htmlFor={totpId}>{t('login.totpLabel')}</ConsoleLabel>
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
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button variant="ghost" size="md" disabled={busy} onClick={onCancel}>
              {t('reauth.cancel')}
            </Button>
            <Button type="submit" variant="primary" size="md" disabled={busy}>
              {busy ? <Spinner /> : null}
              {busy ? t('reauth.confirming') : t('reauth.confirm')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
