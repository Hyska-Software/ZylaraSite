import type { Metadata, Viewport } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import { notFound } from 'next/navigation';
import { hasLocale, NextIntlClientProvider } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { SessionProvider } from 'next-auth/react';
import { SearchProvider } from '@/components/search/SearchProvider';
import { localeLabels, routing } from '@/i18n/routing';
import {
  languageAlternates,
  localePrefix,
  localizedPath,
  ogAlternateLocales,
  ogLocale,
} from '@/lib/locale';
import { answerEnabled } from '@/lib/search/config';
import { defaultThemeMode, themes } from '@/lib/theme';
import { absoluteUrl, siteUrl } from '@/lib/url';
import '../globals.css';

const THEME_INIT_SCRIPT = `(function(){try{var d=document.documentElement;var k='zylara-theme';var s=localStorage.getItem(k);var m=s==='light'||s==='dark'||s==='system'?s:'${defaultThemeMode}';var r=m==='system'?window.matchMedia('(prefers-color-scheme: dark)').matches:m==='dark';d.classList.toggle('dark',r);d.style.colorScheme=r?'dark':'light';d.dataset.theme=r?'dark':'light';d.dataset.themeMode=m;}catch(e){}})();`;

const inter = Inter({
  subsets: ['latin', 'latin-ext'],
  display: 'swap',
  variable: '--font-inter',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-mono-jetbrains',
});

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: themes.light.background },
    { media: '(prefers-color-scheme: dark)', color: themes.dark.background },
  ],
  colorScheme: 'light dark',
  width: 'device-width',
  initialScale: 1,
};

export async function generateMetadata({ params }: Omit<Props, 'children'>): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  const t = await getTranslations({ locale, namespace: 'Metadata' });
  const path = localePrefix(locale);
  const canonical = localizedPath(locale, '/');

  return {
    metadataBase: new URL(siteUrl),
    title: t('title'),
    description: t('description'),
    applicationName: 'Zylara',
    alternates: {
      canonical,
      languages: languageAlternates('/'),
    },
    openGraph: {
      type: 'website',
      siteName: 'Zylara',
      title: t('title'),
      description: t('description'),
      url: absoluteUrl(canonical),
      locale: ogLocale(locale),
      alternateLocale: ogAlternateLocales(locale),
      images: [{ url: `${path}/opengraph-image`, width: 1200, height: 630, alt: t('title') }],
    },
    twitter: {
      card: 'summary_large_image',
      title: t('title'),
      description: t('description'),
    },
    icons: {
      icon: [{ url: '/icon.svg', type: 'image/svg+xml' }],
      apple: [{ url: '/brand/zylara-tile.svg' }],
    },
  };
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  setRequestLocale(locale);

  const htmlLang = localeLabels[locale].htmlLang;

  return (
    <html
      lang={htmlLang}
      className={`${inter.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="bg-background text-foreground antialiased">
        {/* `SessionProvider` é client e não lê cookie no servidor: as páginas
            continuam estáticas, e só `/account` (dinâmica) consulta a sessão.
            `answerEnabled` é resolvido no build — sem chave, a paleta não
            mostra a aba de resposta gerada. */}
        <SessionProvider refetchOnWindowFocus={false} refetchInterval={0}>
          <NextIntlClientProvider>
            <SearchProvider answerEnabled={answerEnabled()}>{children}</SearchProvider>
          </NextIntlClientProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
