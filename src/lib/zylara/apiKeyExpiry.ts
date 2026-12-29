const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;

/** Lead time enforced by the API before an explicit expiry is accepted. */
export const MIN_API_KEY_EXPIRY_LEAD_MS = 5 * MINUTE_MS;

export const API_KEY_EXPIRY_PRESET_DAYS = [10, 20, 30, 60, 90, 180, 365] as const;
export const DEFAULT_API_KEY_EXPIRY_DAYS = 365;
export const EXPIRING_SOON_MS = 7 * DAY_MS;

export type ApiKeyExpiryChoice =
  `${(typeof API_KEY_EXPIRY_PRESET_DAYS)[number]}` | 'never' | 'custom';

export const DEFAULT_API_KEY_EXPIRY_CHOICE: ApiKeyExpiryChoice = '365';

export type ResolvedExpiry = { ok: true; expiresAt: string | null } | { ok: false };

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** `datetime-local` value in the browser timezone (YYYY-MM-DDTHH:mm). */
export function toDateTimeLocalValue(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

/** Suggested value for the custom expiry field: 30 days from now, local time. */
export function defaultCustomExpiryValue(now = new Date()): string {
  return toDateTimeLocalValue(new Date(now.getTime() + 30 * DAY_MS));
}

export function expiryPresetToIso(days: number, now = new Date()): string {
  return new Date(now.getTime() + days * DAY_MS).toISOString();
}

/** Converts a `datetime-local` value to ISO UTC; rejects past/too-soon dates. */
export function customExpiryToIso(value: string, now = new Date()): string | null {
  if (!value.trim()) return null;
  const date = new Date(value);
  const timestamp = date.getTime();
  if (Number.isNaN(timestamp)) return null;
  if (timestamp < now.getTime() + MIN_API_KEY_EXPIRY_LEAD_MS) return null;
  return date.toISOString();
}

export function resolveExpiryChoice(
  choice: ApiKeyExpiryChoice,
  customValue: string,
  now = new Date(),
): ResolvedExpiry {
  if (choice === 'never') return { ok: true, expiresAt: null };
  if (choice === 'custom') {
    const expiresAt = customExpiryToIso(customValue, now);
    return expiresAt ? { ok: true, expiresAt } : { ok: false };
  }
  const days = Number(choice);
  if (!(API_KEY_EXPIRY_PRESET_DAYS as readonly number[]).includes(days)) return { ok: false };
  return { ok: true, expiresAt: expiryPresetToIso(days, now) };
}

export function isExpiringSoon(expiresAt: string | null | undefined, now = new Date()): boolean {
  if (!expiresAt) return false;
  const timestamp = new Date(expiresAt).getTime();
  if (Number.isNaN(timestamp)) return false;
  const remaining = timestamp - now.getTime();
  return remaining > 0 && remaining <= EXPIRING_SOON_MS;
}
