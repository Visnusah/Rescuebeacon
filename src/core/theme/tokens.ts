import { Platform } from 'react-native';

export type ThemeMode = 'dark' | 'light' | 'system';
export type ResolvedThemeMode = 'dark' | 'light';

/**
 * Escalation palette — strictly reserved for live trek & alert status.
 */
export const EscalationColors = {
  green: {
    solid: '#2FD084',
    text: '#062617',
    surface: 'rgba(47, 208, 132, 0.16)',
    border: 'rgba(47, 208, 132, 0.42)',
  },
  yellow: {
    solid: '#F5C438',
    text: '#291F02',
    surface: 'rgba(245, 196, 56, 0.18)',
    border: 'rgba(245, 196, 56, 0.45)',
  },
  orange: {
    solid: '#E88B2E',
    text: '#2A1402',
    surface: 'rgba(232, 139, 46, 0.2)',
    border: 'rgba(232, 139, 46, 0.48)',
  },
  red: {
    solid: '#D92D47',
    text: '#FFFFFF',
    surface: 'rgba(217, 45, 71, 0.2)',
    border: 'rgba(217, 45, 71, 0.5)',
  },
} as const;

export interface ThemePalette {
  mode: ResolvedThemeMode;
  canvas: string;
  surfaceGlass: string;
  surfaceElevated: string;
  surfaceInput: string;
  surfaceInputFocused: string;
  borderSubtle: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentPressed: string;
  accentSoft: string;
  accentBorder: string;
  accentText: string;
  danger: string;
  dangerSoft: string;
  blurTint: 'dark' | 'light';
  aurora: {
    base: readonly [string, string, string];
    topIndigo: string;
    rightViolet: string;
    bottomPlum: string;
    bottomAmber: string;
  };
}

export const DarkPalette: ThemePalette = {
  mode: 'dark',
  canvas: '#060914',
  surfaceGlass: 'rgba(17, 22, 43, 0.72)',
  surfaceElevated: 'rgba(22, 28, 54, 0.78)',
  surfaceInput: 'rgba(10, 14, 30, 0.62)',
  surfaceInputFocused: 'rgba(17, 23, 48, 0.85)',
  borderSubtle: 'rgba(255, 255, 255, 0.11)',
  borderStrong: 'rgba(255, 255, 255, 0.22)',
  textPrimary: '#F6F8FF',
  textSecondary: '#A2AAC7',
  textMuted: '#6D7594',
  accent: '#5A67FF',
  accentPressed: '#4754EB',
  accentSoft: 'rgba(90, 103, 255, 0.18)',
  accentBorder: 'rgba(122, 134, 255, 0.6)',
  accentText: '#FFFFFF',
  danger: '#E33952',
  dangerSoft: 'rgba(227, 57, 82, 0.16)',
  blurTint: 'dark',
  aurora: {
    base: ['#050814', '#0A0F24', '#060914'],
    topIndigo: 'rgba(29, 53, 128, 0.55)',
    rightViolet: 'rgba(94, 45, 168, 0.44)',
    bottomPlum: 'rgba(122, 34, 72, 0.34)',
    bottomAmber: 'rgba(148, 86, 38, 0.34)',
  },
};

export const LightPalette: ThemePalette = {
  mode: 'light',
  canvas: '#F2F5FC',
  surfaceGlass: 'rgba(255, 255, 255, 0.82)',
  surfaceElevated: 'rgba(255, 255, 255, 0.92)',
  surfaceInput: 'rgba(241, 245, 253, 0.85)',
  surfaceInputFocused: '#FFFFFF',
  borderSubtle: 'rgba(15, 23, 42, 0.09)',
  borderStrong: 'rgba(15, 23, 42, 0.2)',
  textPrimary: '#0B1126',
  textSecondary: '#4E5878',
  textMuted: '#7C86A5',
  accent: '#4D5BFF',
  accentPressed: '#3D4AE8',
  accentSoft: 'rgba(77, 91, 255, 0.12)',
  accentBorder: 'rgba(77, 91, 255, 0.45)',
  accentText: '#FFFFFF',
  danger: '#D92D47',
  dangerSoft: 'rgba(217, 45, 71, 0.1)',
  blurTint: 'light',
  aurora: {
    base: ['#EEF3FC', '#F7F9FF', '#F2F5FC'],
    topIndigo: 'rgba(142, 167, 255, 0.35)',
    rightViolet: 'rgba(191, 168, 255, 0.3)',
    bottomPlum: 'rgba(244, 185, 210, 0.22)',
    bottomAmber: 'rgba(253, 214, 178, 0.32)',
  },
};

/**
 * Escalation colours used as strokes/text on light surfaces. The `solid` values are
 * tuned for the dark canvas; on white, yellow (#F5C438) is ~1.7:1, so light mode draws
 * rings and glyphs with these darker inks (≥3:1 against white).
 */
export const EscalationInkLight = {
  green: '#178A55',
  yellow: '#A87C00',
  orange: '#C2661A',
  red: '#C4243C',
} as const;

export const Radii = {
  sm: 12,
  md: 16,
  lg: 20,
  xl: 28,
  pill: 999,
} as const;

export const Spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
} as const;

export const TouchTargets = {
  minHeight: 54,
  gloveMinHeight: 60,
  iconButton: 44,
} as const;

export const Fonts = {
  sans: Platform.select({ ios: 'System', android: 'Roboto', default: 'System' }),
  mono: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
} as const;
