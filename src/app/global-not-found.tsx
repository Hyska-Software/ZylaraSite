import type { Metadata } from 'next';
import { getLocale } from 'next-intl/server';
import { ErrorScreen } from '@/components/errors/ErrorScreen';
import './globals.css';

export const metadata: Metadata = {
  title: '404 · Zylara',
  robots: { index: false, follow: false },
};

export default async function GlobalNotFound() {
  const locale = await getLocale();

  return (
    <html lang={locale}>
      <body className="bg-background text-foreground antialiased">
        <ErrorScreen locale={locale} code="404" />
      </body>
    </html>
  );
}
