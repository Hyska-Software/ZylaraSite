/**
 * Constantes de movimento do DESIGN.md §11. O CSS usa `--ease-out-soft` e
 * `--ease-swift` com a mesma curva; componentes Motion importam daqui para
 * manter menus, diálogos e painéis no mesmo compasso.
 */
export const EASE_SWIFT: [number, number, number, number] = [0.22, 0.61, 0.36, 1];
export const EASE_OUT_SOFT = EASE_SWIFT;

export const DURATION = {
  fast: 0.15,
  menuIn: 0.2,
  menuOut: 0.14,
  dialogIn: 0.2,
  dialogOut: 0.15,
  tabIndicator: 0.42,
  tabPanel: 0.38,
} as const;
