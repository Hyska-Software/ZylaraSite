import type { NextRequest, NextResponse } from 'next/server';

/**
 * Rotas que lidam com sessão/console e recebem CSP estrita com nonce por
 * requisição. As demais páginas continuam estáticas com a CSP baseline de
 * `next.config.ts`.
 */
const SENSITIVE_PATHS = [
  '/profile',
  '/billing',
  '/api-keys',
  '/usage',
  '/analytics',
  '/account',
  '/signin',
  '/admin',
];

export function isSensitivePage(pathname: string): boolean {
  return SENSITIVE_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
}

export function buildNonceCsp({
  nonce,
  isDev,
}: {
  nonce: string;
  isDev: boolean;
}): string {
  const scriptSrc = `'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ''}`;
  const styleSrc = `'self' 'nonce-${nonce}'${isDev ? " 'unsafe-inline'" : ''}`;
  // O runtime do middleware não expõe ZYLARA_API_URL (env de servidor lida no
  // layout); `https:` permite a API em produção sem afrouxar script-src.
  const connectSrc = [
    "'self'",
    'https:',
    isDev ? 'ws: http://localhost:* http://127.0.0.1:*' : '',
  ]
    .filter(Boolean)
    .join(' ');
  return [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    `style-src ${styleSrc}`,
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src ${connectSrc}`,
    "media-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "worker-src 'self'",
    "manifest-src 'self'",
    ...(isDev ? [] : ["upgrade-insecure-requests"]),
  ].join('; ');
}

const REQUEST_OVERRIDE_PREFIX = 'x-middleware-request-';

/**
 * Preserva a resposta do next-intl (rewrite/idioma/cookies) e adiciona a CSP
 * com nonce nos headers da request (para o Next aplicar o nonce aos scripts) e
 * da response.
 *
 * Os headers de request modificados pelo middleware só chegam ao render se
 * estiverem listados em `x-middleware-override-headers`. O next-intl já devolve
 * a própria lista (com `x-next-intl-locale`), então os overrides dele são
 * mesclados com `content-security-policy` e `x-nonce` na mesma resposta. Sem
 * isso, no Vercel a lista do next-intl sobrescreve a nossa, CSP e nonce não
 * chegam ao servidor, os `<script>` saem sem nonce e o `'strict-dynamic'`
 * bloqueia todo o JavaScript da página (o console fica no estado de loading do
 * SSR para sempre).
 */
export function withNonceCsp(
  request: NextRequest,
  intlResponse: NextResponse,
  policy: string,
  nonce: string,
): NextResponse {
  const requestHeaders = new Headers(request.headers);
  for (const [key, value] of intlResponse.headers) {
    const lower = key.toLowerCase();
    if (lower.startsWith(REQUEST_OVERRIDE_PREFIX)) {
      requestHeaders.set(lower.slice(REQUEST_OVERRIDE_PREFIX.length), value);
    }
  }
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('content-security-policy', policy);

  for (const key of Array.from(intlResponse.headers.keys())) {
    if (key.toLowerCase().startsWith(REQUEST_OVERRIDE_PREFIX)) {
      intlResponse.headers.delete(key);
    }
  }
  const overridden: string[] = [];
  for (const [key, value] of requestHeaders) {
    intlResponse.headers.set(`${REQUEST_OVERRIDE_PREFIX}${key}`, value);
    overridden.push(key);
  }
  intlResponse.headers.set('x-middleware-override-headers', overridden.join(','));
  intlResponse.headers.set('Content-Security-Policy', policy);
  return intlResponse;
}
