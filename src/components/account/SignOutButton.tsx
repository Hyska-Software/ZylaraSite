'use client';

import { useFormStatus } from 'react-dom';
import { Button } from '@/components/ui/Button';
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
    <Button type="submit" variant="secondary" size="sm" disabled={pending}>
      {pending ? pendingLabel : label}
    </Button>
  );
}
