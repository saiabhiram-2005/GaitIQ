import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors } from './index';

type ColorMode = 'dark' | 'light';

interface ThemeContextValue {
  colorMode: ColorMode;
  toggleColorMode: () => void;
  isDark: boolean;
  bgBase: string;
  bgCard: string;
  bgElevated: string;
  bgGlass: string;
  bgGlassBorder: string;
  bgSeparator: string;
  textPrimary: string;
  textSecondary: string;
  textTertiary: string;
}

const STORAGE_KEY = '@gaitiq_color_mode';

const ThemeContext = createContext<ThemeContextValue>({
  colorMode: 'dark',
  toggleColorMode: () => {},
  isDark: true,
  bgBase: colors.bg.base,
  bgCard: colors.bg.card,
  bgElevated: colors.bg.elevated,
  bgGlass: colors.bg.glass,
  bgGlassBorder: colors.bg.glassBorder,
  bgSeparator: colors.bg.separator,
  textPrimary: colors.text.primary,
  textSecondary: colors.text.secondary,
  textTertiary: colors.text.tertiary,
});

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const [colorMode, setColorMode] = useState<ColorMode>('dark');

  // Restore persisted preference on mount
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then(stored => {
      if (stored === 'light' || stored === 'dark') setColorMode(stored);
    }).catch(() => {/* ignore read errors */});
  }, []);

  const toggleColorMode = async () => {
    const next: ColorMode = colorMode === 'dark' ? 'light' : 'dark';
    setColorMode(next);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, next);
    } catch {/* ignore write errors */}
  };

  const isDark = colorMode === 'dark';

  const value: ThemeContextValue = {
    colorMode,
    toggleColorMode,
    isDark,
    bgBase:        isDark ? colors.bg.base           : colors.light.base,
    bgCard:        isDark ? colors.bg.card           : colors.light.card,
    bgElevated:    isDark ? colors.bg.elevated       : colors.light.elevated,
    bgGlass:       isDark ? colors.bg.glass          : colors.light.glass,
    bgGlassBorder: isDark ? colors.bg.glassBorder    : colors.light.glassBorder,
    bgSeparator:   isDark ? colors.bg.separator      : colors.light.separator,
    textPrimary:   isDark ? colors.text.primary      : colors.text.lightPrimary,
    textSecondary: isDark ? colors.text.secondary    : colors.text.lightSecondary,
    textTertiary:  isDark ? colors.text.tertiary     : colors.text.lightTertiary,
  };

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
