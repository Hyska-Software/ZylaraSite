/**
 * Contrato JSON do console ZylaraAI (zylara-api). Espelha docs/API.md do
 * serviço: cota em micro-créditos inteiros, preços em centavos de USD e datas
 * em ISO/RFC3339.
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
  balanceMicroCredits: number;
  heldMicroCredits: number;
  availableMicroCredits: number;
  lowBalance: boolean;
  lowBalanceThresholdMicroCredits: number;
  /** Valor de custo do provedor por crédito, em micro-USD (930 = US$ 0,93/1.000). */
  creditValueMicroUsd: number;
};

export type ZylaraQuota = {
  monthlyLimitMicroCredits: number | null;
  monthlySpentMicroCredits: number;
  monthlyHeldMicroCredits: number;
  monthlyRemainingMicroCredits: number | null;
  periodStart: string;
  periodEnd: string;
};

export type ZylaraSubscription = {
  planId: string;
  status: string;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
};

export type ZylaraTeamRole = 'owner' | 'member';

export type ZylaraTeamInfo = {
  id: string;
  name: string;
  role: ZylaraTeamRole;
  planId: string;
  maxMembers: number;
  seatsUsed: number;
  active: boolean;
  subscriptionStatus: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  memberStatus?: 'active' | 'suspended' | null;
  monthlyLimitMicroCredits?: number | null;
  monthlySpentMicroCredits?: number | null;
  monthlyHeldMicroCredits?: number | null;
  monthlyRemainingMicroCredits?: number | null;
};

export type ZylaraTeamMember = {
  userId: string;
  name: string;
  email: string;
  status: 'active' | 'suspended';
  monthlyLimitMicroCredits: number | null;
  monthlySpentMicroCredits: number;
  monthlyHeldMicroCredits: number;
  monthlyRemainingMicroCredits: number | null;
  joinedAt: string;
};

export type ZylaraTeamOverview = {
  team: ZylaraTeamInfo | null;
  members: ZylaraTeamMember[];
  allowedModels: string[] | null;
};

export type ZylaraTeamModel = {
  id: string;
  name: string;
  upstream: string;
  enabled: boolean;
};

export type ZylaraTeamModels = {
  items: ZylaraTeamModel[];
};

export type ZylaraTeamMemberUpdateInput = {
  monthlyLimitMicroCredits?: number | null;
  status?: 'active' | 'suspended';
};

export type ZylaraOverview = {
  account: ZylaraAccountProfile;
  credits: ZylaraCredits;
  quota: ZylaraQuota;
  team?: ZylaraTeamInfo | null;
  subscription?: ZylaraSubscription | null;
  apiKeyConfigured: boolean;
  billingConfigured: boolean;
};

export type ZylaraQuotaInput = {
  monthlyLimitMicroCredits: number | null;
  lowBalanceThresholdMicroCredits: number | null;
};

export type ZylaraLedgerItem = {
  id: number;
  kind: string;
  amountMicroCredits: number;
  balanceAfterMicroCredits: number;
  referenceType?: string | null;
  referenceId?: string | null;
  metadata?: Record<string, unknown>;
  createdAt: string;
};

export type ZylaraLedgerPage = {
  items: ZylaraLedgerItem[];
  nextCursor?: string | null;
};

export type ZylaraApiKeyStatus = 'active' | 'expired' | 'disabled';

export type ZylaraApiKey = {
  id: string;
  name: string;
  keyPrefix: string;
  lastFour: string;
  scopes: string[];
  status: ZylaraApiKeyStatus;
  createdAt: string;
  lastUsedAt?: string | null;
  expiresAt?: string | null;
  revokedAt?: string | null;
};

export type ZylaraCreatedKey = {
  key: ZylaraApiKey;
  secret: string;
};

export type ZylaraCreateApiKeyInput = {
  name: string;
  expiresAt: string | null;
};

export type ZylaraUpdateApiKeyInput = {
  name?: string;
  expiresAt?: string | null;
};

export type ZylaraCreditPack = {
  id: string;
  name: string;
  description?: string;
  amountCents: number;
  credits: number;
};

export type ZylaraCreditPlan = {
  id: string;
  name: string;
  description?: string;
  amountCents: number;
  credits: number;
  interval: string;
  /** Total seats for business plans (owner included); absent on individual plans. */
  maxMembers?: number | null;
};

export type ZylaraBillingCatalog = {
  currency: string;
  creditValueMicroUsd: number;
  packs: ZylaraCreditPack[];
  plans: ZylaraCreditPlan[];
};

export type ZylaraCheckoutInput = {
  packId?: string;
  planId?: string;
};

export type ZylaraCheckoutResponse = {
  mode: 'payment' | 'subscription' | string;
  purchaseId?: string | null;
  sessionId: string;
  url: string;
  packId?: string | null;
  planId?: string | null;
  amountCents: number;
  credits: number;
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
  costMicroCredits: number;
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
  costMicroCredits: number;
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
