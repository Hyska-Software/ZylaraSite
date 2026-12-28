/**
 * Validação pura da origem pública do zylara-api (sem `server-only` para
 * também rodar no middleware). Aceita somente origem canônica: sem path,
 * query, fragmento ou credenciais embutidas; http só existe em dev local.
 */
export function parseZylaraApiOrigin(
  raw: string | undefined,
  production: boolean,
): string | null {
  const trimmed = raw?.trim();
  if (!trimmed || trimmed === 'undefined' || trimmed === 'null') return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (production && parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    if (parsed.pathname !== '/' || parsed.search || parsed.hash) return null;
    if (
      !production &&
      parsed.protocol === 'http:' &&
      !['localhost', '127.0.0.1', '[::1]', '::1'].includes(parsed.hostname)
    ) {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}
