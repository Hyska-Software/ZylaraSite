import 'server-only';

import { isProduction, readEnv } from '@/lib/env';
import { parseZylaraApiOrigin } from '@/lib/zylara/origin';

/**
 * Origem pública do zylara-api usada pelo console (server → client prop).
 *
 * Sem `ZYLARA_API_URL`, as páginas do console mostram o estado "não
 * configurado" e `/oauth/authorize` responde 503 — o site continua buildando e
 * servindo o resto sem a variável. Em produção só aceitamos https, origem
 * canônica (sem path/query/fragmento) e nunca credenciais embutidas na URL.
 */
export function zylaraApiUrl(): string | null {
  return parseZylaraApiOrigin(readEnv('ZYLARA_API_URL'), isProduction());
}

export function zylaraConsoleEnabled(): boolean {
  return zylaraApiUrl() !== null;
}
