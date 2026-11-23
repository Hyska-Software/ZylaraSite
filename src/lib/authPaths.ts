import type { Locale } from '@/i18n/routing';
import { localizedPath } from '@/lib/locale';

/**
 * Caminhos da autenticação.
 *
 * Módulo puro (sem `fs`, sem `process.env`) porque o middleware roda no edge e
 * precisa das mesmas regras do servidor: quais rotas exigem sessão e para onde
 * mandar quem não tem.
 */

/** Rotas que exigem sessão, sem prefixo de idioma. */
export function isProtectedPath(pathname: string): boolean {
  return pathname === '/account' || pathname.startsWith('/account/');
}

/**
 * Normaliza o destino pós-login.
 *
 * Só caminho absoluto dentro do próprio site: `//evil.com`, `https://evil.com`,
 * barra invertida e caminho relativo são recusados. É o que impede o
 * `?next=` de virar open redirect.
 */
export function sanitizeNextPath(value: string | null | undefined): string | null {
  if (!value) return null;

  let decoded = value.trim();
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    return null;
  }

  if (!decoded.startsWith('/') || decoded.startsWith('//')) return null;
  if (decoded.includes('\\') || decoded.includes('\u0000')) return null;

  try {
    const url = new URL(decoded, 'https://zylara.invalid');
    if (url.origin !== 'https://zylara.invalid') return null;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}

/** `/signin` no idioma certo, com o destino opcional em `?next=`. */
export function signInPath(locale: Locale, next?: string | null): string {
  const base = localizedPath(locale, '/signin');
  const safe = sanitizeNextPath(next);
  return safe ? `${base}?next=${encodeURIComponent(safe)}` : base;
}

/**
 * Nomes do cookie de sessão do Auth.js: com `Secure` em https e sem em http.
 * O middleware só olha a presença — quem valida a assinatura é o servidor.
 */
const SESSION_COOKIES = ['__Secure-authjs.session-token', 'authjs.session-token'];

/**
 * Checagem otimista para o middleware.
 *
 * Decodificar o JWT no edge exigiria carregar o `jose` inteiro no bundle do
 * proxy, e um cookie inválido seria aceito aqui de qualquer forma. A regra é:
 * sem cookie, redireciona (evita renderizar a casca da página); com cookie, a
 * página decide — `requireSession` é a autoridade.
 */
export function hasSessionCookie(cookies: { has(name: string): boolean }): boolean {
  return SESSION_COOKIES.some((name) => cookies.has(name));
}
