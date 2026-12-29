/**
 * Contrato JSON do console administrativo privado (`/v1/admin/*`).
 * Cota em micro-créditos inteiros; custo de provedor em micro-USD; datas em ISO/RFC3339.
 */

export type AdminRole = 'owner' | 'operator' | 'read_only';

export type AdminView = {
  id: string;
  label: string;
  role: AdminRole;
  createdAt: string;
  lastLoginAt?: string | null;
};

export type AdminOperator = {
  id: string;
  label: string;
  role: AdminRole;
  status: 'active' | 'revoked';
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string | null;
  lockedUntil?: string | null;
  activeSessions: number;
  current: boolean;
};

export type AdminOperatorsResponse = {
  items: AdminOperator[];
};

export type AdminOperatorCredentials = {
  accessKey: string;
  totpSecret: string;
  otpauthUri: string;
};

export type AdminOperatorCreateResponse = {
  operator: AdminOperator;
  credentials: AdminOperatorCredentials;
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
    totalBalanceMicroCredits: number;
    totalHeldMicroCredits: number;
    totalAvailableMicroCredits: number;
    spent30dMicroCredits: number;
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
  balanceMicroCredits: number;
  availableMicroCredits: number;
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
    balanceMicroCredits: number;
    heldMicroCredits: number;
    availableMicroCredits: number;
    lowBalance: boolean;
    lowBalanceThresholdMicroCredits: number;
    creditValueMicroUsd: number;
  };
  quota: {
    monthlyLimitMicroCredits: number | null;
    monthlySpentMicroCredits: number;
    monthlyHeldMicroCredits: number;
    monthlyRemainingMicroCredits: number | null;
    periodStart: string;
    periodEnd: string;
  };
  usage30d: {
    requests: number;
    failedRequests: number;
    inputTokens: number;
    outputTokens: number;
    costMicroCredits: number;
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
  usageLimitMicroCredits: number | null;
  usageLimitPeriod: AdminApiKeyPeriod;
  usageSpentMicroCredits: number;
  usageRequests: number;
  usageRemainingMicroCredits: number | null;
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
    currentPeriodMicroCredits: number;
    currentPeriodRequests: number;
    limitResetAt?: string | null;
    last30d: {
      spentMicroCredits: number;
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
  usageLimitMicroCredits?: number | null;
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
  amountMicroCredits: number;
  balanceAfterMicroCredits: number;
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
  balanceAfterMicroCredits: number;
  amountMicroCredits: number;
  wallet: {
    balanceMicroCredits: number;
    heldMicroCredits: number;
    availableMicroCredits: number;
  };
};

export type AdminQuotaPatch = {
  monthlyLimitMicroCredits: number | null;
  lowBalanceThresholdMicroCredits: number | null;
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

export type AdminProviderKey = {
  id: string;
  upstream: string;
  label: string;
  source: 'admin' | 'env';
  keyPrefix: string;
  lastFour: string;
  status: 'active' | 'disabled';
  createdAt: string;
  createdByLabel?: string | null;
  lastUsedAt?: string | null;
  lastSuccessAt?: string | null;
  lastErrorAt?: string | null;
  lastErrorCode?: string | null;
  consecutiveFailures: number;
  cooldownUntil?: string | null;
  coolingDown: boolean;
};

export type AdminProviderPool = {
  id: string;
  protocol: string;
  configuredEnabled: boolean;
  adminEnabled: boolean;
  effectiveEnabled: boolean;
  envKeyVar: string;
  keys: AdminProviderKey[];
  counts: {
    active: number;
    ready: number;
    coolingDown: number;
    disabled: number;
  };
};

export type AdminProvidersResponse = {
  generatedAt: string;
  limits: {
    inferenceConcurrency: number;
    inferenceRpmPerKey: number;
    dbPoolMaxConnections: number;
    maxKeysPerUpstream: number;
  };
  providers: AdminProviderPool[];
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

export type AdminMonitoringRange = '24h' | '7d';

export type AdminMonitoringSeverity = 'critical' | 'warning';

export type AdminMonitoringAlertStatus = 'open' | 'acknowledged' | 'resolved';

export type AdminMonitoringAlert = {
  ruleKey: string;
  severity: AdminMonitoringSeverity;
  status: AdminMonitoringAlertStatus;
  metadata: Record<string, unknown>;
  firstDetectedAt: string;
  lastDetectedAt: string;
  lastNotifiedAt?: string | null;
  acknowledgedAt?: string | null;
  acknowledgedByLabel?: string | null;
  resolvedAt?: string | null;
};

export type AdminMonitoringSyncJob = {
  status: string;
  lastRunStatus?: string | null;
  lastFinishedAt?: string | null;
  lastSuccessAt?: string | null;
  nextRunAt?: string | null;
};

export type AdminMonitoringHealth = {
  status: string;
  service?: string;
  version?: string;
  environment?: string;
  timestamp?: string;
  startedAt?: string;
  uptimeSeconds?: number;
  db?: string;
  checks?: {
    database?: {
      status: string;
      latencyMs: number;
      pool: { size: number; idle: number; max: number };
    };
    migrations?: { status: string };
    catalog?: { status: string; modelsEnabled: number; modelsPriced: number };
    sync?: {
      status: string;
      catalog?: AdminMonitoringSyncJob;
      prices?: AdminMonitoringSyncJob;
    };
    cleanup?: { status: string; lastRunAt?: string | null };
    inference?: { status: string; availableSlots: number; concurrencyLimit: number };
  };
};

export type AdminMonitoringJobs = {
  sync: { catalog: AdminMonitoringSyncJob; prices: AdminMonitoringSyncJob };
  stripe: {
    pending: number;
    processing: number;
    stuck: number;
    failed24h: number;
    oldestPendingSecs: number;
  };
  holds: {
    active: number;
    activeMicroCredits: number;
    expiringSoon: number;
    stale: number;
    staleMicroCredits: number;
  };
  cleanup: { status: string; lastRunAt?: string | null };
};

export type AdminMonitoringTraffic = {
  summary: {
    requests: number;
    errors: number;
    errorRate: number;
    clientErrors: number;
    serverErrors: number;
    latencyP50Ms: number | null;
    latencyP95Ms: number | null;
    latencyP99Ms: number | null;
    ttftP95Ms: number | null;
    costMicros: number;
    inputTokens: number;
    outputTokens: number;
    billedRequests: number;
    failedRequests: number;
  };
  series: Array<{
    bucketStart: string;
    requests: number;
    errors: number;
    serverErrors: number;
    costMicros: number;
  }>;
  errorCodes: Array<{ code: string; count: number }>;
  models: Array<{
    modelId: string;
    provider: string;
    requests: number;
    errors: number;
    costMicros: number;
  }>;
  providers: Array<{
    provider: string;
    requests: number;
    errors: number;
    costMicros: number;
  }>;
};

export type AdminMonitoringCredits = {
  totalBalanceMicroCredits: number;
  totalHeldMicroCredits: number;
  totalAvailableMicroCredits: number;
  spent: {
    last1hMicroCredits: number;
    last24hMicroCredits: number;
    last7dMicroCredits: number;
    last30dMicroCredits: number;
    rangeMicroCredits: number;
  };
  averageDailyBurnMicroCredits: number;
  runwayDays: number | null;
  purchases: { paidCount: number; amountCents: number; creditsMicroCredits: number };
  series: Array<{
    bucketStart: string;
    spentMicroCredits: number;
    purchasedMicroCredits: number;
    purchasedCents: number;
  }>;
  reconciliation: { checkedWallets: number; mismatches: number };
};

export type AdminMonitoringEvaluation = {
  lastStartedAt: string;
  lastFinishedAt?: string | null;
  status: string;
  alertsOpen: number;
  notificationsSent: number;
};

export type AdminMonitoringAlerts = {
  evaluation: AdminMonitoringEvaluation | null;
  notifications: {
    emailRecipients: number;
    webhookConfigured: boolean;
    cooldownSecs: number;
    evalIntervalSecs: number;
  };
  counts: { critical: number; warning: number; open: number; acknowledged: number };
  items: AdminMonitoringAlert[];
  recentResolved: AdminMonitoringAlert[];
};

export type AdminMonitoringSnapshot = {
  generatedAt: string;
  range: AdminMonitoringRange;
  rangeStart: string;
  bucket: 'hour' | 'day';
  health: AdminMonitoringHealth;
  jobs: AdminMonitoringJobs;
  traffic: AdminMonitoringTraffic;
  credits: AdminMonitoringCredits;
  alerts: AdminMonitoringAlerts;
};

export type AdminMonitoringEvaluateResponse = {
  ok: boolean;
  alertsOpen: number;
  notificationsSent: number;
};

export type AdminMonitoringAckResponse = {
  alert: AdminMonitoringAlert;
};

export type AdminPerformanceRange = '1h' | '24h' | '7d';

export type AdminPerformanceHostLatest = {
  collectedAt: string;
  ageSeconds: number;
  stale: boolean;
  cores: number;
  cpuPercent: number | null;
  load1: number | null;
  load5: number | null;
  load15: number | null;
  memoryTotalBytes: number;
  memoryUsedBytes: number;
  memoryUsedPercent: number | null;
  swapTotalBytes: number;
  swapUsedBytes: number;
  diskTotalBytes: number;
  diskUsedBytes: number;
  diskUsedPercent: number | null;
  diskReadBytesPerSec: number | null;
  diskWriteBytesPerSec: number | null;
  netRxBytesPerSec: number | null;
  netTxBytesPerSec: number | null;
  uptimeSeconds: number | null;
};

export type AdminPerformanceHostSeriesPoint = {
  bucketStart: string;
  cpuPercent: number | null;
  memoryUsedPercent: number | null;
  diskUsedPercent: number | null;
  load1: number | null;
  diskReadBytesPerSec: number | null;
  diskWriteBytesPerSec: number | null;
  netRxBytesPerSec: number | null;
  netTxBytesPerSec: number | null;
};

export type AdminPerformanceHost = {
  configured: boolean;
  latest: AdminPerformanceHostLatest | null;
  series: AdminPerformanceHostSeriesPoint[];
};

export type AdminPerformanceAppSummary = {
  requests: number;
  successful: number;
  failed: number;
  serverErrors: number;
  successRate: number;
  avgLatencyMs: number | null;
  p95LatencyMs: number | null;
  ttftP95Ms: number | null;
  usageRecords: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  totalTokens: number;
  cacheHitRate: number;
  outputTokensPerSecond: number | null;
  costMicros: number;
  costPer1kTokensMicros: number | null;
};

export type AdminPerformanceAppSeriesPoint = {
  bucketStart: string;
  requests: number;
  failed: number;
  serverErrors: number;
  avgLatencyMs: number | null;
  p95LatencyMs: number | null;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  costMicros: number;
  ttftP95Ms: number | null;
};

export type AdminPerformanceModel = {
  modelId: string;
  provider: string;
  requests: number;
  failed: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  costMicros: number;
  avgLatencyMs: number | null;
  p95LatencyMs: number | null;
  ttftP95Ms: number | null;
};

export type AdminPerformanceSnapshot = {
  generatedAt: string;
  range: AdminPerformanceRange;
  rangeStart: string;
  bucketSecs: number;
  bucketCount: number;
  host: AdminPerformanceHost;
  app: {
    summary: AdminPerformanceAppSummary;
    series: AdminPerformanceAppSeriesPoint[];
    models: AdminPerformanceModel[];
  };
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
