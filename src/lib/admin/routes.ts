/** Rotas do console administrativo privado no site (sem prefixo de idioma). */
export const adminPaths = {
  home: '/admin',
  users: '/admin/users',
  models: '/admin/models',
  audit: '/admin/audit',
  security: '/admin/security',
} as const;

export type AdminTab = keyof typeof adminPaths;
