import type { AgentIconId } from '@/lib/agentIcons';

/**
 * Catálogo de preços exibido no site.
 *
 * Espelha `ChatTauri/zylara-api/config/credit_packs.json` e o valor de uso do
 * crédito (`creditValueMicroUsd: 930` → 1.000 créditos = US$ 0,93 de uso do
 * modelo pelos preços de tabela da API). O site não chama a API para montar a
 * página: os números ficam aqui, explícitos e conferíveis.
 */

export const MICRO_CREDITS_PER_CREDIT = 1_000_000;
/** 1.000 créditos = US$ 0,93 de uso → 0,093 centavo de dólar por crédito. */
export const USD_CENTS_PER_CREDIT = 0.093;

export type CreditTierId = 'starter' | 'plus' | 'pro' | 'max';

export type CreditTier = {
  id: CreditTierId;
  /** IDs no catálogo do zylara-api: pacote avulso e plano mensal. */
  packId: string;
  planId: string;
  amountCents: number;
  credits: number;
  icon: AgentIconId;
};

export const CREDIT_TIERS: readonly CreditTier[] = [
  {
    id: 'starter',
    packId: 'credits-10',
    planId: 'monthly-10',
    amountCents: 1000,
    credits: 8000,
    icon: 'launcher',
  },
  {
    id: 'plus',
    packId: 'credits-25',
    planId: 'monthly-25',
    amountCents: 2500,
    credits: 20500,
    icon: 'assistant',
  },
  {
    id: 'pro',
    packId: 'credits-50',
    planId: 'monthly-50',
    amountCents: 5000,
    credits: 41500,
    icon: 'engineer',
  },
  {
    id: 'max',
    packId: 'credits-100',
    planId: 'monthly-100',
    amountCents: 10000,
    credits: 83000,
    icon: 'architect',
  },
];

/** Plano Business (`business-149` no catálogo do zylara-api). */
export const BUSINESS_PLAN = {
  id: 'business-149',
  amountCents: 14900,
  credits: 120000,
  maxMembers: 10,
  icon: 'concierge',
} as const satisfies {
  id: string;
  amountCents: number;
  credits: number;
  maxMembers: number;
  icon: AgentIconId;
};

export const MAX_SIMULATED_CREDITS = BUSINESS_PLAN.credits;
export const CALCULATOR_PRESETS = [8000, 20500, 41500, 83000, 120000] as const;

export function creditMicros(credits: number) {
  return credits * MICRO_CREDITS_PER_CREDIT;
}

/** Valor de uso do modelo, em centavos de dólar, para uma quantidade de créditos. */
export function usageValueCents(credits: number) {
  return credits * USD_CENTS_PER_CREDIT;
}

export type PricingRecommendation = {
  kind: 'tier' | 'business';
  id: CreditTierId | 'business';
  credits: number;
  amountCents: number;
  icon: AgentIconId;
};

/**
 * Menor plano único que cobre a quantidade de créditos informada. Acima do
 * maior plano individual (83.000), indica o Business (120.000/mês).
 */
export function recommendCreditPlan(credits: number): PricingRecommendation {
  const tier = CREDIT_TIERS.find((item) => credits <= item.credits);
  if (tier) {
    return {
      kind: 'tier',
      id: tier.id,
      credits: tier.credits,
      amountCents: tier.amountCents,
      icon: tier.icon,
    };
  }

  return {
    kind: 'business',
    id: 'business',
    credits: BUSINESS_PLAN.credits,
    amountCents: BUSINESS_PLAN.amountCents,
    icon: BUSINESS_PLAN.icon,
  };
}
