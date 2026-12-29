/**
 * Cliente browser do console ZylaraAI.
 *
 * Não guarda token nenhum: usa a sessão web do zylara-api via cookie HttpOnly
 * (`credentials: 'include'`). Toda mutação leva `x-zylara-csrf: 1`, que o
 * servidor exige junto de um `Origin` permitido. Os segredos de API key criados
 * aqui ficam apenas em memória até a pessoa copiar.
 */

import type {
  ZylaraAccountProfile,
  ZylaraAccountSessions,
  ZylaraApiKey,
  ZylaraBillingCatalog,
  ZylaraCheckoutInput,
  ZylaraCheckoutResponse,
  ZylaraCreateApiKeyInput,
  ZylaraCreatedKey,
  ZylaraDeleteAccountInput,
  ZylaraEmailChangeResponse,
  ZylaraLedgerPage,
  ZylaraOverview,
  ZylaraPasswordChangeInput,
  ZylaraPortalResponse,
  ZylaraQuotaInput,
  ZylaraRevokeOthersResponse,
  ZylaraRevokeSessionResponse,
  ZylaraTeamInfo,
  ZylaraTeamMember,
  ZylaraTeamMemberUpdateInput,
  ZylaraTeamModels,
  ZylaraTeamOverview,
  ZylaraUpdateApiKeyInput,
  ZylaraUsageFacets,
  ZylaraUsagePage,
  ZylaraUsageParams,
  ZylaraUsageSummary,
  ZylaraVerificationCodeResponse,
  ZylaraVerificationPurpose,
} from '@/lib/zylara/types';

export class ZylaraApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ZylaraApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

type QueryValue = string | number | boolean | undefined | null;

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  query?: Record<string, QueryValue>;
};

function buildUrl(apiUrl: string, path: string, query?: Record<string, QueryValue>): URL {
  const base = apiUrl.replace(/\/+$/, '');
  const url = new URL(`${base}${path.startsWith('/') ? path : `/${path}`}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value == null || value === '') continue;
      url.searchParams.set(key, String(value));
    }
  }
  return url;
}

function parseError(status: number, raw: string, payload: unknown): ZylaraApiError {
  const body = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : null;
  const nested = body?.error;
  if (nested && typeof nested === 'object') {
    const error = nested as Record<string, unknown>;
    const code =
      typeof error.code === 'string' && error.code.trim() ? error.code.trim() : `http_${status}`;
    const message =
      typeof error.message === 'string' && error.message.trim()
        ? error.message.trim()
        : raw.trim() || `HTTP ${status}`;
    return new ZylaraApiError(status, code, message, error.details);
  }
  if (typeof nested === 'string' && nested.trim()) {
    return new ZylaraApiError(status, `http_${status}`, nested.trim());
  }
  const message = raw.trim().slice(0, 300) || `HTTP ${status}`;
  return new ZylaraApiError(status, `http_${status}`, message);
}

export async function zylaraFetch<T>(
  apiUrl: string,
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const method = options.method ?? 'GET';
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (method !== 'GET') headers['x-zylara-csrf'] = '1';

  let response: Response;
  try {
    response = await fetch(buildUrl(apiUrl, path, options.query).toString(), {
      method,
      headers,
      credentials: 'include',
      mode: 'cors',
      cache: 'no-store',
      redirect: 'error',
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ZylaraApiError(0, 'network', 'network');
  }

  const raw = await response.text();
  let payload: unknown = null;
  if (raw.trim()) {
    try {
      payload = JSON.parse(raw);
    } catch {
      payload = null;
    }
  }
  if (!response.ok) throw parseError(response.status, raw, payload);
  return (payload ?? null) as T;
}

/** URL absoluta do login/cadastro do zylara-api, preservando o retorno. */
export function zylaraAuthUrl(apiUrl: string, mode: 'login' | 'signup', returnTo: string): string {
  const url = new URL(`${apiUrl.replace(/\/+$/, '')}/${mode}`);
  url.searchParams.set('return_to', returnTo);
  return url.toString();
}

/** Hosts oficiais do Stripe para Checkout e Billing Portal. */
export const STRIPE_BILLING_HOSTS = ['checkout.stripe.com', 'billing.stripe.com'] as const;

function isLocalDevHost(hostname: string): boolean {
  return ['localhost', '127.0.0.1', '[::1]', '::1'].includes(hostname);
}

/**
 * Só https em produção (http apenas em localhost durante dev): nunca navega
 * para `javascript:`, `data:` ou host inesperado vindo de uma resposta.
 */
export function safeExternalUrl(
  raw: string | null | undefined,
  allowedHosts?: readonly string[],
): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    const production = process.env.NODE_ENV === 'production';
    const https = url.protocol === 'https:';
    const localDevHttp = !production && url.protocol === 'http:' && isLocalDevHost(url.hostname);
    if (!https && !localDevHttp) return null;
    if (url.username || url.password) return null;
    if (allowedHosts && !allowedHosts.includes(url.hostname.toLowerCase())) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function navigateToExternal(
  raw: string | null | undefined,
  allowedHosts?: readonly string[],
): boolean {
  const url = safeExternalUrl(raw, allowedHosts);
  if (!url) return false;
  window.location.assign(url);
  return true;
}

function usageQuery(params: ZylaraUsageParams): Record<string, QueryValue> {
  return {
    from: params.from,
    to: params.to,
    model: params.model,
    provider: params.provider,
    status: params.status,
    apiKeyId: params.apiKeyId,
    limit: params.limit,
    cursor: params.cursor,
    groupBy: params.groupBy,
  };
}

export const zylaraApi = {
  overview: (apiUrl: string) => zylaraFetch<ZylaraOverview>(apiUrl, '/v1/account/overview'),

  updateProfile: (apiUrl: string, name: string) =>
    zylaraFetch<ZylaraAccountProfile>(apiUrl, '/v1/account/profile', {
      method: 'PATCH',
      body: { name },
    }),

  changePassword: (apiUrl: string, input: ZylaraPasswordChangeInput) =>
    zylaraFetch<ZylaraAccountProfile>(apiUrl, '/v1/account/password', {
      method: 'POST',
      body: input,
    }),

  requestEmailChange: (apiUrl: string, newEmail: string, currentPassword: string) =>
    zylaraFetch<ZylaraEmailChangeResponse>(apiUrl, '/v1/account/email-change', {
      method: 'POST',
      body: { newEmail, currentPassword },
    }),

  confirmEmailChange: (apiUrl: string, code: string) =>
    zylaraFetch<ZylaraAccountProfile>(apiUrl, '/v1/account/email-change/confirm', {
      method: 'POST',
      body: { code },
    }),

  sendVerificationCode: (apiUrl: string, purpose: ZylaraVerificationPurpose) =>
    zylaraFetch<ZylaraVerificationCodeResponse>(apiUrl, '/v1/account/verification-codes', {
      method: 'POST',
      body: { purpose },
    }),

  deleteAccount: (apiUrl: string, input: ZylaraDeleteAccountInput) =>
    zylaraFetch<{ deleted: boolean }>(apiUrl, '/v1/account', {
      method: 'DELETE',
      body: input,
    }),

  sessions: (apiUrl: string) => zylaraFetch<ZylaraAccountSessions>(apiUrl, '/v1/account/sessions'),

  revokeSession: (apiUrl: string, sessionId: string) =>
    zylaraFetch<ZylaraRevokeSessionResponse>(
      apiUrl,
      `/v1/account/sessions/${encodeURIComponent(sessionId)}`,
      { method: 'DELETE' },
    ),

  revokeOtherSessions: (apiUrl: string) =>
    zylaraFetch<ZylaraRevokeOthersResponse>(apiUrl, '/v1/account/sessions/revoke-others', {
      method: 'POST',
      body: {},
    }),

  setQuota: (apiUrl: string, input: ZylaraQuotaInput) =>
    zylaraFetch<ZylaraOverview>(apiUrl, '/v1/account/quota', { method: 'PATCH', body: input }),

  team: (apiUrl: string) => zylaraFetch<ZylaraTeamOverview>(apiUrl, '/v1/team'),

  updateTeam: (apiUrl: string, name: string) =>
    zylaraFetch<{ team: ZylaraTeamInfo }>(apiUrl, '/v1/team', {
      method: 'PATCH',
      body: { name },
    }),

  addTeamMember: (apiUrl: string, email: string, monthlyLimitMicroCredits?: number | null) =>
    zylaraFetch<{ member: ZylaraTeamMember }>(apiUrl, '/v1/team/members', {
      method: 'POST',
      body: { email, monthlyLimitMicroCredits: monthlyLimitMicroCredits ?? null },
    }),

  updateTeamMember: (apiUrl: string, userId: string, input: ZylaraTeamMemberUpdateInput) =>
    zylaraFetch<{ member: ZylaraTeamMember }>(
      apiUrl,
      `/v1/team/members/${encodeURIComponent(userId)}`,
      { method: 'PATCH', body: input },
    ),

  removeTeamMember: (apiUrl: string, userId: string) =>
    zylaraFetch<{ removed: boolean }>(apiUrl, `/v1/team/members/${encodeURIComponent(userId)}`, {
      method: 'DELETE',
    }),

  leaveTeam: (apiUrl: string) =>
    zylaraFetch<{ left: boolean }>(apiUrl, '/v1/team/leave', { method: 'POST', body: {} }),

  teamModels: (apiUrl: string) => zylaraFetch<ZylaraTeamModels>(apiUrl, '/v1/team/models'),

  setTeamModels: (apiUrl: string, allowedModels: string[] | null) =>
    zylaraFetch<ZylaraTeamModels>(apiUrl, '/v1/team/models', {
      method: 'PUT',
      body: { allowedModels },
    }),

  ledger: (apiUrl: string, beforeId?: number | null, limit = 20) =>
    zylaraFetch<ZylaraLedgerPage>(apiUrl, '/v1/account/credits/ledger', {
      query: { beforeId: beforeId ?? undefined, limit },
    }),

  catalog: (apiUrl: string) => zylaraFetch<ZylaraBillingCatalog>(apiUrl, '/v1/billing/catalog'),

  createCheckout: (apiUrl: string, input: ZylaraCheckoutInput) =>
    zylaraFetch<ZylaraCheckoutResponse>(apiUrl, '/v1/billing/checkout-sessions', {
      method: 'POST',
      body: input,
    }),

  createPortal: (apiUrl: string) =>
    zylaraFetch<ZylaraPortalResponse>(apiUrl, '/v1/billing/portal-sessions', {
      method: 'POST',
      body: {},
    }),

  listApiKeys: (apiUrl: string, includeExpired = false) =>
    zylaraFetch<{ items: ZylaraApiKey[] }>(apiUrl, '/v1/account/api-keys', {
      query: { includeExpired: includeExpired ? true : undefined },
    }),

  createApiKey: (apiUrl: string, input: ZylaraCreateApiKeyInput) =>
    zylaraFetch<ZylaraCreatedKey>(apiUrl, '/v1/account/api-keys', {
      method: 'POST',
      body: input,
    }),

  updateApiKey: (apiUrl: string, keyId: string, input: ZylaraUpdateApiKeyInput) =>
    zylaraFetch<{ key: ZylaraApiKey }>(
      apiUrl,
      `/v1/account/api-keys/${encodeURIComponent(keyId)}`,
      { method: 'PATCH', body: input },
    ),

  rotateApiKey: (apiUrl: string, keyId: string) =>
    zylaraFetch<ZylaraCreatedKey>(
      apiUrl,
      `/v1/account/api-keys/${encodeURIComponent(keyId)}/rotate`,
      { method: 'POST' },
    ),

  revokeApiKey: (apiUrl: string, keyId: string) =>
    zylaraFetch<{ revoked: boolean }>(apiUrl, `/v1/account/api-keys/${encodeURIComponent(keyId)}`, {
      method: 'DELETE',
    }),

  usage: (apiUrl: string, params: ZylaraUsageParams) =>
    zylaraFetch<ZylaraUsagePage>(apiUrl, '/v1/account/usage', { query: usageQuery(params) }),

  usageSummary: (apiUrl: string, params: ZylaraUsageParams) =>
    zylaraFetch<ZylaraUsageSummary>(apiUrl, '/v1/account/usage/summary', {
      query: usageQuery(params),
    }),

  usageFacets: (apiUrl: string) =>
    zylaraFetch<ZylaraUsageFacets>(apiUrl, '/v1/account/usage/facets'),

  logout: (apiUrl: string) =>
    zylaraFetch<{ ok: boolean }>(apiUrl, '/v1/auth/logout', { method: 'POST', body: {} }),
};

/**
 * Código estável → chave de mensagem em `ZylaraConsole.errors`. O componente
 * traduz; nunca mostramos a mensagem crua em português da API para todos os
 * idiomas.
 */
export function zylaraErrorKey(error: unknown): string {
  if (!(error instanceof ZylaraApiError)) return 'unknown';
  if (error.code === 'network' || error.status === 0) return 'network';
  if (error.status === 401 || error.code === 'invalid_token') return 'unauthorized';
  switch (error.code) {
    case 'invalid_csrf':
      return 'forbidden';
    case 'email_unverified':
      return 'email_unverified';
    case 'billing_unavailable':
      return 'billing_unavailable';
    case 'no_billing_customer':
      return 'no_billing_customer';
    case 'too_many_api_keys':
      return 'too_many_api_keys';
    case 'invalid_name':
      return 'invalid_name';
    case 'invalid_expiry':
      return 'invalid_expiry';
    case 'invalid_update':
      return 'invalid_update';
    case 'api_key_expired':
      return 'api_key_expired';
    case 'api_key_disabled':
      return 'api_key_disabled';
    case 'invalid_profile_name':
      return 'invalid_profile_name';
    case 'invalid_password':
      return 'invalid_password';
    case 'invalid_current_password':
      return 'invalid_current_password';
    case 'password_unchanged':
      return 'password_unchanged';
    case 'verification_required':
      return 'verification_required';
    case 'verification_not_required':
      return 'verification_not_required';
    case 'invalid_verification_code':
      return 'invalid_verification_code';
    case 'verification_expired':
      return 'verification_expired';
    case 'verification_send_failed':
      return 'verification_send_failed';
    case 'invalid_email':
      return 'invalid_email';
    case 'email_unavailable':
      return 'email_unavailable';
    case 'email_managed_by_provider':
      return 'email_managed_by_provider';
    case 'session_not_found':
      return 'session_not_found';
    case 'invalid_quota':
      return 'invalid_quota';
    case 'invalid_pack':
    case 'pack_not_found':
    case 'plan_not_found':
    case 'invalid_offer':
      return 'invalid_pack';
    case 'subscription_exists':
      return 'subscription_exists';
    case 'team_not_found':
      return 'team_not_found';
    case 'team_forbidden':
      return 'team_forbidden';
    case 'team_inactive':
      return 'team_inactive';
    case 'team_full':
      return 'team_full';
    case 'already_in_team':
      return 'already_in_team';
    case 'user_owns_team':
      return 'user_owns_team';
    case 'member_has_subscription':
      return 'member_has_subscription';
    case 'member_not_found':
      return 'member_not_found';
    case 'cannot_add_self':
      return 'cannot_add_self';
    case 'team_member_not_found':
      return 'team_member_not_found';
    case 'invalid_team_name':
      return 'invalid_team_name';
    case 'invalid_status':
      return 'invalid_status';
    case 'member_quota_managed':
      return 'member_quota_managed';
    case 'team_member_cannot_purchase':
      return 'team_member_cannot_purchase';
    case 'model_not_found':
      return 'model_not_found';
    case 'api_key_not_found':
      return 'api_key_not_found';
    case 'invalid_filter':
    case 'invalid_cursor':
    case 'invalid_group_by':
      return 'invalid_filter';
    case 'rate_limited':
      return 'rate_limited';
    default:
      break;
  }
  if (error.status === 403) return 'forbidden';
  return error.status >= 500 ? 'server' : 'unknown';
}
