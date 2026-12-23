import React, { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AccessibilityInfo, useColorScheme } from 'react-native';
import { safeStorage } from '@/core/platform/storage';
import {
  DarkPalette,
  LightPalette,
  type ResolvedThemeMode,
  type ThemeMode,
  type ThemePalette,
} from './tokens';

const THEME_PREFS_KEY = 'rb.theme.prefs.v1';

interface StoredThemePrefs {
  mode: ThemeMode;
  highContrast: boolean;
  reduceMotion: boolean;
}

interface ThemeContextValue {
  /** False until the saved theme is read; the native splash stays up so the wrong theme never flashes. */
  isReady: boolean;
  mode: ThemeMode;
  resolvedMode: ResolvedThemeMode;
  palette: ThemePalette;
  highContrast: boolean;
  /** Effective value: the in-app setting OR the iOS/Android "Reduce Motion" setting. */
  reduceMotion: boolean;
  /** The in-app switch only (Profile → Reduce motion). */
  reduceMotionSetting: boolean;
  /** True when the OS asks for reduced motion (the in-app switch can't turn it off). */
  systemReduceMotion: boolean;
  setMode: (mode: ThemeMode) => void;
  setHighContrast: (enabled: boolean) => void;
  setReduceMotion: (enabled: boolean) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function AppThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('dark');
  const [isReady, setIsReady] = useState(false);
  const [highContrast, setHighContrastState] = useState(false);
  const [reduceMotion, setReduceMotionState] = useState(false);
  const [systemReduceMotion, setSystemReduceMotion] = useState(false);

  useEffect(() => {
    let mounted = true;
    safeStorage.getJson<StoredThemePrefs>(THEME_PREFS_KEY).then((prefs) => {
      if (!mounted) return;
      setIsReady(true);
      if (!prefs) return;
      if (prefs.mode === 'dark' || prefs.mode === 'light' || prefs.mode === 'system') {
        setModeState(prefs.mode);
      }
      setHighContrastState(Boolean(prefs.highContrast));
      setReduceMotionState(Boolean(prefs.reduceMotion));
    });

    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setSystemReduceMotion(enabled);
      })
      .catch(() => {});

    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      setSystemReduceMotion(enabled);
    });

    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);

  const persist = useCallback((next: StoredThemePrefs) => {
    void safeStorage.setJson(THEME_PREFS_KEY, next);
  }, []);

  const setMode = useCallback(
    (nextMode: ThemeMode) => {
      setModeState(nextMode);
      persist({ mode: nextMode, highContrast, reduceMotion });
    },
    [highContrast, reduceMotion, persist]
  );

  const setHighContrast = useCallback(
    (enabled: boolean) => {
      setHighContrastState(enabled);
      persist({ mode, highContrast: enabled, reduceMotion });
    },
    [mode, reduceMotion, persist]
  );

  const setReduceMotion = useCallback(
    (enabled: boolean) => {
      setReduceMotionState(enabled);
      persist({ mode, highContrast, reduceMotion: enabled });
    },
    [mode, highContrast, persist]
  );

  const resolvedMode: ResolvedThemeMode =
    mode === 'system' ? (systemScheme === 'light' ? 'light' : 'dark') : mode;

  const palette = useMemo<ThemePalette>(() => {
    const base = resolvedMode === 'light' ? LightPalette : DarkPalette;
    if (!highContrast) return base;
    return {
      ...base,
      borderSubtle: base.borderStrong,
      borderStrong: resolvedMode === 'dark' ? 'rgba(255,255,255,0.42)' : 'rgba(10,10,11,0.42)',
    };
  }, [resolvedMode, highContrast]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      isReady,
      mode,
      resolvedMode,
      palette,
      highContrast,
      reduceMotion: reduceMotion || systemReduceMotion,
      reduceMotionSetting: reduceMotion,
      systemReduceMotion,
      setMode,
      setHighContrast,
      setReduceMotion,
    }),
    [isReady, mode, resolvedMode, palette, highContrast, reduceMotion, systemReduceMotion, setMode, setHighContrast, setReduceMotion]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    return {
      isReady: true,
      mode: 'dark',
      resolvedMode: 'dark',
      palette: DarkPalette,
      highContrast: false,
      reduceMotion: false,
      reduceMotionSetting: false,
      systemReduceMotion: false,
      setMode: () => {},
      setHighContrast: () => {},
      setReduceMotion: () => {},
    };
  }
  return ctx;
}
