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
  /** Flat card fill. */
  surface: string;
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
  /** Dimmed layer behind bottom sheets. */
  scrim: string;
}

/**
 * Neutral, flat palettes. Contrast comes from type weight and one inverted accent
 * (white on dark, near-black on light), so the only hues on screen are trek status.
 */
export const DarkPalette: ThemePalette = {
  mode: 'dark',
  canvas: '#0A0A0B',
  surface: '#111113',
  surfaceElevated: '#1D1D20',
  surfaceInput: '#19191C',
  surfaceInputFocused: '#1F1F23',
  borderSubtle: 'rgba(255, 255, 255, 0.07)',
  borderStrong: 'rgba(255, 255, 255, 0.18)',
  textPrimary: '#FAFAFA',
  textSecondary: '#A1A1AA',
  textMuted: '#85858F',
  accent: '#FAFAFA',
  accentPressed: '#D9D9DE',
  accentSoft: 'rgba(255, 255, 255, 0.1)',
  accentBorder: 'rgba(255, 255, 255, 0.55)',
  accentText: '#0A0A0B',
  danger: '#F2637A',
  dangerSoft: 'rgba(242, 99, 122, 0.12)',
  scrim: 'rgba(0, 0, 0, 0.6)',
};

export const LightPalette: ThemePalette = {
  mode: 'light',
  canvas: '#F7F7F8',
  surface: '#FFFFFF',
  surfaceElevated: '#ECECEF',
  surfaceInput: '#F4F4F6',
  surfaceInputFocused: '#FFFFFF',
  borderSubtle: 'rgba(10, 10, 11, 0.08)',
  borderStrong: 'rgba(10, 10, 11, 0.18)',
  textPrimary: '#0A0A0B',
  textSecondary: '#5B5B64',
  textMuted: '#6E6E78',
  accent: '#0A0A0B',
  accentPressed: '#2C2C31',
  accentSoft: 'rgba(10, 10, 11, 0.06)',
  accentBorder: 'rgba(10, 10, 11, 0.5)',
  accentText: '#FFFFFF',
  danger: '#C4243C',
  dangerSoft: 'rgba(196, 36, 60, 0.07)',
  scrim: 'rgba(10, 10, 11, 0.32)',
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
