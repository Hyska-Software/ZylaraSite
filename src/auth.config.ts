import type { NextAuthConfig } from 'next-auth';
import type { Provider } from 'next-auth/providers';
import Credentials from 'next-auth/providers/credentials';
import GitHub from 'next-auth/providers/github';
import Google from 'next-auth/providers/google';
import MicrosoftEntraID from 'next-auth/providers/microsoft-entra-id';

import { readEnv, readFlag } from '@/lib/env';

/**
 * Configuração do Auth.js — importada tanto pelo route handler quanto pelo
 * middleware, então precisa ser **edge-safe**: nada de `fs`, nada de banco.
 *
 * Provedores entram por variável de ambiente, sempre em pares id/secret. Um
 * provedor pela metade não vira botão (e não quebra o login do resto). O
 * provedor corporativo é um `OIDCConfig` com `issuer`: o Auth.js descobre
 * `authorization`/`token`/`userinfo` no `.well-known/openid-configuration`, o
 * que cobre Okta, Keycloak, Authentik, Ping e Entra.
 *
 * Sessão é JWT: o site não guarda identidade nenhuma. O que a página `/account`
 * mostra vem do backend do produto, consultado com o e-mail verificado do IdP.
 */

export type ProviderKind = 'google' | 'github' | 'microsoft' | 'oidc';

export type ProviderSummary = { id: string; name: string; kind: ProviderKind };

type ProviderSetup = { providers: Provider[]; summaries: ProviderSummary[] };

let cached: ProviderSetup | null = null;

function pair(idName: string, secretName: string): { id: string; secret: string } | null {
  const id = readEnv(idName);
  const secret = readEnv(secretName);
  return id && secret ? { id, secret } : null;
}

function build(): ProviderSetup {
  const providers: Provider[] = [];
  const summaries: ProviderSummary[] = [];

  const google = pair('AUTH_GOOGLE_ID', 'AUTH_GOOGLE_SECRET');
  if (google) {
    providers.push(Google({ clientId: google.id, clientSecret: google.secret }));
    summaries.push({ id: 'google', name: 'Google', kind: 'google' });
  }

  const github = pair('AUTH_GITHUB_ID', 'AUTH_GITHUB_SECRET');
  if (github) {
    providers.push(GitHub({ clientId: github.id, clientSecret: github.secret }));
    summaries.push({ id: 'github', name: 'GitHub', kind: 'github' });
  }

  const microsoft = pair('AUTH_MICROSOFT_ENTRA_ID', 'AUTH_MICROSOFT_ENTRA_SECRET');
  if (microsoft) {
    const tenant = readEnv('AUTH_MICROSOFT_ENTRA_TENANT_ID') ?? 'common';
    providers.push(
      MicrosoftEntraID({
        clientId: microsoft.id,
        clientSecret: microsoft.secret,
        issuer: `https://login.microsoftonline.com/${tenant}/v2.0`,
      }),
    );
    summaries.push({ id: 'microsoft-entra-id', name: 'Microsoft', kind: 'microsoft' });
  }

  const sso = pair('AUTH_SSO_CLIENT_ID', 'AUTH_SSO_CLIENT_SECRET');
  const issuer = readEnv('AUTH_SSO_ISSUER');
  if (sso && issuer) {
    const name = readEnv('AUTH_SSO_NAME') ?? 'SSO';
    providers.push({
      id: 'sso',
      name,
      type: 'oidc',
      issuer,
      clientId: sso.id,
      clientSecret: sso.secret,
      client: { token_endpoint_auth_method: 'client_secret_post' },
      authorization: { params: { scope: 'openid email profile' } },
      checks: ['pkce', 'state', 'nonce'],
    } as Provider);
    summaries.push({ id: 'sso', name, kind: 'oidc' });
  }

  if (providers.length === 0) {
    // Auth.js exige ao menos um provedor, e o site precisa buildar sem nenhuma
    // variável. Este nunca aparece na interface: `authorize` sempre falha e o
    // id não está em `summaries`, então o server action o recusa.
    providers.push(
      Credentials({
        id: 'unconfigured',
        name: 'SSO',
        credentials: {},
        authorize: () => null,
      }),
    );
  }

  return { providers, summaries };
}

export function providerConfig(): ProviderSetup {
  cached ??= build();
  return cached;
}

/** Provedores que devem virar botão em `/signin`. */
export function signInProviders(): ProviderSummary[] {
  return providerConfig().summaries;
}

export const authConfig = {
  providers: providerConfig().providers,
  /**
   * Sem provedor configurado, o segredo conhecido serve só para o Auth.js não
   * responder 500 em `/api/auth/session`: ninguém consegue entrar mesmo, porque
   * o único provedor é o de preenchimento, que sempre recusa. Com provedor e sem
   * `AUTH_SECRET` o segredo continua indefinido — aí o erro é o sinal certo.
   */
  secret:
    readEnv('AUTH_SECRET') ??
    (providerConfig().summaries.length === 0 ? 'zylara-site-unconfigured-sso' : undefined),
  pages: {
    // Usado pelo Auth.js quando ele mesmo redireciona (erro de callback, por
    // exemplo). O fluxo normal passa por `signInPath`, que preserva o idioma.
    signIn: '/signin',
    error: '/signin',
  },
  session: {
    strategy: 'jwt',
    maxAge: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
  },
  // Fora da Vercel o `Host` não é confiável por padrão; quem hospeda em outro
  // lugar declara `AUTH_TRUST_HOST=true` (ver `.env.example`). Sem provedor
  // configurado o Auth.js está inerte (nenhuma sessão pode ser emitida), então
  // confiar no Host evita um 500 inútil em `/api/auth/session`.
  trustHost:
    readFlag('AUTH_TRUST_HOST') ||
    Boolean(process.env.VERCEL) ||
    providerConfig().summaries.length === 0,
  callbacks: {
    jwt({ token, account }) {
      if (account?.provider) token.provider = account.provider;
      return token;
    },
    session({ session, token }) {
      // Só o necessário vai para o cliente: e-mail, nome, imagem e o provedor
      // usado. Nada de token de acesso do IdP.
      const provider = typeof token.provider === 'string' ? token.provider : undefined;
      return { ...session, user: { ...session.user, provider } };
    },
    redirect({ url, baseUrl }) {
      // Só caminho interno: `//evil.com` e URL absoluta de outro host caem na home.
      if (url.startsWith('/') && !url.startsWith('//')) return `${baseUrl}${url}`;
      try {
        return new URL(url).origin === baseUrl ? url : baseUrl;
      } catch {
        return baseUrl;
      }
    },
  },
} satisfies NextAuthConfig;
