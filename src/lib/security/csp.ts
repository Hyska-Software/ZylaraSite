import { NextResponse, type NextRequest } from 'next/server';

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

/**
 * Preserva a resposta do next-intl (rewrite/idioma/cookies) e adiciona a CSP
 * com nonce nos headers da request (para o Next aplicar o nonce aos scripts) e
 * da response.
 */
export function withNonceCsp(
  request: NextRequest,
  intlResponse: NextResponse,
  policy: string,
  nonce: string,
): NextResponse {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('content-security-policy', policy);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  intlResponse.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (lower === 'content-security-policy' || lower === 'x-nonce') return;
    if (lower === 'set-cookie') {
      response.headers.append(key, value);
    } else {
      response.headers.set(key, value);
    }
  });
  response.headers.set('Content-Security-Policy', policy);
  return response;
}
