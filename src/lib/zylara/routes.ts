import type { Locale } from '@/i18n/routing';
import { sanitizeNextPath } from '@/lib/authPaths';
import { localizedPath, stripLocale } from '@/lib/locale';

/** Rotas do console ZylaraAI no site (sem prefixo de idioma). */
export const consolePaths = {
  profile: '/profile',
  billing: '/billing',
  team: '/team',
  apiKeys: '/api-keys',
  usage: '/usage',
  analytics: '/analytics',
} as const;

export type ConsoleTab = keyof typeof consolePaths;

/**
 * Destino pós-login do ZylaraAI a partir do `?next=` do site.
 *
 * O zylara-api só devolve o usuário para a origem do próprio site, então o
 * destino é sempre um caminho interno (nunca URL externa, `//host` ou
 * `javascript:`). Rotas que dependem do SSO do site (`/account`, `/signin`)
 * caem no console (`/billing`), que é onde a conta ZylaraAI vive.
 */
export function zylaraReturnPath(
  locale: Locale | string,
  rawNext: string | null | undefined,
): string {
  const fallback = localizedPath(locale, consolePaths.billing);
  const safe = sanitizeNextPath(rawNext);
  if (!safe) return fallback;
  const pathname = stripLocale(new URL(safe, 'https://zylara.invalid').pathname);
  if (
    pathname === '/account' ||
    pathname.startsWith('/account/') ||
    pathname === '/signin' ||
    pathname.startsWith('/signin/')
  ) {
    return fallback;
  }
  return safe;
}
