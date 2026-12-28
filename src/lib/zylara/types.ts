/**
 * Contrato JSON do console ZylaraAI (zylara-api). Espelha docs/API.md do
 * serviço: dinheiro sempre em micro-USD inteiro, datas em ISO/RFC3339.
 */

export type ZylaraAccountProfile = {
  id: string;
  email: string;
  name: string;
  emailVerified: boolean;
  createdAt: string;
  hasPassword: boolean;
  authMethods: string[];
  pendingEmail?: string | null;
};

export type ZylaraAccountSession = {
  id: string;
  current: boolean;
  userAgent?: string | null;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
};

export type ZylaraAccountSessions = {
  items: ZylaraAccountSession[];
};

export type ZylaraVerificationPurpose = 'delete_account' | 'set_password';

export type ZylaraVerificationCodeResponse = {
  sent: boolean;
  expiresInSeconds: number;
};

export type ZylaraEmailChangeResponse = {
  sent: boolean;
  email: string;
  expiresInSeconds: number;
};

export type ZylaraPasswordChangeInput = {
  currentPassword?: string;
  newPassword: string;
  code?: string;
};

export type ZylaraDeleteAccountInput = {
  password?: string;
  code?: string;
};

export type ZylaraRevokeSessionResponse = {
  revoked: boolean;
  current?: boolean;
};

export type ZylaraRevokeOthersResponse = {
  revoked: number;
};

export type ZylaraCredits = {
  balanceMicros: number;
  heldMicros: number;
  availableMicros: number;
  currency: string;
  lowBalance: boolean;
  lowBalanceThresholdMicros: number;
};

export type ZylaraQuota = {
  monthlyLimitMicros: number | null;
  monthlySpentMicros: number;
  monthlyHeldMicros: number;
  monthlyRemainingMicros: number | null;
  periodStart: string;
  periodEnd: string;
};

export type ZylaraOverview = {
  account: ZylaraAccountProfile;
  credits: ZylaraCredits;
  quota: ZylaraQuota;
  apiKeyConfigured: boolean;
  billingConfigured: boolean;
};

export type ZylaraQuotaInput = {
  monthlyLimitMicros: number | null;
  lowBalanceThresholdMicros: number | null;
};

export type ZylaraLedgerItem = {
  id: number;
  kind: string;
  amountMicros: number;
  balanceAfterMicros: number;
  referenceType?: string | null;
  referenceId?: string | null;
  metadata?: Record<string, unknown>;
  createdAt: string;
};

export type ZylaraLedgerPage = {
  items: ZylaraLedgerItem[];
  nextCursor?: string | null;
};

export type ZylaraApiKey = {
  id: string;
  name: string;
  keyPrefix: string;
  lastFour: string;
  scopes: string[];
  createdAt: string;
  lastUsedAt?: string | null;
  expiresAt?: string | null;
  revokedAt?: string | null;
};

export type ZylaraCreatedKey = {
  key: ZylaraApiKey;
  secret: string;
};

export type ZylaraCreditPack = {
  id: string;
  name: string;
  description?: string;
  amountCents: number;
  creditsMicroUsd: number;
};

export type ZylaraPacksResponse = {
  currency: string;
  packs: ZylaraCreditPack[];
};

export type ZylaraCheckoutResponse = {
  purchaseId: string;
  sessionId: string;
  url: string;
  packId: string;
  amountCents: number;
  creditsMicroUsd: number;
  currency: string;
};

export type ZylaraPortalResponse = {
  url: string;
};

export type ZylaraUsageGroupBy = 'hour' | 'day' | 'model' | 'provider' | 'apiKey';

export type ZylaraUsageParams = {
  from?: string;
  to?: string;
  model?: string;
  provider?: string;
  status?: string;
  apiKeyId?: string;
  limit?: number;
  cursor?: string;
  groupBy?: ZylaraUsageGroupBy;
};

export type ZylaraUsageItem = {
  id: string;
  requestId: string;
  modelId: string;
  upstreamProvider: string;
  protocol: string;
  apiKeyId?: string | null;
  apiKeyName?: string | null;
  apiKeyPrefix?: string | null;
  apiKeyLastFour?: string | null;
  status: string;
  inputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  outputTokens: number;
  costMicros: number;
  usageEstimated: boolean;
  latencyMs?: number | null;
  ttftMs?: number | null;
  errorCode?: string | null;
  createdAt: string;
};

export type ZylaraUsageFacetCount = {
  id: string;
  requests: number;
};

export type ZylaraUsageProviderFacet = ZylaraUsageFacetCount & {
  enabled: boolean;
};

export type ZylaraUsageApiKeyFacet = {
  id: string;
  name: string;
  keyPrefix: string;
  lastFour: string;
  revoked: boolean;
};

export type ZylaraUsageFacets = {
  models: ZylaraUsageFacetCount[];
  providers: ZylaraUsageProviderFacet[];
  apiKeys: ZylaraUsageApiKeyFacet[];
};

export type ZylaraUsageTotals = {
  requests: number;
  failedRequests: number;
  inputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  outputTokens: number;
  costMicros: number;
};

export type ZylaraUsageGroup = ZylaraUsageTotals & {
  key: string;
};

export type ZylaraUsagePage = {
  items: ZylaraUsageItem[];
  nextCursor?: string | null;
};

export type ZylaraUsageSummary = {
  totals: ZylaraUsageTotals;
  groups: ZylaraUsageGroup[];
  groupBy?: string | null;
  from?: string | null;
  to?: string | null;
};
