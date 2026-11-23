import NextAuth from 'next-auth';

import { authConfig } from '@/auth.config';

/**
 * Instância do Auth.js.
 *
 * Exporta o handler HTTP (`/api/auth/*`), o `auth()` usado no servidor e nas
 * server actions. Nenhum adaptador de banco: a sessão é um JWT cifrado com
 * `AUTH_SECRET`, e o site continua sem estado — o que mantém o deploy simples e
 * a superfície de dados pessoais pequena.
 */
export const { handlers, auth, signIn, signOut } = NextAuth(authConfig);
