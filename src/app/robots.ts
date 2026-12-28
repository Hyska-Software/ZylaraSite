import type { MetadataRoute } from 'next';
import { locales } from '@/i18n/routing';
import { localizedPath } from '@/lib/locale';
import { siteUrl } from '@/lib/url';

/**
 * `robots.txt`.
 *
 * O site inteiro é público, com duas exceções que são fluxo de conta e não
 * conteúdo: `/account` e `/signin`, em todos os idiomas. As páginas também
 * declaram `robots: { index: false }` — uma trava não depende só da outra.
 */
export default function robots(): MetadataRoute.Robots {
  const privatePaths = locales.flatMap((locale) => [
    localizedPath(locale, '/account'),
    localizedPath(locale, '/signin'),
    localizedPath(locale, '/admin'),
  ]);

  return {
    rules: { userAgent: '*', allow: '/', disallow: privatePaths },
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
