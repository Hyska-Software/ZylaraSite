import type { AgentIconId } from '@/lib/agentIcons';

/**
 * Catálogo de preços exibido no site.
 *
 * Espelha `ChatTauri/zylara-api/config/credit_packs.json`: quatro pacotes
 * avulsos, quatro planos mensais, quatro planos anuais (12 meses com desconto e
 * a mesma cota mensal) e o Business nas versões mensal e anual. O site não
 * chama a API para montar a página: os números ficam aqui, explícitos e
 * conferíveis.
 */

export const MICRO_CREDITS_PER_CREDIT = 1_000_000;

export type CreditTierId = 'starter' | 'plus' | 'pro' | 'max';

export type CreditTier = {
  id: CreditTierId;
  /** IDs no catálogo do zylara-api: pacote avulso, plano mensal e plano anual. */
  packId: string;
  monthlyPlanId: string;
  annualPlanId: string;
  /** Preço do pacote avulso e do plano mensal (o mesmo valor nos dois). */
  amountCents: number;
  /** Preço total dos 12 meses no plano anual, com desconto. */
  annualAmountCents: number;
  /** Créditos do pacote avulso ou cota mensal dos planos mensal e anual. */
  credits: number;
  icon: AgentIconId;
};

export const CREDIT_TIERS: readonly CreditTier[] = [
  {
    id: 'starter',
    packId: 'credits-10',
    monthlyPlanId: 'monthly-10',
    annualPlanId: 'annual-10',
    amountCents: 1000,
    annualAmountCents: 10800,
    credits: 8000,
    icon: 'launcher',
  },
  {
    id: 'plus',
    packId: 'credits-25',
    monthlyPlanId: 'monthly-25',
    annualPlanId: 'annual-25',
    amountCents: 2500,
    annualAmountCents: 27000,
    credits: 20500,
    icon: 'assistant',
  },
  {
    id: 'pro',
    packId: 'credits-50',
    monthlyPlanId: 'monthly-50',
    annualPlanId: 'annual-50',
    amountCents: 5000,
    annualAmountCents: 54000,
    credits: 41500,
    icon: 'engineer',
  },
  {
    id: 'max',
    packId: 'credits-100',
    monthlyPlanId: 'monthly-100',
    annualPlanId: 'annual-100',
    amountCents: 10000,
    annualAmountCents: 108000,
    credits: 83000,
    icon: 'architect',
  },
];

/** Plano Business (`business-149` e `business-annual-149` no zylara-api). */
export const BUSINESS_PLAN = {
  id: 'business-149',
  annualId: 'business-annual-149',
  amountCents: 14900,
  annualAmountCents: 160800,
  credits: 120000,
  maxMembers: 10,
  icon: 'concierge',
} as const satisfies {
  id: string;
  annualId: string;
  amountCents: number;
  annualAmountCents: number;
  credits: number;
  maxMembers: number;
  icon: AgentIconId;
};

export const MAX_SIMULATED_CREDITS = BUSINESS_PLAN.credits;
export const CALCULATOR_PRESETS = [8000, 20500, 41500, 83000, 120000] as const;

export function creditMicros(credits: number) {
  return credits * MICRO_CREDITS_PER_CREDIT;
}

/** Equivalente mensal do preço anual (os valores anuais são divisíveis por 12). */
export function monthlyEquivalentCents(annualAmountCents: number) {
  return annualAmountCents / 12;
}

/** Economia em centavos ao pagar 12 meses de uma vez. */
export function annualSavingsCents(monthlyAmountCents: number, annualAmountCents: number) {
  return monthlyAmountCents * 12 - annualAmountCents;
}

export type PricingRecommendation = {
  kind: 'tier' | 'business';
  id: CreditTierId | 'business';
  credits: number;
  amountCents: number;
  annualAmountCents: number;
  icon: AgentIconId;
};

/**
 * Menor plano mensal que cobre a quantidade de créditos informada. Acima do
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
      annualAmountCents: tier.annualAmountCents,
      icon: tier.icon,
    };
  }

  return {
    kind: 'business',
    id: 'business',
    credits: BUSINESS_PLAN.credits,
    amountCents: BUSINESS_PLAN.amountCents,
    annualAmountCents: BUSINESS_PLAN.annualAmountCents,
    icon: BUSINESS_PLAN.icon,
  };
}
