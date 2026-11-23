'use client';

import { useFormStatus } from 'react-dom';

import { signOutOfSite } from '@/lib/authActions';

/**
 * Saída da conta.
 *
 * Server action com `signOut` do Auth.js: apaga o cookie de sessão e volta para
 * a home no idioma atual. `useFormStatus` dá o estado de "saindo" sem guardar
 * nada em client state.
 */
export function SignOutButton({
  locale,
  label,
  pendingLabel,
}: {
  locale: string;
  label: string;
  pendingLabel: string;
}) {
  return (
    <form action={signOutOfSite.bind(null, locale)}>
      <Submit label={label} pendingLabel={pendingLabel} />
    </form>
  );
}

function Submit({ label, pendingLabel }: { label: string; pendingLabel: string }) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-full border border-border-strong px-3 py-1.5 text-xs text-foreground transition-colors duration-150 hover:bg-surface-hover disabled:opacity-60"
    >
      {pending ? pendingLabel : label}
    </button>
  );
}
