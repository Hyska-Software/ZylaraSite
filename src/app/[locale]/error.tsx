'use client';

import { useLocale } from 'next-intl';
import { ErrorScreen } from '@/components/errors/ErrorScreen';

export default function ErrorPage() {
  const locale = useLocale();

  return <ErrorScreen locale={locale} code="500" />;
}
