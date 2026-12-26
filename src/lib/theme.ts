/**
 * Paletas estáticas do DESIGN.md §3 para o que o Next precisa em tempo de build
 * (viewport, `theme-color` e OG images). A UI lê os mesmos valores de
 * `globals.css`; aqui não há preferência de tema — o site segue Light/Dark/System.
 */
const lightTheme = {
  colorScheme: 'light',
  background: '#ffffff',
  surface: '#f7f7f8',
  surfaceRaised: '#ffffff',
  foreground: '#0e0e11',
  foregroundMuted: '#5f6066',
  border: '#e8e8ec',
  accent: '#6b4eff',
  accentHover: '#5a3df0',
  accentForeground: '#ffffff',
  accentSoft: '#f1edff',
  brand: '#5e34fb',
  brandMuzzle: '#eadffc',
} as const;

const darkTheme = {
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

export const themes = {
  light: lightTheme,
  dark: darkTheme,
} as const;

export type ThemeName = keyof typeof themes;
export type ThemeColors = (typeof themes)[ThemeName];

export const defaultThemeMode = 'system' as const;
export type ThemeMode = 'light' | 'dark' | ThemeName | typeof defaultThemeMode;
