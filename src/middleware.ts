import createMiddleware from 'next-intl/middleware';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

import { routing } from './i18n/routing';
import { hasSessionCookie, isProtectedPath, signInPath } from './lib/authPaths';
import { localeFromPath, stripLocale } from './lib/locale';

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

  return intlMiddleware(request);
}

export const config = {
  // `/api` fica de fora: o Auth.js responde sozinho e as rotas de busca já
  // validam a própria origem. Arquivos com ponto são estáticos.
  matcher: '/((?!api|_next|_vercel|.*\\..*).*)',
};
