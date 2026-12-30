import createMiddleware from 'next-intl/middleware';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

import { routing } from './i18n/routing';
import { hasSessionCookie, isProtectedPath, signInPath } from './lib/authPaths';
import { localeFromPath, stripLocale } from './lib/locale';
import { buildNonceCsp, isSensitivePage, withNonceCsp } from './lib/security/csp';

/**
 * Proxy de entrada do site.
 *
 * Duas responsabilidades em uma passada:
 *
 * 1. **Negociação de idioma** (next-intl): prefixo, cookie, `hreflang`.
 * 2. **Porta da área de conta**: sem cookie de sessão, `/account` redireciona
 *    para `/signin` no mesmo idioma, com `?next=`.
 *
 * A checagem aqui é **otimista** e de propósito: só a presença do cookie. A
 * autorização de verdade acontece no servidor (`requireSession`), que valida a
 * assinatura do JWT — assim o bundle do middleware não carrega o Auth.js nem o
 * `jose`, e um cookie forjado não passa da página.
 */

const intlMiddleware = createMiddleware(routing);

export default function middleware(request: NextRequest) {
  const pathname = stripLocale(request.nextUrl.pathname);

  if (isProtectedPath(pathname) && !hasSessionCookie(request.cookies)) {
    const locale = localeFromPath(request.nextUrl.pathname);
    const target = signInPath(locale, `${request.nextUrl.pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(new URL(target, request.nextUrl));
  }

  const response = intlMiddleware(request);
  if (isSensitivePage(pathname) && response.status === 200) {
    const isDev = process.env.NODE_ENV !== 'production';
    const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
    const policy = buildNonceCsp({ nonce, isDev });
    return withNonceCsp(request, response, policy, nonce);
  }
  return response;
}

export const config = {
  // `/api` fica de fora: o Auth.js responde sozinho e as rotas de busca já
  // validam a própria origem. `/oauth/authorize` é o route handler de ponte do
  // OAuth desktop (sem idioma). Arquivos com ponto são estáticos.
  // A exclusão usa o segmento inteiro (`api/` ou `api` exato) para não capturar
  // também a página do console `/api-keys`.
  //
  // `/changelog/v0.22.7` tem ponto no segmento e seria pulado por `.*\..*`;
  // sem o middleware, o rewrite do idioma padrão não aconteceria e a versão
  // daria 404 em `/changelog/v0.22.7` (só funcionaria com prefixo `/en`). A
  // segunda entrada garante o middleware apenas nessa rota de versão.
  matcher: [
    '/((?!api(?:/|$)|oauth(?:/|$)|_next|_vercel|.*\\..*).*)',
    '/changelog/:tag',
  ],
};
