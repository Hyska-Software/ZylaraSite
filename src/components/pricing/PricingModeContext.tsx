'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';

export type PricingMode = 'monthly' | 'annual' | 'oneTime';

type PricingModeContextValue = {
  mode: PricingMode;
  setMode: (mode: PricingMode) => void;
};

const PricingModeContext = createContext<PricingModeContextValue | null>(null);

/**
 * Billing cycle shared by the individual plan cards and the Business planner:
 * switching to annual in one place keeps the other section in sync. The
 * default is always the monthly plan.
 */
export function PricingModeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<PricingMode>('monthly');
  return (
    <PricingModeContext.Provider value={{ mode, setMode }}>
      {children}
    </PricingModeContext.Provider>
  );
}

export function usePricingMode(): PricingModeContextValue {
  const value = useContext(PricingModeContext);
  if (!value) {
    throw new Error('usePricingMode must be used within PricingModeProvider');
  }
  return value;
}
