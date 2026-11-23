import 'server-only';

import { readEnv } from '@/lib/env';

/**
 * Dados da conta, vindos do backend do produto.
 *
 * O site não tem banco: o que aparece em `/account` (plano, licença,
 * dispositivos) é consultado com o e-mail **verificado** do IdP e um token de
 * serviço que nunca chega ao navegador. Sem `ACCOUNT_API_URL`, a página mostra
 * um estado explícito de "não configurado" — nunca um número inventado.
 *
 * `cache: 'no-store'` é intencional: são dados de uma pessoa, não conteúdo
 * público; o Next não deve guardá-los em cache compartilhado.
 */

export type LicenseStatus = 'active' | 'inactive' | 'expired' | 'unknown';

export type AccountLicense = {
  status: LicenseStatus;
  plan: string | null;
  seats: number | null;
  renewsAt: string | null;
};

export type AccountDevice = {
  id: string;
  name: string;
  platform: string;
  lastSeenAt: string | null;
};

export type Account = {
  email: string;
  name: string | null;
  license: AccountLicense;
  devices: AccountDevice[];
  /** Se a conta participa do programa de builds de teste. */
  betaAccess: boolean;
};

export type AccountSnapshot =
  | { source: 'unconfigured' }
  | { source: 'unavailable' }
  | { source: 'upstream'; account: Account };

const TIMEOUT_MS = 4000;

const asString = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() ? value.trim() : null;

const asNumber = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

function asStatus(value: unknown): LicenseStatus {
  return value === 'active' || value === 'inactive' || value === 'expired' ? value : 'unknown';
}

function parseAccount(payload: unknown, email: string): Account | null {
  if (!payload || typeof payload !== 'object') return null;

  const raw = payload as Record<string, unknown>;
  const license = (raw.license ?? {}) as Record<string, unknown>;
  const devices = Array.isArray(raw.devices) ? raw.devices : [];

  return {
    email: asString(raw.email) ?? email,
    name: asString(raw.name),
    license: {
      status: asStatus(license.status),
      plan: asString(license.plan),
      seats: asNumber(license.seats),
      renewsAt: asString(license.renewsAt),
    },
    devices: devices.flatMap((entry) => {
      if (!entry || typeof entry !== 'object') return [];
      const device = entry as Record<string, unknown>;
      const id = asString(device.id);
      if (!id) return [];
      return [
        {
          id,
          name: asString(device.name) ?? id,
          platform: asString(device.platform) ?? 'unknown',
          lastSeenAt: asString(device.lastSeenAt),
        },
      ];
    }),
    betaAccess: raw.betaAccess === true,
  };
}

export async function getAccountSnapshot(email: string): Promise<AccountSnapshot> {
  const baseUrl = readEnv('ACCOUNT_API_URL');
  const token = readEnv('ACCOUNT_API_TOKEN');
  if (!baseUrl || !token) return { source: 'unconfigured' };

  const url = `${baseUrl.replace(/\/+$/, '')}/v1/accounts/lookup?email=${encodeURIComponent(email)}`;

  try {
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (!response.ok) {
      console.warn(`[account] backend respondeu ${response.status}; mostrando estado indisponível.`);
      return { source: 'unavailable' };
    }

    const account = parseAccount(await response.json(), email);
    if (!account) {
      console.warn('[account] resposta fora do contrato esperado; mostrando estado indisponível.');
      return { source: 'unavailable' };
    }

    return { source: 'upstream', account };
  } catch (error) {
    console.warn(`[account] falha ao consultar o backend (${String(error)}).`);
    return { source: 'unavailable' };
  }
}
