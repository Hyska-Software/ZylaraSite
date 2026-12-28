'use client';

import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useLocale, useTranslations } from 'next-intl';

import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { cn } from '@/lib/cn';
import { localizedPath } from '@/lib/locale';
import { zylaraApi } from '@/lib/zylara/client';
import { formatDate } from '@/lib/zylara/format';
import type { ZylaraAccountProfile, ZylaraAccountSession } from '@/lib/zylara/types';

import { consoleErrorKey, useZylaraConsole } from './ZylaraConsoleShell';
import { ConsoleCard, ConsoleLabel, ConsoleNotice } from './ZylaraConsoleUi';

function accountInitial(name: string | null | undefined, email: string | null | undefined): string {
  const source = (name?.trim() || email?.trim() || '').replace(/^@/, '');
  return source ? (Array.from(source)[0]?.toLocaleUpperCase() ?? '') : '';
}

function browserName(userAgent: string | null | undefined): string | null {
  if (!userAgent) return null;
  const ua = userAgent.toLowerCase();
  if (ua.includes('edg/')) return 'Microsoft Edge';
  if (ua.includes('firefox/')) return 'Firefox';
  if (ua.includes('opr/')) return 'Opera';
  if (ua.includes('chrome/') || ua.includes('crios')) return 'Chrome';
  if (ua.includes('safari/')) return 'Safari';
  return null;
}

type EmailMode = 'idle' | 'request' | 'confirm';

export function ZylaraProfilePanel() {
  const t = useTranslations('ZylaraConsole');
  const locale = useLocale();
  const { apiUrl, overview, setOverview, onUnauthorized } = useZylaraConsole();
  const account = overview.account;

  const fail = useCallback(
    (error: unknown, setter: (key: string) => void) => {
      const key = consoleErrorKey(error);
      if (key === 'errors.unauthorized') {
        onUnauthorized();
        return;
      }
      setter(key);
    },
    [onUnauthorized],
  );

  const applyProfile = useCallback(
    (profile: ZylaraAccountProfile) => {
      setOverview({ ...overview, account: profile });
      window.dispatchEvent(new Event('zylara:session-changed'));
    },
    [overview, setOverview],
  );

  /* ------------------------------ Name ------------------------------ */
  const [name, setName] = useState(account.name);
  const [nameBusy, setNameBusy] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [nameSaved, setNameSaved] = useState(false);

  const saveName = async (event: FormEvent) => {
    event.preventDefault();
    setNameError(null);
    setNameSaved(false);
    setNameBusy(true);
    try {
      const profile = await zylaraApi.updateProfile(apiUrl, name);
      applyProfile(profile);
      setName(profile.name);
      setNameSaved(true);
    } catch (error) {
      fail(error, setNameError);
    } finally {
      setNameBusy(false);
    }
  };

  /* ------------------------------ E-mail ---------------------------- */
  const [emailMode, setEmailMode] = useState<EmailMode>(
    account.pendingEmail ? 'confirm' : 'idle',
  );
  const [pendingEmail, setPendingEmail] = useState<string | null>(account.pendingEmail ?? null);
  const [emailNew, setEmailNew] = useState(account.pendingEmail ?? '');
  const [emailPassword, setEmailPassword] = useState('');
  const [emailCode, setEmailCode] = useState('');
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [emailChanged, setEmailChanged] = useState(false);

  const sendEmailChangeCode = async () => {
    setEmailError(null);
    setEmailChanged(false);
    if (!emailNew.trim()) {
      setEmailError('errors.invalid_email');
      return;
    }
    if (!emailPassword) {
      setEmailError('errors.invalid_current_password');
      return;
    }
    setEmailBusy(true);
    try {
      const response = await zylaraApi.requestEmailChange(apiUrl, emailNew.trim(), emailPassword);
      setPendingEmail(response.email);
      setEmailNew(response.email);
      setEmailCode('');
      setEmailMode('confirm');
    } catch (error) {
      fail(error, setEmailError);
    } finally {
      setEmailBusy(false);
    }
  };

  const submitEmailChange = async (event: FormEvent) => {
    event.preventDefault();
    await sendEmailChangeCode();
  };

  const confirmEmailChange = async (event: FormEvent) => {
    event.preventDefault();
    setEmailError(null);
    setEmailChanged(false);
    if (!emailCode.trim()) {
      setEmailError('errors.verification_required');
      return;
    }
    setEmailBusy(true);
    try {
      const profile = await zylaraApi.confirmEmailChange(apiUrl, emailCode.trim());
      applyProfile(profile);
      setPendingEmail(null);
      setEmailMode('idle');
      setEmailNew('');
      setEmailPassword('');
      setEmailCode('');
      setEmailChanged(true);
    } catch (error) {
      fail(error, setEmailError);
    } finally {
      setEmailBusy(false);
    }
  };

  const cancelEmailChange = () => {
    setEmailError(null);
    setEmailBusy(false);
    setEmailPassword('');
    setEmailCode('');
    setEmailMode('idle');
    setEmailNew(pendingEmail ?? '');
  };

  const reopenPendingEmail = () => {
    setEmailError(null);
    setEmailCode('');
    setEmailMode('confirm');
  };

  /* ------------------------------ Password -------------------------- */
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordCode, setPasswordCode] = useState('');
  const [passwordCodeBusy, setPasswordCodeBusy] = useState(false);
  const [passwordCodeSent, setPasswordCodeSent] = useState(false);
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSaved, setPasswordSaved] = useState<'changed' | 'set' | null>(null);

  const sendPasswordCode = async () => {
    setPasswordError(null);
    setPasswordSaved(null);
    setPasswordCodeBusy(true);
    try {
      await zylaraApi.sendVerificationCode(apiUrl, 'set_password');
      setPasswordCodeSent(true);
    } catch (error) {
      fail(error, setPasswordError);
    } finally {
      setPasswordCodeBusy(false);
    }
  };

  const submitPassword = async (event: FormEvent) => {
    event.preventDefault();
    setPasswordError(null);
    setPasswordSaved(null);
    if (newPassword.length < 8) {
      setPasswordError('errors.invalid_password');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('errors.password_mismatch');
      return;
    }
    if (account.hasPassword && !currentPassword) {
      setPasswordError('errors.invalid_current_password');
      return;
    }
    if (!account.hasPassword && !passwordCode.trim()) {
      setPasswordError('errors.verification_required');
      return;
    }
    setPasswordBusy(true);
    try {
      const wasSet = !account.hasPassword;
      const profile = await zylaraApi.changePassword(apiUrl, {
        ...(account.hasPassword ? { currentPassword } : { code: passwordCode.trim() }),
        newPassword,
      });
      applyProfile(profile);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordCode('');
      setPasswordCodeSent(false);
      setPasswordSaved(wasSet ? 'set' : 'changed');
      void loadSessions();
    } catch (error) {
      fail(error, setPasswordError);
    } finally {
      setPasswordBusy(false);
    }
  };

  /* ------------------------------ Sessions -------------------------- */
  const [sessions, setSessions] = useState<ZylaraAccountSession[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [sessionsError, setSessionsError] = useState<string | null>(null);
  const [sessionsBusy, setSessionsBusy] = useState<'others' | string | null>(null);
  const [othersRevoked, setOthersRevoked] = useState<number | null>(null);

  const loadSessions = useCallback(async () => {
    setSessionsLoading(true);
    setSessionsError(null);
    try {
      const response = await zylaraApi.sessions(apiUrl);
      setSessions(response.items);
    } catch (error) {
      fail(error, setSessionsError);
    } finally {
      setSessionsLoading(false);
    }
  }, [apiUrl, fail]);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  const revokeSession = async (sessionId: string) => {
    setSessionsError(null);
    setSessionsBusy(sessionId);
    setOthersRevoked(null);
    try {
      const response = await zylaraApi.revokeSession(apiUrl, sessionId);
      if (response.current) {
        window.dispatchEvent(new Event('zylara:session-changed'));
        onUnauthorized();
        return;
      }
      setSessions((current) => current.filter((session) => session.id !== sessionId));
    } catch (error) {
      fail(error, setSessionsError);
    } finally {
      setSessionsBusy(null);
    }
  };

  const revokeOthers = async () => {
    setSessionsError(null);
    setSessionsBusy('others');
    setOthersRevoked(null);
    try {
      const response = await zylaraApi.revokeOtherSessions(apiUrl);
      setOthersRevoked(response.revoked);
      await loadSessions();
    } catch (error) {
      fail(error, setSessionsError);
    } finally {
      setSessionsBusy(null);
    }
  };

  const hasOtherSessions = sessions.some((session) => !session.current);

  /* ------------------------------ Delete ---------------------------- */
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteCode, setDeleteCode] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [deleteCodeBusy, setDeleteCodeBusy] = useState(false);
  const [deleteCodeSent, setDeleteCodeSent] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const sendDeleteCode = async () => {
    setDeleteError(null);
    setDeleteCodeBusy(true);
    try {
      await zylaraApi.sendVerificationCode(apiUrl, 'delete_account');
      setDeleteCodeSent(true);
      setDeleteCode('');
    } catch (error) {
      fail(error, setDeleteError);
    } finally {
      setDeleteCodeBusy(false);
    }
  };

  const submitDelete = async (event: FormEvent) => {
    event.preventDefault();
    setDeleteError(null);
    if (!deleteConfirm) return;
    setDeleteBusy(true);
    try {
      await zylaraApi.deleteAccount(
        apiUrl,
        account.hasPassword ? { password: deletePassword } : { code: deleteCode.trim() },
      );
      window.dispatchEvent(new Event('zylara:session-changed'));
      window.location.assign(localizedPath(locale, '/'));
    } catch (error) {
      fail(error, setDeleteError);
      setDeleteBusy(false);
    }
  };

  const deleteReady =
    deleteConfirm && (account.hasPassword ? deletePassword.length > 0 : deleteCode.trim().length === 6);

  const initial = accountInitial(account.name, account.email);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-xs font-medium text-foreground-muted">{t('profile.eyebrow')}</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
          {t('profile.title')}
        </h2>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-foreground-muted">
          {t('profile.subtitle')}
        </p>
      </div>

      {/* Header / avatar (no image upload yet) */}
      <section className="ui-card p-5 sm:p-6">
        <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-start">
          <span
            aria-hidden="true"
            className="flex size-16 shrink-0 items-center justify-center rounded-full bg-accent-soft font-mono text-xl font-semibold text-accent-ink ring-1 ring-inset ring-accent/35"
          >
            {initial || '·'}
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-lg font-semibold tracking-tight text-foreground">
              {account.name.trim() || t('profile.noName')}
            </h3>
            <p className="mt-1 truncate text-sm text-foreground-muted">{account.email}</p>
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <span
                className={cn(
                  'inline-flex items-center rounded-full px-2 py-0.5 text-2xs font-medium',
                  account.emailVerified
                    ? 'bg-success-soft text-success-ink'
                    : 'bg-warning-soft text-warning-ink',
                )}
              >
                {account.emailVerified ? t('profile.verified') : t('profile.unverified')}
              </span>
              {account.authMethods.map((method) => (
                <span
                  key={method}
                  className="inline-flex items-center rounded-full bg-accent-soft px-2 py-0.5 text-2xs font-medium text-accent-ink"
                >
                  {method === 'password'
                    ? t('profile.methodPassword')
                    : method === 'google'
                      ? t('profile.methodGoogle')
                      : method}
                </span>
              ))}
            </div>
            <p className="mt-2 text-2xs text-foreground-subtle">
              {t('profile.memberSince', { date: formatDate(account.createdAt, locale) })}
            </p>
          </div>
        </div>
        <p className="mt-4 text-2xs leading-relaxed text-foreground-subtle">
          {t('profile.avatarNote')}
        </p>
      </section>

      {/* Personal data */}
      <ConsoleCard title={t('profile.personalTitle')} description={t('profile.personalDescription')}>
        <form onSubmit={saveName} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <ConsoleLabel htmlFor="profile-name">{t('profile.nameLabel')}</ConsoleLabel>
            <input
              id="profile-name"
              type="text"
              className="ui-input mt-1.5"
              maxLength={120}
              autoComplete="name"
              value={name}
              placeholder={t('profile.namePlaceholder')}
              onChange={(event) => {
                setName(event.target.value);
                setNameSaved(false);
                setNameError(null);
              }}
            />
          </div>
          <Button
            type="submit"
            variant="primary"
            size="md"
            disabled={nameBusy || name.trim() === account.name.trim()}
          >
            {nameBusy ? <Spinner /> : null}
            {nameBusy ? t('profile.nameSaving') : t('profile.nameSave')}
          </Button>
        </form>
        {nameError ? (
          <p role="alert" className="mt-2 text-xs font-medium text-danger">
            {t(nameError)}
          </p>
        ) : null}
        {nameSaved ? (
          <div className="mt-3">
            <ConsoleNotice tone="success" role="status">
              {t('profile.nameSaved')}
            </ConsoleNotice>
          </div>
        ) : null}

        <div className="mt-5 border-t border-border pt-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-foreground-muted">{t('profile.emailLabel')}</p>
              <p className="mt-1 break-all text-sm font-medium text-foreground">{account.email}</p>
              <p className="mt-1 text-2xs leading-relaxed text-foreground-subtle">
                {account.hasPassword
                  ? t('profile.emailVerifiedHint')
                  : t('profile.emailManagedByGoogle')}
              </p>
            </div>
            {account.hasPassword && emailMode === 'idle' && !pendingEmail ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setEmailMode('request');
                  setEmailError(null);
                  setEmailChanged(false);
                }}
              >
                {t('profile.emailChange')}
              </Button>
            ) : null}
          </div>

          {emailChanged ? (
            <div className="mt-3">
              <ConsoleNotice tone="success" role="status">
                {t('profile.emailChanged')}
              </ConsoleNotice>
            </div>
          ) : null}

          {emailMode === 'idle' && pendingEmail ? (
            <div className="mt-3">
              <ConsoleNotice
                tone="warning"
                role="status"
                action={
                  <div className="flex flex-wrap items-center gap-2">
                    <Button variant="secondary" size="sm" onClick={reopenPendingEmail}>
                      {t('profile.emailContinuePending')}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setEmailMode('request');
                        setEmailNew('');
                        setEmailPassword('');
                        setEmailCode('');
                        setEmailError(null);
                        setEmailChanged(false);
                      }}
                    >
                      {t('profile.emailChange')}
                    </Button>
                  </div>
                }
              >
                {t('profile.emailPending', { email: pendingEmail })}
              </ConsoleNotice>
            </div>
          ) : null}

          {emailMode === 'request' ? (
            <form onSubmit={submitEmailChange} className="ui-well mt-4 flex flex-col gap-3 p-4">
              <p className="text-xs leading-relaxed text-foreground-muted">
                {t('profile.emailChangeDescription')}
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="min-w-0">
                  <ConsoleLabel htmlFor="profile-new-email">{t('profile.newEmailLabel')}</ConsoleLabel>
                  <input
                    id="profile-new-email"
                    type="email"
                    className="ui-input mt-1.5"
                    autoComplete="email"
                    value={emailNew}
                    placeholder={t('profile.newEmailPlaceholder')}
                    onChange={(event) => setEmailNew(event.target.value)}
                  />
                </div>
                <div className="min-w-0">
                  <ConsoleLabel htmlFor="profile-email-password">
                    {t('profile.currentPasswordLabel')}
                  </ConsoleLabel>
                  <input
                    id="profile-email-password"
                    type="password"
                    className="ui-input mt-1.5"
                    autoComplete="current-password"
                    value={emailPassword}
                    placeholder={t('profile.passwordPlaceholder')}
                    onChange={(event) => setEmailPassword(event.target.value)}
                  />
                </div>
              </div>
              {emailError ? (
                <p role="alert" className="text-xs font-medium text-danger">
                  {t(emailError)}
                </p>
              ) : null}
              <div className="flex flex-wrap items-center gap-2">
                <Button type="submit" variant="primary" size="sm" disabled={emailBusy}>
                  {emailBusy ? <Spinner /> : null}
                  {emailBusy ? t('profile.emailSendingCode') : t('profile.emailSendCode')}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={emailBusy}
                  onClick={() => {
                    setEmailMode('idle');
                    setEmailError(null);
                    setEmailPassword('');
                  }}
                >
                  {t('profile.emailCancel')}
                </Button>
              </div>
            </form>
          ) : null}

          {emailMode === 'confirm' && pendingEmail ? (
            <form onSubmit={confirmEmailChange} className="ui-well mt-4 flex flex-col gap-3 p-4">
              <div>
                <p className="text-xs font-medium text-foreground">{t('profile.emailConfirmTitle')}</p>
                <p className="mt-1 text-xs leading-relaxed text-foreground-muted">
                  {t('profile.emailConfirmDescription', { email: pendingEmail })}
                </p>
              </div>
              <div className="max-w-xs">
                <ConsoleLabel htmlFor="profile-email-code">{t('profile.emailCodeLabel')}</ConsoleLabel>
                <input
                  id="profile-email-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  className="ui-input mt-1.5 font-mono tracking-widest"
                  value={emailCode}
                  placeholder={t('profile.emailCodePlaceholder')}
                  onChange={(event) => setEmailCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                />
              </div>
              {emailError ? (
                <p role="alert" className="text-xs font-medium text-danger">
                  {t(emailError)}
                </p>
              ) : null}
              <div className="flex flex-wrap items-center gap-2">
                <Button type="submit" variant="primary" size="sm" disabled={emailBusy}>
                  {emailBusy ? <Spinner /> : null}
                  {emailBusy ? t('profile.emailConfirming') : t('profile.emailConfirm')}
                </Button>
                {emailNew && emailPassword ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={emailBusy}
                    onClick={() => void sendEmailChangeCode()}
                  >
                    {t('profile.emailResend')}
                  </Button>
                ) : null}
                <Button variant="ghost" size="sm" disabled={emailBusy} onClick={cancelEmailChange}>
                  {t('profile.emailCancel')}
                </Button>
              </div>
            </form>
          ) : null}
        </div>
      </ConsoleCard>

      {/* Password */}
      <ConsoleCard
        title={t('profile.passwordTitle')}
        description={
          account.hasPassword ? t('profile.passwordDescription') : t('profile.passwordSetDescription')
        }
      >
        <form onSubmit={submitPassword} className="flex flex-col gap-3">
          {account.hasPassword ? (
            <div className="max-w-md">
              <ConsoleLabel htmlFor="profile-current-password">
                {t('profile.currentPasswordLabel')}
              </ConsoleLabel>
              <input
                id="profile-current-password"
                type="password"
                className="ui-input mt-1.5"
                autoComplete="current-password"
                maxLength={256}
                value={currentPassword}
                placeholder={t('profile.passwordPlaceholder')}
                onChange={(event) => setCurrentPassword(event.target.value)}
              />
            </div>
          ) : (
            <div className="ui-well flex flex-col gap-3 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={passwordCodeBusy}
                  onClick={() => void sendPasswordCode()}
                >
                  {passwordCodeBusy ? <Spinner /> : null}
                  {t('profile.passwordSendCode')}
                </Button>
                {passwordCodeSent ? (
                  <p role="status" className="text-xs text-foreground-muted">
                    {t('profile.codeSentTo', { email: account.email })}
                  </p>
                ) : null}
              </div>
              <div className="max-w-xs">
                <ConsoleLabel htmlFor="profile-password-code">{t('profile.codeLabel')}</ConsoleLabel>
                <input
                  id="profile-password-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  className="ui-input mt-1.5 font-mono tracking-widest"
                  value={passwordCode}
                  placeholder={t('profile.emailCodePlaceholder')}
                  onChange={(event) =>
                    setPasswordCode(event.target.value.replace(/\D/g, '').slice(0, 6))
                  }
                />
              </div>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="min-w-0">
              <ConsoleLabel htmlFor="profile-new-password" hint={t('profile.passwordMinHint')}>
                {t('profile.newPasswordLabel')}
              </ConsoleLabel>
              <input
                id="profile-new-password"
                type="password"
                className="ui-input mt-1.5"
                autoComplete="new-password"
                maxLength={256}
                value={newPassword}
                placeholder={t('profile.newPasswordPlaceholder')}
                onChange={(event) => setNewPassword(event.target.value)}
              />
            </div>
            <div className="min-w-0">
              <ConsoleLabel htmlFor="profile-confirm-password">
                {t('profile.confirmPasswordLabel')}
              </ConsoleLabel>
              <input
                id="profile-confirm-password"
                type="password"
                className="ui-input mt-1.5"
                autoComplete="new-password"
                maxLength={256}
                value={confirmPassword}
                placeholder={t('profile.confirmPasswordPlaceholder')}
                onChange={(event) => setConfirmPassword(event.target.value)}
              />
            </div>
          </div>

          {passwordError ? (
            <p role="alert" className="text-xs font-medium text-danger">
              {t(passwordError)}
            </p>
          ) : null}
          {passwordSaved ? (
            <ConsoleNotice tone="success" role="status">
              {passwordSaved === 'set' ? t('profile.passwordSetSaved') : t('profile.passwordSaved')}
            </ConsoleNotice>
          ) : null}

          <div>
            <Button type="submit" variant="primary" size="md" disabled={passwordBusy}>
              {passwordBusy ? <Spinner /> : null}
              {passwordBusy
                ? t('profile.passwordBusy')
                : account.hasPassword
                  ? t('profile.passwordSubmit')
                  : t('profile.passwordSetSubmit')}
            </Button>
          </div>
        </form>
      </ConsoleCard>

      {/* Active sessions */}
      <ConsoleCard
        title={t('profile.sessionsTitle')}
        description={t('profile.sessionsDescription')}
        action={
          <Button variant="ghost" size="sm" disabled={sessionsLoading} onClick={() => void loadSessions()}>
            {sessionsLoading ? <Spinner /> : null}
            {t('profile.sessionsRefresh')}
          </Button>
        }
      >
        {sessionsError ? (
          <ConsoleNotice tone="danger" role="alert">
            {t(sessionsError)}
          </ConsoleNotice>
        ) : sessionsLoading && sessions.length === 0 ? (
          <p className="flex items-center gap-2 text-xs text-foreground-muted">
            <Spinner />
            {t('profile.sessionsLoading')}
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            <ul className="flex flex-col gap-2">
              {sessions.map((session) => (
                <li
                  key={session.id}
                  className="ui-well flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-foreground">
                      <span>
                        {browserName(session.userAgent) ?? t('profile.sessionsUnknownBrowser')}
                      </span>
                      {session.current ? (
                        <span className="inline-flex items-center rounded-full bg-accent-soft px-2 py-0.5 text-2xs font-medium text-accent-ink">
                          {t('profile.sessionsCurrent')}
                        </span>
                      ) : null}
                    </p>
                    <p className="mt-1 text-2xs text-foreground-subtle">
                      <span>
                        {t('profile.sessionsStarted', {
                          date: formatDate(session.createdAt, locale),
                        })}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span>
                        {t('profile.sessionsLastSeen', {
                          date: formatDate(session.lastSeenAt, locale),
                        })}
                      </span>
                    </p>
                  </div>
                  {!session.current ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={sessionsBusy !== null}
                      onClick={() => void revokeSession(session.id)}
                    >
                      {sessionsBusy === session.id ? <Spinner /> : null}
                      {sessionsBusy === session.id
                        ? t('profile.sessionsRevoking')
                        : t('profile.sessionsRevoke')}
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
            {sessions.length === 0 ? (
              <p className="text-xs text-foreground-muted">{t('profile.sessionsEmpty')}</p>
            ) : null}
            {hasOtherSessions ? (
              <div>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={sessionsBusy !== null}
                  onClick={() => void revokeOthers()}
                >
                  {sessionsBusy === 'others' ? <Spinner /> : null}
                  {sessionsBusy === 'others'
                    ? t('profile.sessionsRevokingOthers')
                    : t('profile.sessionsRevokeOthers')}
                </Button>
              </div>
            ) : null}
            {othersRevoked !== null ? (
              <ConsoleNotice tone="success" role="status">
                {t('profile.sessionsOthersRevoked', { count: othersRevoked })}
              </ConsoleNotice>
            ) : null}
          </div>
        )}
      </ConsoleCard>

      {/* Danger zone */}
      <ConsoleCard title={t('profile.dangerTitle')}>
        <p className="max-w-2xl text-xs leading-relaxed text-foreground-muted">
          {t('profile.dangerDescription')}
        </p>
        {!deleteOpen ? (
          <div className="mt-4">
            <Button
              variant="danger"
              size="md"
              onClick={() => {
                setDeleteOpen(true);
                setDeleteError(null);
                setDeleteCodeSent(false);
                setDeleteConfirm(false);
                setDeletePassword('');
                setDeleteCode('');
              }}
            >
              {t('profile.dangerOpen')}
            </Button>
          </div>
        ) : (
          <form
            onSubmit={submitDelete}
            className="ui-well mt-4 flex flex-col gap-4 p-4 ring-1 ring-inset ring-danger/30"
          >
            <div>
              <p className="text-sm font-medium text-foreground">{t('profile.dangerVerifyTitle')}</p>
              <p className="mt-1 text-xs leading-relaxed text-foreground-muted">
                {account.hasPassword
                  ? t('profile.dangerVerifyPassword')
                  : t('profile.dangerVerifyCode', { email: account.email })}
              </p>
            </div>

            {account.hasPassword ? (
              <div className="max-w-md">
                <ConsoleLabel htmlFor="profile-delete-password">
                  {t('profile.currentPasswordLabel')}
                </ConsoleLabel>
                <input
                  id="profile-delete-password"
                  type="password"
                  className="ui-input mt-1.5"
                  autoComplete="current-password"
                  maxLength={256}
                  value={deletePassword}
                  placeholder={t('profile.passwordPlaceholder')}
                  onChange={(event) => setDeletePassword(event.target.value)}
                />
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={deleteCodeBusy}
                    onClick={() => void sendDeleteCode()}
                  >
                    {deleteCodeBusy ? <Spinner /> : null}
                    {t('profile.dangerSendCode')}
                  </Button>
                  {deleteCodeSent ? (
                    <p role="status" className="text-xs text-foreground-muted">
                      {t('profile.dangerCodeSent', { email: account.email })}
                    </p>
                  ) : null}
                </div>
                <div className="max-w-xs">
                  <ConsoleLabel htmlFor="profile-delete-code">{t('profile.codeLabel')}</ConsoleLabel>
                  <input
                    id="profile-delete-code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    className="ui-input mt-1.5 font-mono tracking-widest"
                    value={deleteCode}
                    placeholder={t('profile.emailCodePlaceholder')}
                    onChange={(event) =>
                      setDeleteCode(event.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                  />
                </div>
              </div>
            )}

            <label className="flex items-start gap-2.5 text-xs leading-relaxed text-foreground-muted">
              <input
                type="checkbox"
                className="mt-0.5 size-4 shrink-0 accent-accent"
                checked={deleteConfirm}
                onChange={(event) => setDeleteConfirm(event.target.checked)}
              />
              <span>{t('profile.dangerConfirmCheckbox')}</span>
            </label>

            {deleteError ? (
              <p role="alert" className="text-xs font-medium text-danger">
                {t(deleteError)}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" variant="danger" size="md" disabled={!deleteReady || deleteBusy}>
                {deleteBusy ? <Spinner /> : null}
                {deleteBusy ? t('profile.dangerDeleting') : t('profile.dangerSubmit')}
              </Button>
              <Button
                variant="ghost"
                size="md"
                disabled={deleteBusy}
                onClick={() => {
                  setDeleteOpen(false);
                  setDeleteError(null);
                  setDeletePassword('');
                  setDeleteCode('');
                  setDeleteConfirm(false);
                }}
              >
                {t('profile.dangerCancel')}
              </Button>
            </div>
          </form>
        )}
      </ConsoleCard>
    </div>
  );
}
