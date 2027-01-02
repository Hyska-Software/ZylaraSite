import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

/**
 * Cabeçalhos de segurança do site.
 *
 * A CSP baseline (sem nonce) cobre as páginas estáticas, que usam scripts
 * inline do bootstrap/JSON-LD. As rotas sensíveis (console, conta e login)
 * recebem CSP estrita com nonce por requisição no `middleware.ts`.
 *
 * `upgrade-insecure-requests` só entra em produção: em desenvolvimento o
 * servidor fala HTTP puro (inclusive quando aberto por IP na rede local) e a
 * diretiva reescreve os assets para `https://`, derrubando CSS, JS e imagens.
 * Já `'unsafe-eval'` só entra em desenvolvimento, onde o Next compila os
 * módulos com `eval`; sem ele a página não hidrata.
 */
const isProduction = process.env.NODE_ENV === 'production';

const baselineCsp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProduction ? '' : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self' https:${isProduction ? '' : ' ws: http://localhost:* http://127.0.0.1:*'}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isProduction ? ['upgrade-insecure-requests'] : []),
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: baselineCsp },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'X-Permitted-Cross-Domain-Policies', value: 'none' },
  { key: 'Origin-Agent-Cluster', value: '?1' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), bluetooth=(), serial=()',
  },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
    globalNotFound: true,
    optimizePackageImports: ['motion'],
  },
  /**
   * O índice da busca é gerado em `public/search/` pelo `prebuild` e lido do
   * disco em runtime pela rota de resposta. Sem isto o tracing do deploy não
   * copia os JSON para a função e o `/api/search/answer` responderia 503.
   */
  outputFileTracingIncludes: {
    '/api/search/answer': ['./public/search/**'],
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default withNextIntl(nextConfig);
