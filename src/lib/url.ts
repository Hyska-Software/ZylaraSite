import 'server-only';

import { isProduction, readEnv } from '@/lib/env';

/**
 * Origem pública do site usada em canonical, hreflang, Open Graph, sitemap e
 * robots. `NEXT_PUBLIC_SITE_URL` tem precedência; em produção, quando a
 * variável não está definida, o padrão é o domínio público
 * `https://www.zylara.dev` — nunca `localhost`, senão o canonical/hreflang
 * apontaria para uma origem que o Google não consegue acessar e a verificação
 * da página inicial falha. Em desenvolvimento o padrão continua
 * `http://localhost:3000`.
 */
export const PRODUCTION_SITE_URL = 'https://www.zylara.dev';

export const siteUrl = (
  readEnv('NEXT_PUBLIC_SITE_URL') ??
  (isProduction() ? PRODUCTION_SITE_URL : 'http://localhost:3000')
).replace(/\/$/, '');

export function absoluteUrl(path: string): string {
  return `${siteUrl}${path.startsWith('/') ? path : `/${path}`}`;
}
