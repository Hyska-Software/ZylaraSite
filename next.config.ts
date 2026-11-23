import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

/**
 * Cabeçalhos de segurança válidos para um site estático com duas rotas
 * dinâmicas (`/api/search/answer` e `/api/auth/*`).
 *
 * Não há CSP aqui: o Next injeta scripts inline no bootstrap e uma política sem
 * `nonce` quebraria a hidratação. A CSP entra junto com o `nonce`, em uma
 * mudança própria.
 */
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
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
