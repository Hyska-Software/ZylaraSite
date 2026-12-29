/** Rotas do console administrativo privado no site (sem prefixo de idioma). */
export const adminPaths = {
  home: '/admin',
  monitoring: '/admin/monitoring',
  performance: '/admin/performance',
  operators: '/admin/operators',
  providers: '/admin/providers',
  users: '/admin/users',
  apiKeys: '/admin/api-keys',
  models: '/admin/models',
  audit: '/admin/audit',
  security: '/admin/security',
} as const;

export type AdminTab = keyof typeof adminPaths;
