/** Rotas do console ZylaraAI no site (sem prefixo de idioma). */
export const consolePaths = {
  billing: '/billing',
  apiKeys: '/api-keys',
  usage: '/usage',
} as const;

export type ConsoleTab = keyof typeof consolePaths;
