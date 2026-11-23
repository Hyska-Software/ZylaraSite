import { handlers } from '@/auth';

/**
 * Handler do Auth.js (`/api/auth/signin`, `/callback/:provider`, `/session`,
 * `/signout`, `/csrf`).
 *
 * O middleware não cobre `/api` (matcher), então esta rota responde sozinha. O
 * runtime é `nodejs` para manter o callback idêntico entre `next dev` e o
 * deploy — os provedores são todos `fetch`, mas o cookie de sessão e o
 * `AUTH_SECRET` não precisam de diferenças entre edge e Node.
 */
export const { GET, POST } = handlers;

export const runtime = 'nodejs';
