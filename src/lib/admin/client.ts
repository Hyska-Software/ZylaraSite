/**
 * Cliente browser do console administrativo privado.
 *
 * Usa o cookie host-only `__Host-zyl_admin` (ou `zyl_admin` em dev) via
 * `credentials: 'include'`. Nenhuma chave é guardada em storage: a chave de
 * acesso e o código TOTP ficam só no estado do formulário. Toda mutação envia
 * o token CSRF derivado da sessão no header `x-zylara-admin-csrf`.
 */

import type {
  AdminApiKeyDetail,
  AdminApiKeyUpdate,
  AdminApiKeysPage,
  AdminApiKeysQueryParams,
  AdminAuditPage,
  AdminAuditQueryParams,
  AdminCreditAdjustResponse,
  AdminLedgerPage,
  AdminModelsResponse,
  AdminMonitoringAckResponse,
  AdminMonitoringEvaluateResponse,
  AdminMonitoringRange,
  AdminMonitoringSnapshot,
  AdminOperator,
  AdminOperatorCreateResponse,
  AdminOperatorsResponse,
  AdminOverview,
  AdminPerformanceRange,
  AdminPerformanceSnapshot,
  AdminProviderKey,
  AdminProvidersResponse,
  AdminQuotaPatch,
  AdminRole,
  AdminSessionItem,
  AdminSessionPayload,
  AdminUserDetail,
  AdminUsersPage,
  AdminUsersQueryParams,
} from '@/lib/admin/types';

export class AdminApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'AdminApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

type QueryValue = string | number | boolean | undefined | null;

type AdminRequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, QueryValue>;
  csrfToken?: string;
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

function parseError(status: number, raw: string, payload: unknown): AdminApiError {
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
    return new AdminApiError(status, code, message, error.details);
  }
  const message = raw.trim().slice(0, 300) || `HTTP ${status}`;
  return new AdminApiError(status, `http_${status}`, message);
}

export async function adminFetch<T>(
  apiUrl: string,
  path: string,
  options: AdminRequestOptions = {},
): Promise<T> {
  const method = options.method ?? 'GET';
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (method !== 'GET' && options.csrfToken !== undefined) {
    headers['x-zylara-admin-csrf'] = options.csrfToken;
  }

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
    throw new AdminApiError(0, 'network', 'network');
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

export const adminApi = {
  login: (apiUrl: string, accessKey: string, totpCode: string) =>
    adminFetch<AdminSessionPayload>(apiUrl, '/v1/admin/auth/login', {
      method: 'POST',
      body: { accessKey, totpCode },
    }),

  session: (apiUrl: string) => adminFetch<AdminSessionPayload>(apiUrl, '/v1/admin/auth/session'),

  reauth: (apiUrl: string, csrfToken: string, accessKey: string, totpCode: string) =>
    adminFetch<AdminSessionPayload>(apiUrl, '/v1/admin/auth/reauth', {
      method: 'POST',
      csrfToken,
      body: { accessKey, totpCode },
    }),

  logout: (apiUrl: string, csrfToken: string) =>
    adminFetch<{ ok: boolean }>(apiUrl, '/v1/admin/auth/logout', {
      method: 'POST',
      csrfToken,
      body: {},
    }),

  sessions: (apiUrl: string) =>
    adminFetch<{ items: AdminSessionItem[] }>(apiUrl, '/v1/admin/auth/sessions'),

  revokeSession: (apiUrl: string, csrfToken: string, sessionId: string) =>
    adminFetch<{ revoked: boolean; current: boolean }>(
      apiUrl,
      `/v1/admin/auth/sessions/${encodeURIComponent(sessionId)}`,
      { method: 'DELETE', csrfToken },
    ),

  overview: (apiUrl: string) => adminFetch<AdminOverview>(apiUrl, '/v1/admin/overview'),

  monitoring: (apiUrl: string, range: AdminMonitoringRange) =>
    adminFetch<AdminMonitoringSnapshot>(apiUrl, '/v1/admin/monitoring', {
      query: { range },
    }),

  performance: (apiUrl: string, range: AdminPerformanceRange) =>
    adminFetch<AdminPerformanceSnapshot>(apiUrl, '/v1/admin/performance', {
      query: { range },
    }),

  evaluateMonitoring: (apiUrl: string, csrfToken: string) =>
    adminFetch<AdminMonitoringEvaluateResponse>(apiUrl, '/v1/admin/monitoring/evaluate', {
      method: 'POST',
      csrfToken,
      body: {},
    }),

  acknowledgeMonitoringAlert: (apiUrl: string, csrfToken: string, ruleKey: string) =>
    adminFetch<AdminMonitoringAckResponse>(
      apiUrl,
      `/v1/admin/monitoring/alerts/${encodeURIComponent(ruleKey)}/acknowledge`,
      { method: 'POST', csrfToken, body: {} },
    ),

  users: (apiUrl: string, params: AdminUsersQueryParams = {}) =>
    adminFetch<AdminUsersPage>(apiUrl, '/v1/admin/users', {
      query: {
        query: params.query,
        status: params.status,
        verified: params.verified,
        page: params.page,
        perPage: params.perPage,
      },
    }),

  user: (apiUrl: string, userId: string) =>
    adminFetch<AdminUserDetail>(apiUrl, `/v1/admin/users/${encodeURIComponent(userId)}`),

  apiKeys: (apiUrl: string, params: AdminApiKeysQueryParams = {}) =>
    adminFetch<AdminApiKeysPage>(apiUrl, '/v1/admin/api-keys', {
      query: {
        query: params.query,
        status: params.status,
        userId: params.userId,
        page: params.page,
        perPage: params.perPage,
      },
    }),

  apiKey: (apiUrl: string, keyId: string) =>
    adminFetch<AdminApiKeyDetail>(
      apiUrl,
      `/v1/admin/api-keys/${encodeURIComponent(keyId)}`,
    ),

  updateApiKey: (
    apiUrl: string,
    csrfToken: string,
    keyId: string,
    input: AdminApiKeyUpdate,
  ) =>
    adminFetch<AdminApiKeyDetail>(
      apiUrl,
      `/v1/admin/api-keys/${encodeURIComponent(keyId)}`,
      { method: 'PATCH', csrfToken, body: input },
    ),

  revokeApiKey: (apiUrl: string, csrfToken: string, keyId: string, reason: string) =>
    adminFetch<{ revoked: boolean; id: string }>(
      apiUrl,
      `/v1/admin/api-keys/${encodeURIComponent(keyId)}/revoke`,
      { method: 'POST', csrfToken, body: { reason } },
    ),

  ledger: (apiUrl: string, userId: string, beforeId?: number | null, limit = 20) =>
    adminFetch<AdminLedgerPage>(apiUrl, `/v1/admin/users/${encodeURIComponent(userId)}/ledger`, {
      query: { beforeId: beforeId ?? undefined, limit },
    }),

  adjustCredits: (
    apiUrl: string,
    csrfToken: string,
    userId: string,
    input: { amountMicroCredits: number; reason: string; idempotencyKey: string },
  ) =>
    adminFetch<AdminCreditAdjustResponse>(
      apiUrl,
      `/v1/admin/users/${encodeURIComponent(userId)}/credits/adjust`,
      { method: 'POST', csrfToken, body: input },
    ),

  updateQuota: (apiUrl: string, csrfToken: string, userId: string, patch: AdminQuotaPatch) =>
    adminFetch<{ quota: AdminUserDetail['quota']; lowBalanceThresholdMicroCredits: number }>(
      apiUrl,
      `/v1/admin/users/${encodeURIComponent(userId)}/quota`,
      { method: 'PATCH', csrfToken, body: patch },
    ),

  updateUserStatus: (
    apiUrl: string,
    csrfToken: string,
    userId: string,
    status: 'active' | 'suspended',
    reason: string,
  ) =>
    adminFetch<{ user: { id: string; status: string }; changed: boolean }>(
      apiUrl,
      `/v1/admin/users/${encodeURIComponent(userId)}/status`,
      { method: 'PATCH', csrfToken, body: { status, reason } },
    ),

  revokeUserSessions: (apiUrl: string, csrfToken: string, userId: string) =>
    adminFetch<{ revokedBrowserSessions: number; revokedAccessTokens: number; revokedRefreshTokens: number }>(
      apiUrl,
      `/v1/admin/users/${encodeURIComponent(userId)}/revoke-sessions`,
      { method: 'POST', csrfToken, body: {} },
    ),

  revokeUserApiKeys: (apiUrl: string, csrfToken: string, userId: string) =>
    adminFetch<{ revoked: number }>(
      apiUrl,
      `/v1/admin/users/${encodeURIComponent(userId)}/revoke-api-keys`,
      { method: 'POST', csrfToken, body: {} },
    ),

  deleteUser: (
    apiUrl: string,
    csrfToken: string,
    userId: string,
    input: { reason: string; confirmEmail: string },
  ) =>
    adminFetch<{ deleted: boolean }>(apiUrl, `/v1/admin/users/${encodeURIComponent(userId)}`, {
      method: 'DELETE',
      csrfToken,
      body: input,
    }),

  models: (apiUrl: string) => adminFetch<AdminModelsResponse>(apiUrl, '/v1/admin/models'),

  updateModelAvailability: (
    apiUrl: string,
    csrfToken: string,
    input: { publicId: string; enabled: boolean; reason?: string },
  ) =>
    adminFetch<{ updated: boolean; publicId: string; adminEnabled: boolean }>(
      apiUrl,
      '/v1/admin/models/availability',
      { method: 'PATCH', csrfToken, body: input },
    ),

  updateProviderAvailability: (
    apiUrl: string,
    csrfToken: string,
    input: { upstream: string; enabled: boolean; reason?: string },
  ) =>
    adminFetch<{ updated: boolean; upstream: string; adminEnabled: boolean; effectiveEnabled: boolean }>(
      apiUrl,
      '/v1/admin/providers/availability',
      { method: 'PATCH', csrfToken, body: input },
    ),

  providers: (apiUrl: string) =>
    adminFetch<AdminProvidersResponse>(apiUrl, '/v1/admin/providers'),

  operators: (apiUrl: string) =>
    adminFetch<AdminOperatorsResponse>(apiUrl, '/v1/admin/operators'),

  createOperator: (
    apiUrl: string,
    csrfToken: string,
    input: { label: string; role: AdminRole },
  ) =>
    adminFetch<AdminOperatorCreateResponse>(apiUrl, '/v1/admin/operators', {
      method: 'POST',
      csrfToken,
      body: input,
    }),

  updateOperator: (
    apiUrl: string,
    csrfToken: string,
    operatorId: string,
    input: { label?: string; role?: AdminRole },
  ) =>
    adminFetch<{ operator: AdminOperator; sessionsRevoked: number }>(
      apiUrl,
      `/v1/admin/operators/${encodeURIComponent(operatorId)}`,
      { method: 'PATCH', csrfToken, body: input },
    ),

  revokeOperator: (
    apiUrl: string,
    csrfToken: string,
    operatorId: string,
    reason?: string,
  ) =>
    adminFetch<{ revoked: boolean; sessionsRevoked: number }>(
      apiUrl,
      `/v1/admin/operators/${encodeURIComponent(operatorId)}/revoke`,
      { method: 'POST', csrfToken, body: reason ? { reason } : {} },
    ),

  revokeOperatorSessions: (apiUrl: string, csrfToken: string, operatorId: string) =>
    adminFetch<{ revoked: number }>(
      apiUrl,
      `/v1/admin/operators/${encodeURIComponent(operatorId)}/revoke-sessions`,
      { method: 'POST', csrfToken, body: {} },
    ),

  createProviderKey: (
    apiUrl: string,
    csrfToken: string,
    upstream: string,
    input: { label: string; secret: string },
  ) =>
    adminFetch<{ key: AdminProviderKey }>(
      apiUrl,
      `/v1/admin/providers/${encodeURIComponent(upstream)}/keys`,
      { method: 'POST', csrfToken, body: input },
    ),

  updateProviderKey: (
    apiUrl: string,
    csrfToken: string,
    upstream: string,
    keyId: string,
    input: { label?: string; enabled?: boolean },
  ) =>
    adminFetch<{ key: AdminProviderKey }>(
      apiUrl,
      `/v1/admin/providers/${encodeURIComponent(upstream)}/keys/${encodeURIComponent(keyId)}`,
      { method: 'PATCH', csrfToken, body: input },
    ),

  revokeProviderKey: (
    apiUrl: string,
    csrfToken: string,
    upstream: string,
    keyId: string,
  ) =>
    adminFetch<{ revoked: boolean; alreadyRevoked?: boolean; keyId: string }>(
      apiUrl,
      `/v1/admin/providers/${encodeURIComponent(upstream)}/keys/${encodeURIComponent(keyId)}`,
      { method: 'DELETE', csrfToken },
    ),

  audit: (apiUrl: string, params: AdminAuditQueryParams = {}) =>
    adminFetch<AdminAuditPage>(apiUrl, '/v1/admin/audit', {
      query: {
        page: params.page,
        perPage: params.perPage,
        action: params.action,
        adminId: params.adminId,
      },
    }),
};

/** Chave de idempotência aleatória para ajustes de crédito (nunca reutilizada entre formulários). */
export function newAdminIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function isAdminUnauthorized(error: unknown): boolean {
  return (
    error instanceof AdminApiError &&
    (error.status === 401 ||
      error.code === 'admin_session_invalid' ||
      error.code === 'unauthorized')
  );
}

/** Código estável da API → chave em `AdminConsole.errors.*`. */
export function adminErrorKey(error: unknown): string {
  if (!(error instanceof AdminApiError)) return 'errors.unknown';
  if (error.code === 'network') return 'errors.network';
  if (error.code === 'reauth_cancelled') return 'errors.reauth_cancelled';
  if (error.code === 'admin_reauth_required') return 'errors.reauth_required';
  if (error.code === 'invalid_admin_credentials') return 'errors.invalid_credentials';
  if (error.code === 'admin_role_forbidden') return 'errors.role_forbidden';
  if (error.status === 401 || error.code === 'admin_session_invalid') return 'errors.unauthorized';
  if (
    error.status === 403 ||
    error.code === 'invalid_admin_csrf' ||
    error.code === 'admin_origin_forbidden'
  ) {
    return 'errors.forbidden';
  }
  switch (error.code) {
    case 'rate_limited':
      return 'errors.rate_limited';
    case 'invalid_reason':
      return 'errors.invalid_reason';
    case 'invalid_confirmation':
      return 'errors.invalid_confirmation';
    case 'invalid_adjustment':
      return 'errors.invalid_adjustment';
    case 'invalid_idempotency_key':
      return 'errors.invalid_adjustment';
    case 'invalid_filter':
      return 'errors.invalid_filter';
    case 'invalid_quota':
      return 'errors.invalid_quota';
    case 'user_not_found':
      return 'errors.user_not_found';
    case 'user_deleted':
      return 'errors.user_deleted';
    case 'api_key_not_found':
      return 'errors.api_key_not_found';
    case 'api_key_revoked':
      return 'errors.api_key_revoked';
    case 'alert_not_found':
      return 'errors.alert_not_found';
    case 'invalid_name':
      return 'errors.invalid_name';
    case 'invalid_expiry':
      return 'errors.invalid_expiry';
    case 'invalid_usage_limit':
      return 'errors.invalid_usage_limit';
    case 'invalid_update':
      return 'errors.invalid_update';
    case 'insufficient_available_credits':
      return 'errors.insufficient_available_credits';
    case 'idempotency_conflict':
      return 'errors.idempotency_conflict';
    case 'model_not_found':
      return 'errors.model_not_found';
    case 'provider_not_configured':
      return 'errors.provider_not_configured';
    case 'provider_disabled_in_config':
      return 'errors.provider_disabled_in_config';
    case 'provider_key_not_found':
      return 'errors.provider_key_not_found';
    case 'provider_key_duplicate':
      return 'errors.provider_key_duplicate';
    case 'provider_key_limit_reached':
      return 'errors.provider_key_limit_reached';
    case 'invalid_provider_key':
      return 'errors.invalid_provider_key';
    case 'operator_not_found':
      return 'errors.operator_not_found';
    case 'operator_revoked':
      return 'errors.operator_revoked';
    case 'last_owner_required':
      return 'errors.last_owner_required';
    case 'cannot_modify_self':
      return 'errors.cannot_modify_self';
    case 'invalid_role':
      return 'errors.invalid_role';
    case 'invalid_operator_label':
      return 'errors.invalid_operator_label';
    case 'session_not_found':
      return 'errors.session_not_found';
    default:
      break;
  }
  return error.status >= 500 ? 'errors.server' : 'errors.unknown';
}
