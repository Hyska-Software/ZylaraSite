import { NextResponse } from 'next/server';

import { zylaraApiUrl } from '@/lib/zylara/config';

/**
 * Ponte de compatibilidade para o login OAuth do desktop.
 *
 * O `zylara-api` é o servidor de autorização e precisa emitir/ler o próprio
 * cookie de sessão e o consentimento CSRF na origem dele. Builds antigos do app
 * abrem `https://zylara.dev/oauth/authorize`; aqui só redirecionamos os
 * parâmetros OAuth conhecidos para a API, sem proxy de corpo nem open redirect.
 */

export const dynamic = 'force-dynamic';

const ALLOWED_OAUTH_PARAMS = new Set([
  'client_id',
  'redirect_uri',
  'response_type',
  'scope',
  'state',
  'code_challenge',
  'code_challenge_method',
]);

export async function GET(request: Request) {
  const apiUrl = zylaraApiUrl();
  if (!apiUrl) {
    return new NextResponse('ZylaraAI API não configurada', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }

  const incoming = new URL(request.url);
  const target = new URL(`${apiUrl}/oauth/authorize`);
  for (const [key, value] of incoming.searchParams) {
    if (ALLOWED_OAUTH_PARAMS.has(key)) target.searchParams.append(key, value);
  }
  return NextResponse.redirect(target, {
    status: 302,
    headers: {
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
    },
  });
}
