'use client';

import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useLocale, useTranslations } from 'next-intl';

import { Badge } from '@/components/ui/Badge';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { zylaraApi } from '@/lib/zylara/client';
import {
  formatCredits,
  formatDate,
  MAX_LIMIT_MICRO_CREDITS,
  microCreditsToInput,
  parseCreditsInputToMicros,
} from '@/lib/zylara/format';
import type {
  ZylaraTeamMember,
  ZylaraTeamModel,
  ZylaraTeamOverview,
} from '@/lib/zylara/types';

import { consoleErrorKey, useZylaraConsole } from './ZylaraConsoleShell';
import { ConsoleCard, ConsoleLabel, ConsoleNotice, ConsoleStat } from './ZylaraConsoleUi';

function parseLimitInput(raw: string): { value: number | null; invalid: boolean } {
  const trimmed = raw.trim();
  if (!trimmed) return { value: null, invalid: false };
  const parsed = parseCreditsInputToMicros(trimmed);
  if (parsed == null || parsed > MAX_LIMIT_MICRO_CREDITS) {
    return { value: null, invalid: true };
  }
  return { value: parsed, invalid: false };
}

export function ZylaraTeamPanel() {
  const t = useTranslations('ZylaraConsole');
  const locale = useLocale();
  const { apiUrl, overview, refreshOverview, onUnauthorized } = useZylaraConsole();

  const [data, setData] = useState<ZylaraTeamOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const [teamName, setTeamName] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [limitInput, setLimitInput] = useState('');
  const [memberLimits, setMemberLimits] = useState<Record<string, string>>({});
  const [models, setModels] = useState<ZylaraTeamModel[] | null>(null);
  const [selectedModels, setSelectedModels] = useState<Set<string> | null>(null);
  const [modelsLoading, setModelsLoading] = useState(false);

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

  const loadTeam = useCallback(async () => {
    setLoadError(null);
    try {
      const response = await zylaraApi.team(apiUrl);
      setData(response);
      if (response.team?.name) setTeamName(response.team.name);
      if (response.team?.role === 'owner') {
        setModelsLoading(true);
        try {
          const modelsResponse = await zylaraApi.teamModels(apiUrl);
          setModels(modelsResponse.items);
          setSelectedModels(
            response.allowedModels ? new Set(response.allowedModels) : null,
          );
        } catch (error) {
          fail(error, setLoadError);
        } finally {
          setModelsLoading(false);
        }
      } else {
        setModels(null);
        setSelectedModels(null);
      }
    } catch (error) {
      fail(error, setLoadError);
    } finally {
      setLoading(false);
    }
  }, [apiUrl, fail]);

  useEffect(() => {
    void loadTeam();
  }, [loadTeam]);

  useEffect(() => {
    if (!data) return;
    const next: Record<string, string> = {};
    for (const member of data.members) {
      next[member.userId] =
        member.monthlyLimitMicroCredits == null
          ? ''
          : microCreditsToInput(member.monthlyLimitMicroCredits);
    }
    setMemberLimits(next);
  }, [data]);

  const reloadAll = async () => {
    await loadTeam();
    await refreshOverview();
  };

  const team = data?.team ?? overview.team ?? null;

  const saveName = async (event: FormEvent) => {
    event.preventDefault();
    setActionError(null);
    setNotice(null);
    setBusy('name');
    try {
      await zylaraApi.updateTeam(apiUrl, teamName);
      setNotice('team.nameSaved');
      await reloadAll();
    } catch (error) {
      fail(error, setActionError);
    } finally {
      setBusy(null);
    }
  };

  const addMember = async (event: FormEvent) => {
    event.preventDefault();
    setActionError(null);
    setNotice(null);
    const parsed = parseLimitInput(limitInput);
    if (parsed.invalid) {
      setActionError('team.invalidLimit');
      return;
    }
    if (!emailInput.trim()) {
      setActionError('errors.invalid_email');
      return;
    }
    setBusy('add');
    try {
      await zylaraApi.addTeamMember(apiUrl, emailInput.trim(), parsed.value);
      setEmailInput('');
      setLimitInput('');
      setNotice('team.memberAdded');
      await reloadAll();
    } catch (error) {
      fail(error, setActionError);
    } finally {
      setBusy(null);
    }
  };

  const saveMemberLimit = async (member: ZylaraTeamMember) => {
    setActionError(null);
    setNotice(null);
    const parsed = parseLimitInput(memberLimits[member.userId] ?? '');
    if (parsed.invalid) {
      setActionError('team.invalidLimit');
      return;
    }
    setBusy(`limit:${member.userId}`);
    try {
      await zylaraApi.updateTeamMember(apiUrl, member.userId, {
        monthlyLimitMicroCredits: parsed.value,
      });
      setNotice('team.memberUpdated');
      await reloadAll();
    } catch (error) {
      fail(error, setActionError);
    } finally {
      setBusy(null);
    }
  };

  const toggleMemberStatus = async (member: ZylaraTeamMember) => {
    setActionError(null);
    setNotice(null);
    setBusy(`status:${member.userId}`);
    try {
      await zylaraApi.updateTeamMember(apiUrl, member.userId, {
        status: member.status === 'active' ? 'suspended' : 'active',
      });
      setNotice('team.memberUpdated');
      await reloadAll();
    } catch (error) {
      fail(error, setActionError);
    } finally {
      setBusy(null);
    }
  };

  const removeMember = async (member: ZylaraTeamMember) => {
    const displayName = member.name?.trim() || member.email;
    if (!window.confirm(t('team.confirmRemove', { name: displayName }))) return;
    setActionError(null);
    setNotice(null);
    setBusy(`remove:${member.userId}`);
    try {
      await zylaraApi.removeTeamMember(apiUrl, member.userId);
      setNotice('team.memberRemoved');
      await reloadAll();
    } catch (error) {
      fail(error, setActionError);
    } finally {
      setBusy(null);
    }
  };

  const leaveTeam = async () => {
    if (!window.confirm(t('team.leaveConfirm'))) return;
    setActionError(null);
    setNotice(null);
    setBusy('leave');
    try {
      await zylaraApi.leaveTeam(apiUrl);
      setNotice('team.leftTeam');
      await reloadAll();
    } catch (error) {
      fail(error, setActionError);
    } finally {
      setBusy(null);
    }
  };

  const toggleModel = (modelId: string) => {
    setSelectedModels((current) => {
      const allIds = models?.map((model) => model.id) ?? [];
      if (current === null) {
        const next = new Set(allIds);
        if (next.has(modelId)) next.delete(modelId);
        else next.add(modelId);
        return next;
      }
      const next = new Set(current);
      if (next.has(modelId)) next.delete(modelId);
      else next.add(modelId);
      return next;
    });
  };

  const toggleAllModels = () => {
    const allIds = models?.map((model) => model.id) ?? [];
    const allSelected =
      selectedModels === null ||
      (allIds.length > 0 && selectedModels.size === allIds.length);
    setSelectedModels(allSelected ? new Set() : null);
  };

  const saveModels = async () => {
    setActionError(null);
    setNotice(null);
    const allIds = models?.map((model) => model.id) ?? [];
    const allSelected =
      selectedModels === null ||
      (allIds.length > 0 && selectedModels.size === allIds.length);
    const body = allSelected ? null : Array.from(selectedModels ?? []);
    setBusy('models');
    try {
      const response = await zylaraApi.setTeamModels(apiUrl, body);
      setModels(response.items);
      setSelectedModels(body ? new Set(body) : null);
      setData((current) => (current ? { ...current, allowedModels: body } : current));
      setNotice('team.modelsSaved');
    } catch (error) {
      fail(error, setActionError);
    } finally {
      setBusy(null);
    }
  };

  if (loading && !data) {
    return (
      <ConsoleCard title={t('team.title')} description={t('team.subtitle')}>
        <p className="flex items-center gap-2 text-xs text-foreground-muted">
          <Spinner />
          {t('team.loading')}
        </p>
      </ConsoleCard>
    );
  }

  if (loadError && !data) {
    return (
      <ConsoleNotice
        tone="danger"
        role="alert"
        title={t('team.loadErrorTitle')}
        action={
          <Button variant="secondary" size="sm" onClick={() => void loadTeam()}>
            {t('common.retry')}
          </Button>
        }
      >
        {t(loadError)}
      </ConsoleNotice>
    );
  }

  if (!team) {
    return (
      <div className="flex flex-col gap-4">
        {notice ? (
          <ConsoleNotice tone="success" role="status">
            {t(notice)}
          </ConsoleNotice>
        ) : null}
        <ConsoleCard
          title={t('team.emptyTitle')}
          description={t('team.emptyBody')}
          action={
            <ButtonLink href="/billing" variant="primary" size="sm">
              {t('team.goBilling')}
            </ButtonLink>
          }
        >
          <p className="text-xs leading-relaxed text-foreground-muted">
            {t('team.emptyHint')}
          </p>
        </ConsoleCard>
      </div>
    );
  }

  const isOwner = team.role === 'owner';
  const allModels = models ?? [];
  const enabledModelCount =
    selectedModels === null
      ? allModels.length
      : allModels.filter((model) => selectedModels.has(model.id)).length;
  const allSelected =
    selectedModels === null ||
    (allModels.length > 0 && selectedModels.size === allModels.length);

  return (
    <div className="flex flex-col gap-4">
      {actionError ? (
        <ConsoleNotice tone="danger" role="alert">
          {t(actionError)}
        </ConsoleNotice>
      ) : null}
      {notice ? (
        <ConsoleNotice tone="success" role="status">
          {t(notice)}
        </ConsoleNotice>
      ) : null}

      {isOwner ? (
        <>
          <ConsoleCard title={t('team.title')} description={t('team.subtitle')}>
            {!team.active ? (
              <div className="mb-4">
                <ConsoleNotice tone="warning" role="status">
                  {t('team.inactiveNotice')}
                </ConsoleNotice>
              </div>
            ) : null}
            <div className="grid gap-3 sm:grid-cols-3">
              <ConsoleStat
                label={t('team.planLabel')}
                value={team.planId}
                hint={t('team.planSeatsHint', { seats: team.maxMembers })}
              />
              <ConsoleStat
                label={t('team.seatsLabel')}
                value={`${team.seatsUsed} / ${team.maxMembers}`}
                hint={t('team.seatsHint')}
              />
              <ConsoleStat
                label={t('team.statusLabel')}
                value={
                  team.active ? t('team.statusActive') : t('team.statusInactive')
                }
                hint={
                  team.subscriptionStatus
                    ? t(`billing.subscription.status.${team.subscriptionStatus}`, {
                        defaultValue: team.subscriptionStatus,
                      })
                    : undefined
                }
              />
            </div>
            {team.cancelAtPeriodEnd ? (
              <p className="mt-3 text-xs text-warning">
                {team.currentPeriodEnd
                  ? t('team.cancelsOn', {
                      date: formatDate(team.currentPeriodEnd, locale, {
                        dateStyle: 'medium',
                      }),
                    })
                  : t('team.cancelScheduled')}
              </p>
            ) : team.currentPeriodEnd ? (
              <p className="mt-3 text-2xs text-foreground-subtle">
                {t('team.renewsOn', {
                  date: formatDate(team.currentPeriodEnd, locale, {
                    dateStyle: 'medium',
                  }),
                })}
              </p>
            ) : null}

            <form className="mt-5 flex flex-wrap items-end gap-3" onSubmit={saveName}>
              <div className="min-w-[220px] flex-1">
                <ConsoleLabel htmlFor="team-name">{t('team.nameLabel')}</ConsoleLabel>
                <input
                  id="team-name"
                  className="ui-input mt-1.5"
                  type="text"
                  maxLength={80}
                  value={teamName}
                  onChange={(event) => setTeamName(event.target.value)}
                  autoComplete="organization"
                />
              </div>
              <Button
                type="submit"
                variant="secondary"
                size="sm"
                disabled={busy !== null || teamName.trim() === ''}
              >
                {busy === 'name' ? <Spinner /> : null}
                {t('team.saveName')}
              </Button>
              <ButtonLink href="/billing" variant="ghost" size="sm">
                {t('team.manageBilling')}
              </ButtonLink>
            </form>
          </ConsoleCard>

          <ConsoleCard
            title={t('team.membersTitle')}
            description={t('team.membersDescription', {
              used: team.seatsUsed,
              max: team.maxMembers,
            })}
          >
            <form
              className="flex flex-wrap items-end gap-3 rounded-2xl bg-surface px-4 py-3 ring-1 ring-inset ring-border"
              onSubmit={addMember}
            >
              <div className="min-w-[220px] flex-1">
                <ConsoleLabel htmlFor="team-member-email">{t('team.emailLabel')}</ConsoleLabel>
                <input
                  id="team-member-email"
                  className="ui-input mt-1.5"
                  type="email"
                  value={emailInput}
                  placeholder={t('team.emailPlaceholder')}
                  autoComplete="off"
                  onChange={(event) => setEmailInput(event.target.value)}
                />
              </div>
              <div className="w-full min-w-[180px] sm:w-48">
                <ConsoleLabel htmlFor="team-member-limit">
                  {t('team.limitLabel')}
                </ConsoleLabel>
                <input
                  id="team-member-limit"
                  className="ui-input mt-1.5 tabular-nums"
                  type="text"
                  inputMode="decimal"
                  value={limitInput}
                  placeholder={t('team.limitPlaceholder')}
                  autoComplete="off"
                  onChange={(event) => setLimitInput(event.target.value)}
                />
              </div>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={busy !== null || emailInput.trim() === ''}
              >
                {busy === 'add' ? <Spinner /> : null}
                {t('team.addMember')}
              </Button>
            </form>
            <p className="mt-2 text-2xs text-foreground-subtle">{t('team.addMemberHint')}</p>

            {data ? (
              data.members.length === 0 ? (
                <p className="mt-4 text-xs text-foreground-muted">
                  {t('team.membersEmpty')}
                </p>
              ) : (
                <ul className="mt-4 flex flex-col divide-y divide-border">
                  {data.members.map((member) => {
                    const rowBusy =
                      busy === `limit:${member.userId}` ||
                      busy === `status:${member.userId}` ||
                      busy === `remove:${member.userId}`;
                    return (
                      <li key={member.userId} className="flex flex-col gap-3 py-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-medium text-foreground">
                                {member.name?.trim() || member.email}
                              </p>
                              <Badge tone={member.status === 'active' ? 'success' : 'warning'}>
                                {t(`team.memberStatus.${member.status}`)}
                              </Badge>
                            </div>
                            <p className="mt-0.5 text-xs text-foreground-muted">
                              {member.email}
                            </p>
                            <p className="mt-1 text-2xs text-foreground-subtle">
                              {t('team.memberMeta', {
                                spent: formatCredits(member.monthlySpentMicroCredits, locale),
                                joined: formatDate(member.joinedAt, locale, {
                                  dateStyle: 'medium',
                                }),
                              })}
                            </p>
                            <p className="mt-0.5 text-2xs text-foreground-subtle">
                              {member.monthlyLimitMicroCredits == null
                                ? t('team.noLimit')
                                : t('team.memberRemaining', {
                                    remaining: formatCredits(
                                      Math.max(0, member.monthlyRemainingMicroCredits ?? 0),
                                      locale,
                                    ),
                                  })}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <Button
                              variant="secondary"
                              size="sm"
                              disabled={busy !== null}
                              onClick={() => void toggleMemberStatus(member)}
                            >
                              {busy === `status:${member.userId}` ? <Spinner /> : null}
                              {member.status === 'active'
                                ? t('team.suspend')
                                : t('team.reactivate')}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={busy !== null}
                              onClick={() => void removeMember(member)}
                            >
                              {busy === `remove:${member.userId}` ? <Spinner /> : null}
                              {t('team.remove')}
                            </Button>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-end gap-2">
                          <div className="w-56 max-w-full">
                            <ConsoleLabel htmlFor={`team-limit-${member.userId}`}>
                              {t('team.memberLimitLabel')}
                            </ConsoleLabel>
                            <input
                              id={`team-limit-${member.userId}`}
                              className="ui-input mt-1.5 tabular-nums"
                              type="text"
                              inputMode="decimal"
                              value={memberLimits[member.userId] ?? ''}
                              placeholder={t('team.limitPlaceholder')}
                              autoComplete="off"
                              onChange={(event) =>
                                setMemberLimits((current) => ({
                                  ...current,
                                  [member.userId]: event.target.value,
                                }))
                              }
                            />
                          </div>
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={busy !== null || rowBusy}
                            onClick={() => void saveMemberLimit(member)}
                          >
                            {busy === `limit:${member.userId}` ? <Spinner /> : null}
                            {t('team.saveLimit')}
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )
            ) : null}
          </ConsoleCard>

          <ConsoleCard
            title={t('team.modelsTitle')}
            description={t('team.modelsDescription')}
            action={
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busy !== null || modelsLoading || allModels.length === 0}
                  onClick={toggleAllModels}
                >
                  {allSelected ? t('team.clearAll') : t('team.selectAll')}
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={busy !== null || modelsLoading || allModels.length === 0}
                  onClick={() => void saveModels()}
                >
                  {busy === 'models' ? <Spinner /> : null}
                  {t('team.modelsSave')}
                </Button>
              </div>
            }
          >
            {modelsLoading ? (
              <p className="flex items-center gap-2 text-xs text-foreground-muted">
                <Spinner />
                {t('team.modelsLoading')}
              </p>
            ) : allModels.length === 0 ? (
              <p className="text-xs text-foreground-muted">{t('team.modelsEmpty')}</p>
            ) : (
              <>
                <p className="text-xs text-foreground-muted">
                  {t('team.modelCount', {
                    enabled: enabledModelCount,
                    total: allModels.length,
                  })}
                </p>
                <div className="mt-3 max-h-96 overflow-y-auto rounded-2xl ring-1 ring-inset ring-border">
                  <ul className="divide-y divide-border">
                    {allModels.map((model) => {
                      const checked =
                        selectedModels === null || selectedModels.has(model.id);
                      return (
                        <li key={model.id}>
                          <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-xs hover:bg-surface-hover">
                            <input
                              type="checkbox"
                              className="size-4 accent-accent"
                              checked={checked}
                              onChange={() => toggleModel(model.id)}
                            />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate font-medium text-foreground">
                                {model.name}
                              </span>
                              <span className="block truncate text-2xs text-foreground-subtle">
                                {model.id} · {model.upstream}
                              </span>
                            </span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </>
            )}
          </ConsoleCard>
        </>
      ) : (
        <>
          <ConsoleCard title={t('team.title')} description={t('team.memberDescription')}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-semibold tracking-tight text-foreground">
                    {team.name}
                  </h2>
                  <Badge tone={team.active && team.memberStatus !== 'suspended' ? 'success' : 'warning'}>
                    {team.active && team.memberStatus !== 'suspended'
                      ? t('team.statusActive')
                      : t('team.statusInactive')}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-foreground-muted">
                  {t('team.memberPlanLine', {
                    plan: team.planId,
                    seats: team.maxMembers,
                    used: team.seatsUsed,
                  })}
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                disabled={busy !== null}
                onClick={() => void leaveTeam()}
              >
                {busy === 'leave' ? <Spinner /> : null}
                {t('team.leaveTeam')}
              </Button>
            </div>
            {!team.active || team.memberStatus === 'suspended' ? (
              <div className="mt-4">
                <ConsoleNotice tone="warning" role="status">
                  {team.memberStatus === 'suspended'
                    ? t('team.memberSuspendedNotice')
                    : t('team.memberInactiveNotice')}
                </ConsoleNotice>
              </div>
            ) : null}
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <ConsoleStat
                label={t('team.memberPoolLabel')}
                value={`${formatCredits(overview.credits.balanceMicroCredits, locale)} ${t('billing.unit')}`}
              />
              <ConsoleStat
                label={t('team.memberSpentLabel')}
                value={`${formatCredits(team.monthlySpentMicroCredits ?? 0, locale)} ${t('billing.unit')}`}
              />
              <ConsoleStat
                label={t('team.memberLimitLabelShort')}
                value={
                  team.monthlyLimitMicroCredits == null
                    ? t('team.noLimit')
                    : `${formatCredits(team.monthlyLimitMicroCredits, locale)} ${t('billing.unit')}`
                }
                hint={
                  team.monthlyRemainingMicroCredits == null
                    ? undefined
                    : t('team.memberRemaining', {
                        remaining: formatCredits(
                          Math.max(0, team.monthlyRemainingMicroCredits),
                          locale,
                        ),
                      })
                }
              />
            </div>
            <p className="mt-3 text-2xs leading-relaxed text-foreground-subtle">
              {t('team.memberPoolHint')}
            </p>
          </ConsoleCard>
        </>
      )}
    </div>
  );
}
