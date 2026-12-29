/**
 * Contrato JSON do console administrativo privado (`/v1/admin/*`).
 * Dinheiro em micro-USD inteiro; datas em ISO/RFC3339.
 */

export type AdminView = {
  id: string;
  label: string;
  createdAt: string;
  lastLoginAt?: string | null;
};

export type AdminSessionPayload = {
  admin: AdminView;
  csrfToken: string;
  sessionId: string;
  createdAt: string;
  lastSeenAt: string;
  idleExpiresAt: string;
  absoluteExpiresAt: string;
  reauthAt: string;
  reauthValidUntil: string;
  serverTime: string;
  sessionIdleSecs: number;
  sessionAbsoluteSecs: number;
  sessionReauthSecs: number;
};

export type AdminSessionItem = {
  id: string;
  current: boolean;
  userAgent?: string | null;
  createdAt: string;
  lastSeenAt: string;
  idleExpiresAt: string;
  absoluteExpiresAt: string;
  reauthAt: string;
};

export type AdminAuditSummary = {
  id: number;
  adminId?: string | null;
  adminLabel?: string | null;
  action: string;
  targetType?: string | null;
  targetId?: string | null;
  createdAt: string;
};

export type AdminAuditItem = AdminAuditSummary & {
  requestId?: string | null;
  metadata?: Record<string, unknown>;
};

export type AdminSignup = {
  id: string;
  emailMasked?: string | null;
  name: string;
  status: string;
  createdAt: string;
};

export type AdminOverview = {
  generatedAt: string;
  users: {
    total: number;
    active: number;
    suspended: number;
    deleted: number;
    verified: number;
    unverified: number;
    new7d: number;
    new30d: number;
  };
  credits: {
    totalBalanceMicros: number;
    totalHeldMicros: number;
    totalAvailableMicros: number;
    spent30dMicros: number;
  };
  apiKeys: { active: number };
  models: { total: number; effectiveEnabled: number };
  adminSessions: { active: number };
  recentSignups: AdminSignup[];
  recentAudit: AdminAuditSummary[];
};

export type AdminUserListItem = {
  id: string;
  emailMasked?: string | null;
  name: string;
  status: string;
  emailVerified: boolean;
  createdAt: string;
  balanceMicros: number;
  availableMicros: number;
  activeApiKeys: number;
};

export type AdminUsersPage = {
  items: AdminUserListItem[];
  page: number;
  perPage: number;
  total: number;
};

export type AdminUserDetail = {
  user: {
    id: string;
    email: string;
    name: string;
    status: string;
    emailVerified: boolean;
    createdAt: string;
    updatedAt: string;
    hasPassword: boolean;
    authMethods: string[];
    pendingEmail?: string | null;
    pendingEmailRequestedAt?: string | null;
  };
  credits: {
    balanceMicros: number;
    heldMicros: number;
    availableMicros: number;
    currency: string;
    lowBalance: boolean;
    lowBalanceThresholdMicros: number;
  };
  quota: {
    monthlyLimitMicros: number | null;
    monthlySpentMicros: number;
    monthlyHeldMicros: number;
    monthlyRemainingMicros: number | null;
    periodStart: string;
    periodEnd: string;
  };
  usage30d: {
    requests: number;
    failedRequests: number;
    inputTokens: number;
    outputTokens: number;
    costMicros: number;
  };
  counts: { activeSessions: number; apiKeys: number };
  apiKeys: AdminUserApiKey[];
  sessions: AdminUserSession[];
};

export type AdminApiKeyPeriod = 'daily' | 'monthly' | 'total';

export type AdminApiKeyStatus = 'active' | 'disabled' | 'expired' | 'revoked';

export type AdminApiKeyItem = {
  id: string;
  userId: string;
  userEmailMasked?: string | null;
  userStatus: string;
  name: string;
  keyPrefix: string;
  lastFour: string;
  scopes: string[];
  status: AdminApiKeyStatus;
  effectiveActive: boolean;
  adminDisabledAt?: string | null;
  adminDisabledReason?: string | null;
  usageLimitMicros: number | null;
  usageLimitPeriod: AdminApiKeyPeriod;
  usageSpentMicros: number;
  usageRequests: number;
  usageRemainingMicros: number | null;
  limitExceeded: boolean;
  createdAt: string;
  lastUsedAt?: string | null;
  expiresAt?: string | null;
  revokedAt?: string | null;
};

export type AdminUserApiKey = AdminApiKeyItem;

export type AdminApiKeysPage = {
  items: AdminApiKeyItem[];
  page: number;
  perPage: number;
  total: number;
  counts: { active: number; disabled: number; expired: number; revoked: number };
  generatedAt: string;
};

export type AdminApiKeyDetail = {
  key: AdminApiKeyItem;
  usage: {
    currentPeriodMicros: number;
    currentPeriodRequests: number;
    limitResetAt?: string | null;
    last30d: {
      spentMicros: number;
      requests: number;
      inputTokens: number;
      outputTokens: number;
    };
  };
};

export type AdminApiKeysQueryParams = {
  query?: string;
  status?: string;
  userId?: string;
  page?: number;
  perPage?: number;
};

export type AdminApiKeyUpdate = {
  name?: string;
  enabled?: boolean;
  expiresAt?: string | null;
  usageLimitMicros?: number | null;
  usageLimitPeriod?: AdminApiKeyPeriod;
  reason: string;
};

export type AdminUserSession = {
  id: string;
  userAgent?: string | null;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
};

export type AdminLedgerItem = {
  id: number;
  kind: string;
  amountMicros: number;
  balanceAfterMicros: number;
  referenceType?: string | null;
  referenceId?: string | null;
  metadata?: Record<string, unknown>;
  createdAt: string;
};

export type AdminLedgerPage = {
  items: AdminLedgerItem[];
  nextCursor?: string | null;
};

export type AdminCreditAdjustResponse = {
  applied: boolean;
  ledgerId: number;
  balanceAfterMicros: number;
  amountMicros: number;
  wallet: {
    balanceMicros: number;
    heldMicros: number;
    availableMicros: number;
  };
};

export type AdminQuotaPatch = {
  monthlyLimitMicros: number | null;
  lowBalanceThresholdMicros: number | null;
};

export type AdminProvider = {
  id: string;
  configuredEnabled: boolean;
  adminEnabled: boolean;
  effectiveEnabled: boolean;
  modelsTotal: number;
  modelsEnabled: number;
};

export type AdminModel = {
  publicId: string;
  name: string;
  upstream: string;
  protocols: string[];
  contextWindow: number;
  maxOutput: number;
  status: string;
  catalogEnabled: boolean;
  adminEnabled: boolean;
  priced: boolean;
  effectiveEnabled: boolean;
  cost?: Record<string, unknown> | null;
  syncedAt: string;
  priceFetchedAt?: string | null;
};

export type AdminSyncJob = {
  status?: string | null;
  lastFinishedAt?: string | null;
  lastSuccessAt?: string | null;
};

export type AdminModelsResponse = {
  providers: AdminProvider[];
  models: AdminModel[];
  sync: { catalog: AdminSyncJob; prices: AdminSyncJob };
  generatedAt: string;
};

export type AdminAuditPage = {
  items: AdminAuditItem[];
  page: number;
  perPage: number;
  total: number;
};

export type AdminUsersQueryParams = {
  query?: string;
  status?: string;
  verified?: boolean;
  page?: number;
  perPage?: number;
};

export type AdminAuditQueryParams = {
  page?: number;
  perPage?: number;
  action?: string;
  adminId?: string;
};
