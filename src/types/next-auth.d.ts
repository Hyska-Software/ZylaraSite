import type { DefaultSession } from 'next-auth';

/**
 * Campos que o site acrescenta à sessão.
 *
 * O `provider` é o id do provedor OIDC usado no login (Google, GitHub,
 * Microsoft, `sso`): a página de conta mostra de onde veio a sessão e evita
 * prometer um gerenciamento de senha que não existe.
 */
declare module 'next-auth' {
  interface Session {
    user: {
      provider?: string;
    } & DefaultSession['user'];
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    provider?: string;
  }
}
