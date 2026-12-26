'use client';

import { useTranslations } from 'next-intl';
import { useSession } from 'next-auth/react';

import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';

/**
 * Entrada da conta no cabeçalho.
 *
 * A sessão é lida no cliente (`useSession`), não no layout: ler cookie no
 * servidor transformaria todas as páginas em dinâmicas e a documentação deixaria
 * de ser estática. Enquanto a resposta de `/api/auth/session` não chega, o
 * espaço fica reservado para a navbar não pular.
 *
 * Sem provedor configurado nada aqui quebra: a página `/signin` explica o que
 * falta e a sessão simplesmente não existe.
 */
export function AccountLink({
  variant = 'header',
  className,
}: {
  variant?: 'header' | 'full';
  className?: string;
}) {
  const t = useTranslations('Nav');
  const { data, status } = useSession();

  const base =
    'ui-btn-ghost ui-btn-capsule-hover ui-btn-motion inline-flex items-center justify-center gap-2 rounded-2xl font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';
  const size = variant === 'full' ? 'h-10 w-full justify-start px-3 text-sm' : 'h-9 px-3 text-xs';

  if (status === 'loading') {
    return (
      <span
        aria-hidden="true"
        className={cn(base, size, 'pointer-events-none bg-surface-hover/50', className)}
      />
    );
  }

  const signedIn = Boolean(data?.user);
  const label = signedIn ? t('account') : t('signIn');

  return (
    <Link
      href={signedIn ? '/account' : '/signin'}
      aria-label={label}
      className={cn(base, size, className)}
    >
      <AccountGlyph />
      <span className={variant === 'full' ? undefined : 'hidden lg:inline'}>{label}</span>
    </Link>
  );
}

function AccountGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="shrink-0">
      <circle cx="8" cy="5.5" r="2.6" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="M3.4 13.2c.6-2.2 2.4-3.4 4.6-3.4s4 1.2 4.6 3.4"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
