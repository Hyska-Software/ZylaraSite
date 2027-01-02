import { getLocale } from 'next-intl/server';
import { ErrorScreen } from '@/components/errors/ErrorScreen';

export default async function NotFound() {
  return <ErrorScreen locale={await getLocale()} code="404" />;
}
