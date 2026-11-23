import 'server-only';

import { redirect } from 'next/navigation';

import { auth } from '@/auth';
import type { Locale } from '@/i18n/routing';
import { signInPath } from '@/lib/authPaths';

/**
 * Sessão no servidor.
 *
 * Só componentes já dinâmicos (`/account`) e server actions chamam isto. Usar
 * `auth()` em layout ou em página pré-renderizada leria cookie e transformaria
 * toda a documentação em renderização sob demanda — a navbar resolve o estado
 * de login no cliente, por `useSession`.
 */

export async function currentSession() {
  return auth();
}

/**
 * Exige sessão e devolve o usuário. Sem sessão, redireciona para `/signin`
 * preservando idioma e destino, de forma que o middleware seja conveniência e
 * esta função seja a autoridade.
 */
export async function requireSession(locale: Locale, returnTo: string) {
  const session = await auth();
  if (!session?.user?.email) redirect(signInPath(locale, returnTo));
  return session;
}
