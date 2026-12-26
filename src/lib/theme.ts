/**
 * Paleta escura fixa do site para o que o Next precisa em tempo de build
 * (viewport, `theme-color` e OG images). A UI lê os mesmos valores de
 * `globals.css` (`:root`); o site não tem seletor nem troca de tema.
 */
export const theme = {
  colorScheme: 'dark',
  background: '#17171a',
  surface: '#101012',
  surfaceRaised: '#1e1e22',
  foreground: '#ececf1',
  foregroundMuted: '#a1a1ab',
  border: '#28282e',
  accent: '#8b7bff',
  accentHover: '#9b8dff',
  accentForeground: '#121016',
  accentSoft: '#221d3a',
  brand: '#5e34fb',
  brandMuzzle: '#eadffc',
} as const;

export type ThemeColors = typeof theme;
