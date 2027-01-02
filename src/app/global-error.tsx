'use client';

import { usePathname } from 'next/navigation';
import { ErrorScreen } from '@/components/errors/ErrorScreen';
import { localeFromPath } from '@/lib/locale';
import './globals.css';

export default function GlobalError() {
  const locale = localeFromPath(usePathname() ?? '/');

  return (
    <html lang={locale}>
      <head>
        <title>500 · Zylara</title>
        <meta name="robots" content="noindex, nofollow" />
      </head>
      <body className="bg-background text-foreground antialiased">
        <ErrorScreen locale={locale} code="500" />
      </body>
    </html>
  );
}
