import 'server-only';

import { isProduction, readEnv } from '@/lib/env';
import { parseZylaraApiOrigin } from '@/lib/zylara/origin';

/**
 * Origem pública do zylara-api usada pelo console (server → client prop).
 *
 * `ZYLARA_API_URL` tem precedência. Em produção, quando a variável não existe,
 * o padrão é a API pública `https://api.zylara.dev` (mesmo contrato dos builds
 * release do app desktop). Em desenvolvimento, sem a variável, as páginas do
 * console mostram o estado "não configurado" e `/oauth/authorize` responde 503
 * — o site continua buildando e servindo o resto. Em produção só aceitamos
 * https, origem canônica (sem path/query/fragmento) e nunca credenciais
 * embutidas na URL.
 */
export const PRODUCTION_API_URL = 'https://api.zylara.dev';

export function zylaraApiUrl(): string | null {
  const raw = readEnv('ZYLARA_API_URL') ?? (isProduction() ? PRODUCTION_API_URL : undefined);
  return parseZylaraApiOrigin(raw, isProduction());
}

export function zylaraConsoleEnabled(): boolean {
  return zylaraApiUrl() !== null;
}
