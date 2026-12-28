/**
 * Origem pública do `zylara-api` no browser.
 *
 * O console recebe `ZYLARA_API_URL` do servidor em páginas dinâmicas, mas o
 * cabeçalho do site é renderizado em páginas estáticas e precisa checar a
 * sessão ZylaraAI por conta própria (o cookie HttpOnly vive no domínio da API).
 * `NEXT_PUBLIC_ZYLARA_API_URL` permite sobrescrever a origem em self-hosting;
 * sem ela, usamos o mesmo padrão do console (`api.zylara.dev` em produção e
 * `localhost:8080` em desenvolvimento).
 */

import { parseZylaraApiOrigin } from '@/lib/zylara/origin';

export const PRODUCTION_ZYLARA_API_URL = 'https://api.zylara.dev';
export const DEVELOPMENT_ZYLARA_API_URL = 'http://localhost:8080';

export function publicZylaraApiUrl(): string | null {
  const production = process.env.NODE_ENV === 'production';
  const configured = process.env.NEXT_PUBLIC_ZYLARA_API_URL?.trim();
  const fallback = production ? PRODUCTION_ZYLARA_API_URL : DEVELOPMENT_ZYLARA_API_URL;
  return parseZylaraApiOrigin(configured || fallback, production);
}
