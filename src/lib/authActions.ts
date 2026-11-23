'use server';

import { hasLocale } from 'next-intl';

import { signIn, signOut } from '@/auth';
import { signInProviders } from '@/auth.config';
import { routing } from '@/i18n/routing';
import { sanitizeNextPath } from '@/lib/authPaths';
import { localizedPath } from '@/lib/locale';

/**
 * Server actions da autenticação.
 *
 * O `providerId` e o `next` chegam do navegador, então são validados aqui:
 * provedor precisa estar entre os configurados e o destino precisa ser um
 * caminho interno. É a diferença entre um botão de login e um open redirect
 * com cara de SSO.
 */

export async function signInWithProvider(providerId: string, next: string): Promise<void> {
  const allowed = signInProviders().some((provider) => provider.id === providerId);
  if (!allowed) throw new Error(`[auth] provedor não configurado: ${providerId}`);

  const target = sanitizeNextPath(next) ?? localizedPath(routing.defaultLocale, '/account');
  await signIn(providerId, { redirectTo: target });
}

export async function signOutOfSite(locale: string): Promise<void> {
  const target = hasLocale(routing.locales, locale) ? locale : routing.defaultLocale;
  await signOut({ redirectTo: localizedPath(target, '/') });
}
